import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function defaultStore() {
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
      dailyAiCallsDate: new Date().toISOString().slice(0, 10),
      dailyAiCallsCount: 0,
    },
  };
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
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
    return { ...defaultStore(), ...parsed, metrics: { ...defaultStore().metrics, ...(parsed.metrics || {}) } };
  } catch {
    return defaultStore();
  }
}

export function saveStore(store) {
  ensureDir();
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function resetDailyCounterIfNeeded(store) {
  const today = new Date().toISOString().slice(0, 10);
  if (store.metrics.dailyAiCallsDate !== today) {
    store.metrics.dailyAiCallsDate = today;
    store.metrics.dailyAiCallsCount = 0;
  }
}

export function wipeUserData() {
  const fresh = defaultStore();
  saveStore(fresh);
  return fresh;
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
