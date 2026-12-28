import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const MAX_SESSIONS = 100;

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function defaultSession() {
  return {
    profile: {
      cvText: '',
      preferences: {
        targetRole: '',
        location: 'Remote / UAE / Global',
        minSalary: '',
        remoteOnly: true,
      },
      updatedAt: null,
    },
    drafts: {},        // ticketId -> draft record
    idempotency: {},   // idempotencyKey -> applicationId
    applications: [],  // tracker items
    traces: [],        // latest agent run traces (capped at 50)
    metrics: {
      totalRuns: 0,
      liveAiRuns: 0,
      fallbackRuns: 0,
      totalTokens: 0,
      totalCostUsd: 0,
      totalDurationMs: 0,
      scamsBlocked: 0,
      injectionsCaught: 0,
      insufficientEvidenceCount: 0,
      duplicateSubmitsPrevented: 0,
    },
    lastActiveAt: new Date().toISOString(),
  };
}

function defaultStore() {
  return {
    global: {
      dailyAiCallsDate: todayKey(),
      dailyAiCallsCount: 0,
    },
    sessions: {
      default: defaultSession(),
    },
  };
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function normalizeSessionId(raw) {
  if (!raw || typeof raw !== 'string') return 'default';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleaned || cleaned === '__proto__' || cleaned === 'constructor' || cleaned === 'prototype') {
    return 'default';
  }
  return cleaned.slice(0, 64);
}

function normalizeSession(raw) {
  const base = defaultSession();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    profile: {
      ...base.profile,
      ...(raw.profile || {}),
      preferences: {
        ...base.profile.preferences,
        ...(raw.profile?.preferences || {}),
      },
    },
    drafts: raw.drafts && typeof raw.drafts === 'object' ? raw.drafts : {},
    idempotency: raw.idempotency && typeof raw.idempotency === 'object' ? raw.idempotency : {},
    applications: Array.isArray(raw.applications) ? raw.applications : [],
    traces: Array.isArray(raw.traces) ? raw.traces : [],
    metrics: {
      ...base.metrics,
      ...(raw.metrics || {}),
    },
  };
}

export function loadStore() {
  ensureDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = defaultStore();
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);

    // Backward-compatibility: migrate legacy single-user store.json into sessions.default
    if (!parsed.sessions && (parsed.profile || parsed.applications || parsed.traces)) {
      const migrated = defaultStore();
      migrated.sessions.default = normalizeSession(parsed);
      migrated.global.dailyAiCallsDate = parsed.metrics?.dailyAiCallsDate || todayKey();
      migrated.global.dailyAiCallsCount = Number(parsed.metrics?.dailyAiCallsCount) || 0;
      return migrated;
    }

    const sessions = {};
    if (parsed.sessions && typeof parsed.sessions === 'object') {
      for (const [k, v] of Object.entries(parsed.sessions)) {
        const safeKey = normalizeSessionId(k);
        sessions[safeKey] = normalizeSession(v);
      }
    }
    if (!sessions.default) sessions.default = defaultSession();

    return {
      global: {
        dailyAiCallsDate: parsed.global?.dailyAiCallsDate || todayKey(),
        dailyAiCallsCount: Number(parsed.global?.dailyAiCallsCount) || 0,
      },
      sessions,
    };
  } catch {
    return defaultStore();
  }
}

function pruneOldSessions(store) {
  const keys = Object.keys(store.sessions);
  if (keys.length <= MAX_SESSIONS) return;
  const sortable = keys
    .filter((k) => k !== 'default')
    .sort((a, b) => {
      const ta = Date.parse(store.sessions[a]?.lastActiveAt || 0) || 0;
      const tb = Date.parse(store.sessions[b]?.lastActiveAt || 0) || 0;
      return ta - tb;
    });
  while (Object.keys(store.sessions).length > MAX_SESSIONS && sortable.length > 0) {
    const oldest = sortable.shift();
    delete store.sessions[oldest];
  }
}

export function getSession(store, rawSessionId) {
  const sessionId = normalizeSessionId(rawSessionId);
  if (!store.sessions[sessionId]) {
    store.sessions[sessionId] = defaultSession();
    pruneOldSessions(store);
  }
  store.sessions[sessionId].lastActiveAt = new Date().toISOString();
  return store.sessions[sessionId];
}

export function saveStore(store) {
  ensureDir();
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function resetDailyCounterIfNeeded(store) {
  const today = todayKey();
  if (!store.global) {
    store.global = { dailyAiCallsDate: today, dailyAiCallsCount: 0 };
    return;
  }
  if (store.global.dailyAiCallsDate !== today) {
    store.global.dailyAiCallsDate = today;
    store.global.dailyAiCallsCount = 0;
  }
}

/** Wipes ONLY the caller's session so one judge never erases another judge's data */
export function wipeUserData(rawSessionId = 'default') {
  const store = loadStore();
  const sessionId = normalizeSessionId(rawSessionId);
  store.sessions[sessionId] = defaultSession();
  saveStore(store);
  return store.sessions[sessionId];
}

export function createId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

/** Redacts raw emails & phone numbers before storing in logs/traces */
export function redactPII(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[email-redacted]')
    .replace(/(?:\+?\d[\d\s\-()]{7,}\d)/g, '[phone-redacted]');
}
