import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadStore,
  saveStore,
  getSession,
  normalizeSessionId,
  resetDailyCounterIfNeeded,
  wipeUserData,
  createId,
} from './db.js';
import { DEMO_SCENARIOS, SAMPLE_CV } from './demoScenarios.js';
import { searchJobs, recommendJobsForCv } from './tools.js';
import { runJobGuardAgent } from './agentHarness.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 8080;
const HOST =
  process.env.HOST ||
  (process.env.K_SERVICE || process.env.RENDER || process.env.NODE_ENV === 'production'
    ? '0.0.0.0'
    : '127.0.0.1');
const RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN) || 30;
const MAX_DAILY_AI_CALLS = Number(process.env.MAX_DAILY_AI_CALLS) || 200;

app.use(cors({ allowedHeaders: ['Content-Type', 'X-Session-Id'] }));
app.use(express.json({ limit: '1mb' }));

function getSessionId(req) {
  return normalizeSessionId(req.get('X-Session-Id'));
}

// Simple in-memory per-IP rate limiter (cost & abuse safeguard)
const rateBuckets = new Map();
function rateLimit(req, res, next) {
  const ip = req.ip || 'local';
  const now = Date.now();
  const windowMs = 60_000;
  const bucket = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (bucket.length >= RATE_LIMIT_PER_MIN) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before trying again.' });
  }
  bucket.push(now);
  rateBuckets.set(ip, bucket);
  next();
}

const LIVE_NET_ENABLED = process.env.ENABLE_LIVE_NETWORK_CHECKS !== 'false';
const MONITORED_SOURCES = LIVE_NET_ENABLED ? ['Remotive API', 'Arbeitnow API'] : [];

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'JobGuard AI',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    maxTurns: Number(process.env.MAX_AGENT_TURNS) || 5,
    mode: process.env.GEMINI_API_KEY ? 'live_ai' : 'offline_fallback',
    liveChecksEnabled: LIVE_NET_ENABLED,
    monitoredSources: MONITORED_SOURCES,
    monitoredSourcesCount: MONITORED_SOURCES.length,
    sessionIsolation: true,
  });
});

// Demo scenarios + Sample CV for judges (Stranger Test)
app.get('/api/demo-scenarios', (_req, res) => {
  res.json({ scenarios: DEMO_SCENARIOS, sampleCv: SAMPLE_CV });
});

// Get/Save Profile & CV (per visitor session)
app.get('/api/profile', (req, res) => {
  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  res.json(session.profile);
});

app.post('/api/profile', (req, res) => {
  const { cvText, preferences } = req.body || {};
  if (cvText !== undefined && typeof cvText !== 'string') {
    return res.status(400).json({ error: 'cvText must be a string.' });
  }
  if (cvText && cvText.length > 20_000) {
    return res.status(400).json({ error: 'CV text exceeds 20,000 character limit.' });
  }
  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  if (cvText !== undefined) session.profile.cvText = cvText.trim();
  if (preferences && typeof preferences === 'object') {
    session.profile.preferences = {
      targetRole: String(preferences.targetRole || '').slice(0, 120),
      location: String(preferences.location || 'Remote / UAE / Global').slice(0, 120),
      minSalary: String(preferences.minSalary || '').slice(0, 60),
      remoteOnly: Boolean(preferences.remoteOnly),
    };
  }
  session.profile.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ ok: true, profile: session.profile });
});

// Upload CV file (PDF / TXT / MD) — memory-only, never saves raw file to disk!
app.post('/api/profile/upload-cv', rateLimit, upload.single('cv'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please select a PDF, TXT, or MD file.' });
    }
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const allowed = new Set(['.pdf', '.txt', '.md']);
    if (!allowed.has(ext)) {
      return res.status(400).json({ error: 'Only .pdf, .txt, and .md files are supported.' });
    }

    let extracted = '';
    if (ext === '.pdf') {
      const parser = new PDFParse({ data: req.file.buffer });
      try {
        const result = await parser.getText();
        extracted = String(result?.text || '').trim();
      } finally {
        if (typeof parser.destroy === 'function') await parser.destroy().catch(() => {});
      }
      if (!extracted) {
        return res.status(400).json({
          error: 'This PDF appears to be image-only/scanned (no selectable text). Please paste your CV text or upload a text-based PDF.',
        });
      }
    } else {
      extracted = req.file.buffer.toString('utf8').trim();
    }

    if (extracted.length > 20_000) extracted = extracted.slice(0, 20_000);
    const store = loadStore();
    const session = getSession(store, getSessionId(req));
    session.profile.cvText = extracted;
    session.profile.updatedAt = new Date().toISOString();
    saveStore(store);

    res.json({
      ok: true,
      fileName: req.file.originalname,
      charCount: extracted.length,
      cvText: extracted,
    });
  } catch (err) {
    res.status(400).json({ error: `Could not read CV file safely: ${err.message}` });
  }
});

// Live job discovery (Read-only public APIs — no scraping!)
app.get('/api/jobs', rateLimit, async (req, res) => {
  const q = String(req.query.q || '').slice(0, 100);
  const limit = Number(req.query.limit) || 8;
  const result = await searchJobs({ query: q, limit });
  res.json(result);
});

// Auto-recommended jobs matched & risk pre-screened directly against saved CV & preferences
app.get('/api/jobs/recommended', rateLimit, async (req, res) => {
  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 12);
  if (!session.profile.cvText || !session.profile.cvText.trim()) {
    return res.json({ status: 'no_cv', jobs: [], extractedKeywords: [], message: 'Upload or load a CV first to get personalized job recommendations.' });
  }
  const prefs = session.profile.preferences || {};
  const result = await recommendJobsForCv({
    cvText: session.profile.cvText,
    targetRole: prefs.targetRole || '',
    location: prefs.location || '',
    minSalary: prefs.minSalary || '',
    remoteOnly: Boolean(prefs.remoteOnly),
    limit,
  });
  res.json(result);
});

// Run full JobGuard AI Agent analysis + create server-side Draft Ticket (NO auto-submit!)
app.post('/api/agent/analyze', rateLimit, async (req, res) => {
  const body = req.body || {};
  const description = String(body.description || '').trim();
  if (!description || description.length < 15) {
    return res.status(400).json({ error: 'Please provide a job description of at least 15 characters.' });
  }
  if (description.length > 12_000) {
    return res.status(400).json({ error: 'Job description exceeds 12,000 characters.' });
  }

  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  resetDailyCounterIfNeeded(store);
  const canUseAi = store.global.dailyAiCallsCount < MAX_DAILY_AI_CALLS;
  const cvText = typeof body.cvText === 'string' && body.cvText.trim() ? body.cvText : session.profile.cvText;

  try {
    const result = await runJobGuardAgent({
      input: {
        company: body.company,
        title: body.title,
        url: body.url,
        contactEmail: body.contactEmail,
        salary: body.salary,
        location: body.location,
        description,
        isSimulated: Boolean(body.isSimulated),
      },
      cvText,
      canUseAi,
    });

    // Server issues a Draft Ticket inside caller's session for Prepare → Review → Confirm flow
    const ticketId = createId('tkt');
    session.drafts[ticketId] = {
      ticketId,
      runId: result.runId,
      company: result.parsed.company,
      title: result.parsed.title,
      location: result.parsed.location,
      salary: result.parsed.salary,
      url: result.parsed.url,
      contactEmail: result.parsed.contactEmail,
      riskLevel: result.risk.level,
      riskScore: result.risk.score,
      matchScore: result.cvMatch.matchScore,
      coverLetterDraft: result.coverLetterDraft,
      promptInjectionDetected: result.promptInjection.detected,
      isSimulatedData: result.isSimulatedData,
      createdAt: result.createdAt,
      status: 'pending_review',
    };

    // Persist trace & measured metrics (capped at 50 latest traces per session)
    session.traces.unshift({
      runId: result.runId,
      ticketId,
      company: result.parsed.company,
      title: result.parsed.title,
      riskLevel: result.risk.level,
      riskScore: result.risk.score,
      promptInjectionDetected: result.promptInjection.detected,
      executionMeta: result.executionMeta,
      trace: result.trace,
      createdAt: result.createdAt,
    });
    session.traces = session.traces.slice(0, 50);

    session.metrics.totalRuns += 1;
    if (result.executionMeta.mode === 'live_ai') {
      session.metrics.liveAiRuns += 1;
      store.global.dailyAiCallsCount += 1;
    } else {
      session.metrics.fallbackRuns += 1;
    }
    session.metrics.totalTokens += result.executionMeta.totalTokens;
    session.metrics.totalCostUsd += result.executionMeta.costUsd;
    session.metrics.totalDurationMs += result.executionMeta.durationMs;
    if (result.risk.level === 'HIGH') session.metrics.scamsBlocked += 1;
    if (result.promptInjection.detected) session.metrics.injectionsCaught += 1;
    if (result.risk.level === 'INSUFFICIENT_EVIDENCE') session.metrics.insufficientEvidenceCount += 1;

    saveStore(store);

    return res.json({
      ...result,
      ticketId,
      ticketStatus: 'pending_review',
    });
  } catch (err) {
    return res.status(500).json({ error: `Analysis failed safely: ${err.message}` });
  }
});

// Human-in-the-Loop Confirmation Endpoint (Write Tool — Idempotent & Strictly Validated!)
app.post('/api/agent/confirm', rateLimit, (req, res) => {
  const {
    ticketId,
    idempotencyKey,
    confirmed,
    action = 'submit', // 'submit' | 'save' | 'flag_scam'
    coverLetter,
    acknowledgeHighRisk = false,
  } = req.body || {};

  if (!ticketId || typeof ticketId !== 'string') {
    return res.status(400).json({ error: 'Valid server-issued ticketId is required.' });
  }
  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    return res.status(400).json({ error: 'idempotencyKey is required to prevent duplicate actions.' });
  }
  if (confirmed !== true) {
    return res.status(403).json({
      error: 'Explicit human confirmation (confirmed: true) is required. JobGuard AI never auto-submits applications.',
    });
  }

  const store = loadStore();
  const session = getSession(store, getSessionId(req));

  // Check idempotency FIRST — double-clicks never create duplicate applications!
  if (session.idempotency[idempotencyKey]) {
    const existing = session.applications.find((a) => a.id === session.idempotency[idempotencyKey]);
    session.metrics.duplicateSubmitsPrevented += 1;
    saveStore(store);
    return res.json({
      ok: true,
      idempotentReplay: true,
      message: 'Duplicate request ignored safely via Idempotency Key.',
      application: existing || null,
    });
  }

  // Server-side revalidation of Draft Ticket (scoped to caller's session)
  const draft = session.drafts[ticketId];
  if (!draft) {
    return res.status(404).json({ error: 'Draft ticket not found or expired. Re-run analysis first.' });
  }

  // Extra hard guardrail on HIGH risk / Prompt Injection jobs!
  if (action === 'submit' && (draft.riskLevel === 'HIGH' || draft.promptInjectionDetected) && !acknowledgeHighRisk) {
    return res.status(403).json({
      error: 'High-risk or prompt-injection listing blocked from submission. Flag it as a scam instead, or explicitly acknowledge risk.',
      code: 'HIGH_RISK_BLOCKED',
    });
  }

  const statusMap = {
    submit: 'submitted_simulated',
    save: 'saved',
    flag_scam: 'flagged_scam',
  };
  const finalStatus = statusMap[action] || 'saved';
  const appId = createId('app');

  const record = {
    id: appId,
    ticketId,
    company: draft.company,
    title: draft.title,
    location: draft.location,
    salary: draft.salary,
    url: draft.url,
    riskLevel: draft.riskLevel,
    riskScore: draft.riskScore,
    matchScore: draft.matchScore,
    status: finalStatus,
    simulatedSubmission: finalStatus === 'submitted_simulated',
    coverLetter: finalStatus === 'submitted_simulated' ? String(coverLetter ?? draft.coverLetterDraft ?? '').slice(0, 4000) : '',
    isSimulatedData: draft.isSimulatedData,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  draft.status = finalStatus;
  session.applications.unshift(record);
  session.idempotency[idempotencyKey] = appId;
  saveStore(store);

  return res.status(201).json({
    ok: true,
    idempotentReplay: false,
    message:
      finalStatus === 'submitted_simulated'
        ? 'Application recorded (Simulated Submit in MVP — no external CV sent).'
        : finalStatus === 'flagged_scam'
          ? 'Listing flagged as suspicious and blocked from future auto-prep.'
          : 'Listing saved to tracker.',
    application: record,
  });
});

// Tracker list & status update (scoped to caller's session)
app.get('/api/tracker', (req, res) => {
  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  res.json({ applications: session.applications });
});

app.patch('/api/tracker/:id', (req, res) => {
  const allowed = new Set(['saved', 'draft_ready', 'submitted_simulated', 'interview', 'rejected', 'flagged_scam']);
  const { status } = req.body || {};
  if (!allowed.has(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }
  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  const item = session.applications.find((a) => a.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Application not found.' });
  item.status = status;
  item.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ ok: true, application: item });
});

// Agent Trace & Real Measured Metrics (Behind-the-Screen view for judges!)
app.get('/api/metrics', (req, res) => {
  const store = loadStore();
  const session = getSession(store, getSessionId(req));
  resetDailyCounterIfNeeded(store);
  const m = session.metrics;
  const avgDurationMs = m.totalRuns ? Math.round(m.totalDurationMs / m.totalRuns) : 0;
  const avgCostUsd = m.totalRuns ? m.totalCostUsd / m.totalRuns : 0;
  res.json({
    metrics: {
      ...m,
      dailyAiCallsDate: store.global.dailyAiCallsDate,
      dailyAiCallsCount: store.global.dailyAiCallsCount,
      avgDurationMs,
      avgCostUsd,
      trackedCount: session.applications.length,
      lastScanAt: session.traces[0]?.createdAt || null,
      monitoredSources: MONITORED_SOURCES,
      monitoredSourcesCount: MONITORED_SOURCES.length,
    },
    traces: session.traces.slice(0, 20),
  });
});

// Explicit Privacy Delete ("Delete My Data" / "احذف بياناتي") — scoped ONLY to caller's session!
app.post('/api/privacy/delete', (req, res) => {
  wipeUserData(getSessionId(req));
  res.json({
    ok: true,
    message: 'All CV text, preferences, draft tickets, tracker entries, and session traces for your browser session have been permanently deleted.',
  });
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
app.use(express.static(distDir));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) res.status(200).send('JobGuard AI API is running. Build frontend with npm run build.');
  });
});

app.listen(PORT, HOST, () => {
  console.log(`JobGuard AI server running at http://${HOST}:${PORT}`);
});
