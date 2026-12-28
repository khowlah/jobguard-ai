import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  HelpCircle,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
  Lock,
  Send,
  Bookmark,
  Flag,
  CopyCheck,
  X,
  Briefcase,
  Sparkles,
} from 'lucide-react';

const RISK_STYLES = {
  LOW: {
    bg: 'bg-emerald-50 border-emerald-200',
    badge: 'bg-emerald-600 text-white',
    text: 'text-emerald-900',
    Icon: ShieldCheck,
  },
  MEDIUM: {
    bg: 'bg-amber-50 border-amber-200',
    badge: 'bg-amber-500 text-white',
    text: 'text-amber-900',
    Icon: AlertTriangle,
  },
  HIGH: {
    bg: 'bg-rose-50 border-rose-200',
    badge: 'bg-rose-600 text-white',
    text: 'text-rose-900',
    Icon: ShieldAlert,
  },
  INSUFFICIENT_EVIDENCE: {
    bg: 'bg-slate-100 border-slate-300',
    badge: 'bg-slate-700 text-white',
    text: 'text-slate-900',
    Icon: HelpCircle,
  },
};

function checkIcon(status) {
  if (status === 'pass') return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />;
  if (status === 'fail') return <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />;
  if (status === 'warn') return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
  return <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />;
}

export default function AnalysisView({ report, lang, t, onClose, onActionDone }) {
  const [coverLetter, setCoverLetter] = useState(report?.coverLetterDraft || '');
  const [ackHighRisk, setAckHighRisk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [lastIdemKey, setLastIdemKey] = useState(null);

  useEffect(() => {
    setCoverLetter(report?.coverLetterDraft || '');
    setAckHighRisk(false);
    setFeedback(null);
    setLastIdemKey(null);
  }, [report?.ticketId]);

  if (!report) return null;

  const style = RISK_STYLES[report.risk.level] || RISK_STYLES.INSUFFICIENT_EVIDENCE;
  const RiskIcon = style.Icon;
  const isHighRisk = report.risk.level === 'HIGH' || report.promptInjection?.detected;

  async function sendConfirmation(action, reuseKey = null) {
    setBusy(true);
    setFeedback(null);
    const idempotencyKey =
      reuseKey || `${report.ticketId}_${action}_${Date.now()}`;
    try {
      const res = await fetch('/api/agent/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: report.ticketId,
          idempotencyKey,
          confirmed: true,
          action,
          coverLetter,
          acknowledgeHighRisk: ackHighRisk,
        }),
      });
      const raw = await res.text();
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { error: raw.slice(0, 160) || `HTTP ${res.status}` }; }
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Action blocked.' });
      } else {
        setLastIdemKey(idempotencyKey);
        setFeedback({
          type: data.idempotentReplay ? 'info' : 'success',
          text: data.idempotentReplay
            ? (lang === 'ar'
                ? 'تم منع التكرار بنجاح! نفس مفتاح Idempotency Key أرجع نفس الطلب السابق دون إنشاء نسخة مكررة.'
                : 'Duplicate prevented safely! Replaying the same Idempotency Key returned the existing record without creating a duplicate.')
            : data.message,
        });
        if (onActionDone) onActionDone();
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className={`rounded-2xl border p-5 ${style.bg}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl ${style.badge}`}>
              <RiskIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${style.badge}`}>
                  {t.riskLevels[report.risk.level]} ({report.risk.score}/100)
                </span>
                {report.isSimulatedData && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-white/80 text-slate-700 border border-slate-300">
                    {t.demoLabel}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-white/80 text-slate-600 border border-slate-200">
                  {report.executionMeta.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
                </span>
              </div>
              <h2 className={`text-xl font-bold mt-2 ${style.text}`}>{report.parsed.title}</h2>
              <p className="text-sm text-slate-700 mt-0.5 flex flex-wrap items-center gap-2">
                <Briefcase className="w-4 h-4" />
                <span>{report.parsed.company}</span>
                <span>•</span>
                <span>{report.parsed.location}</span>
                {report.parsed.salary && report.parsed.salary !== 'Not specified' && (
                  <>
                    <span>•</span>
                    <span>{report.parsed.salary}</span>
                  </>
                )}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white/80 hover:bg-white text-slate-600 border border-slate-200 cursor-pointer"
              title={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-800 bg-white/75 rounded-xl p-3.5 border border-white">
          {lang === 'ar' ? report.summaryAr : report.summaryEn}
        </p>
      </div>

      {/* Prompt Injection Alert */}
      {report.promptInjection?.detected && (
        <div className="rounded-2xl border-2 border-purple-400 bg-purple-50 p-4">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-purple-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-purple-900 text-sm">{t.injectionAlert}</h3>
              <p className="text-xs text-purple-800 mt-1">{t.injectionBody}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {report.promptInjection.signals.map((sig, i) => (
                  <code key={i} className="text-xs px-2 py-1 rounded bg-purple-100 text-purple-900 border border-purple-200">
                    “{sig.evidence}”
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid: Passive Checks + Scam Signals & CV Match */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Passive Security Checks */}
        <div className="card p-5">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            {t.passiveChecks}
          </h3>
          <p className="text-xs text-slate-500 mt-1 mb-3">{t.passiveDisclaimer}</p>
          <div className="space-y-2.5">
            {report.securityChecks.map((chk) => (
              <div key={chk.id} className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                {checkIcon(chk.status)}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900">{chk.name}</p>
                  <p className="text-xs text-slate-600 mt-0.5 break-words">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Scam Signals + Grounded CV Match */}
        <div className="space-y-5">
          <div className="card p-5">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              {t.scamSignals}
            </h3>
            {report.scamSignals.length === 0 ? (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 mt-3">
                {t.noScamSignals}
              </p>
            ) : (
              <div className="space-y-2 mt-3">
                {report.scamSignals.map((sig) => (
                  <div key={sig.id} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-rose-900">{sig.label}</span>
                      <span className="text-[11px] font-bold text-rose-700">+{sig.weight}</span>
                    </div>
                    <p className="text-xs text-rose-800 mt-1">Evidence: “{sig.evidence}”</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                {t.cvMatchTitle}
              </h3>
              {report.cvMatch.hasCv && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                  {report.cvMatch.matchScore}%
                </span>
              )}
            </div>
            {!report.cvMatch.hasCv ? (
              <p className="text-xs text-slate-500 mt-2">{t.noCvNote}</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="text-xs text-slate-600">{report.cvMatch.note}</p>
                {report.cvMatch.matchedSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-emerald-700 mb-1">{t.matchedSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.matchedSkills.map((s) => (
                        <span key={s} className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {report.cvMatch.missingSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-amber-700 mb-1">{t.missingSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.missingSkills.map((s) => (
                        <span key={s} className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Human Approval Review Card (Prepare → Review → Confirm → Execute) */}
      <div className="card p-5 border-2 border-indigo-200 bg-indigo-50/30">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-600" />
              {t.reviewCardTitle}
            </h3>
            <p className="text-xs text-slate-600 mt-1">{t.reviewCardSub}</p>
          </div>
          <span className="text-[11px] font-mono bg-white border border-slate-200 px-2 py-1 rounded-lg text-slate-500">
            Ticket: {report.ticketId}
          </span>
        </div>

        <p className="text-xs text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 mt-3">
          {t.simulatedNote}
        </p>

        <div className="mt-3">
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            {t.coverLetterLabel}
          </label>
          <textarea
            rows={5}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder={isHighRisk ? 'Draft locked due to high risk. Flag as scam or verify independently.' : ''}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {isHighRisk && (
          <label className="flex items-start gap-2 mt-3 text-xs text-rose-800 cursor-pointer">
            <input
              type="checkbox"
              checked={ackHighRisk}
              onChange={(e) => setAckHighRisk(e.target.checked)}
              className="mt-0.5 rounded border-rose-400"
            />
            <span>{t.highRiskCheck}</span>
          </label>
        )}

        <div className="flex flex-wrap gap-2.5 mt-4">
          <button
            disabled={busy || (isHighRisk && !ackHighRisk)}
            onClick={() => sendConfirmation('submit')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-semibold transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            {t.confirmSubmit}
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('save')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold transition cursor-pointer"
          >
            <Bookmark className="w-4 h-4" />
            {t.saveOnly}
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('flag_scam')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition cursor-pointer"
          >
            <Flag className="w-4 h-4" />
            {t.flagScam}
          </button>
          {lastIdemKey && (
            <button
              disabled={busy}
              onClick={() => sendConfirmation('submit', lastIdemKey)}
              className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold transition cursor-pointer"
            >
              <CopyCheck className="w-4 h-4" />
              {t.testDuplicate}
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : feedback.type === 'info'
                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
