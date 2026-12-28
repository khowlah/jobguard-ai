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
    panel: 'sk-matcha-well',
    pill: 'sk-pill-matcha',
    led: 'sk-led sk-led-matcha',
    iconBg: 'sk-logo-plate',
    iconColor: 'text-[#DDE5A0]',
    Icon: ShieldCheck,
  },
  MEDIUM: {
    panel: 'sk-card border-[#C8B572]',
    pill: 'sk-pill-olive-warn',
    led: 'sk-led sk-led-matcha',
    iconBg: 'bg-gradient-to-b from-[#E5D594] to-[#C8B362] border border-[#9E8B42] shadow',
    iconColor: 'text-[#2E1A2B]',
    Icon: AlertTriangle,
  },
  HIGH: {
    panel: 'sk-plum-panel',
    pill: 'sk-pill-danger',
    led: 'sk-led sk-led-danger',
    iconBg: 'bg-gradient-to-b from-[#8F3150] to-[#58192E] border border-[#3B0E1D] shadow-lg',
    iconColor: 'text-[#F3EFE6]',
    Icon: ShieldAlert,
  },
  INSUFFICIENT_EVIDENCE: {
    panel: 'sk-card',
    pill: 'sk-pill-cream',
    led: 'sk-led sk-led-plum',
    iconBg: 'sk-logo-plate',
    iconColor: 'text-[#F3EFE6]',
    Icon: HelpCircle,
  },
};

function checkIcon(status) {
  if (status === 'pass') return <CheckCircle2 className="w-4 h-4 text-[#6B751C] shrink-0 mt-0.5" />;
  if (status === 'fail') return <XCircle className="w-4 h-4 text-[#7D2240] shrink-0 mt-0.5" />;
  if (status === 'warn') return <AlertTriangle className="w-4 h-4 text-[#8D6F1B] shrink-0 mt-0.5" />;
  return <Info className="w-4 h-4 text-[#5B2A4E]/60 shrink-0 mt-0.5" />;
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
  const isDarkPanel = report.risk.level === 'HIGH';

  async function sendConfirmation(action, reuseKey = null) {
    setBusy(true);
    setFeedback(null);
    const idempotencyKey = reuseKey || `${report.ticketId}_${action}_${Date.now()}`;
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
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { error: raw.slice(0, 160) || `HTTP ${res.status}` };
      }
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Action blocked.' });
      } else {
        setLastIdemKey(idempotencyKey);
        setFeedback({
          type: data.idempotentReplay ? 'info' : 'success',
          text: data.idempotentReplay
            ? lang === 'ar'
              ? 'تم منع التكرار بنجاح! نفس مفتاح Idempotency Key أرجع نفس الطلب السابق دون إنشاء نسخة مكررة.'
              : 'Duplicate prevented safely! Replaying the same Idempotency Key returned the existing record without creating a duplicate.'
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
      {/* Embossed Verdict Plate */}
      <div className={`p-5 sm:p-6 ${style.panel}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`p-3 rounded-2xl ${style.iconBg}`}>
              <RiskIcon className={`w-6 h-6 ${style.iconColor}`} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${style.pill}`}>
                  <span className={style.led} />
                  {t.riskLevels[report.risk.level]} ({report.risk.score}/100)
                </span>
                {report.isSimulatedData && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold sk-pill-cream">
                    {t.demoLabel}
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold sk-pill-cream">
                  {report.executionMeta.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
                </span>
              </div>
              <h2 className={`text-xl font-extrabold mt-2.5 ${isDarkPanel ? 'text-[#F3EFE6]' : 'text-[#2E1A2B]'}`}>
                {report.parsed.title}
              </h2>
              <p className={`text-xs mt-1 flex flex-wrap items-center gap-2 ${isDarkPanel ? 'text-[#DDE5A0]' : 'text-[#5B2A4E]'}`}>
                <Briefcase className="w-3.5 h-3.5" />
                <span className="font-semibold">{report.parsed.company}</span>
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
              className="sk-btn-cream p-2 cursor-pointer"
              title={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className={`mt-4 rounded-xl p-4 text-sm leading-relaxed ${isDarkPanel ? 'bg-[#2E1A2B]/65 border border-[#F3EFE6]/15 text-[#F3EFE6]' : 'sk-inset text-[#2E1A2B]'}`}>
          {lang === 'ar' ? report.summaryAr : report.summaryEn}
        </div>
      </div>

      {/* Prompt Injection Blocked Plate */}
      {report.promptInjection?.detected && (
        <div className="sk-plum-panel p-5 border-2 border-[#B9C44A]">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-[#B9C44A] text-[#2E1A2B] shrink-0 shadow">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-[#DDE5A0] text-sm">{t.injectionAlert}</h3>
              <p className="text-xs text-[#F3EFE6]/90 mt-1">{t.injectionBody}</p>
              <div className="flex flex-wrap gap-2 mt-2.5">
                {report.promptInjection.signals.map((sig, i) => (
                  <code key={i} className="text-xs px-2.5 py-1 rounded-lg bg-[#2E1A2B] text-[#DDE5A0] border border-[#B9C44A]/50">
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
        <div className="sk-card p-5">
          <h3 className="font-extrabold text-[#2E1A2B] text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#5B2A4E]" />
            {t.passiveChecks}
          </h3>
          <p className="text-xs text-[#5B2A4E]/80 mt-1 mb-3">{t.passiveDisclaimer}</p>
          <hr className="sk-groove mb-3" />
          <div className="space-y-2.5">
            {report.securityChecks.map((chk) => (
              <div key={chk.id} className="sk-inset p-3 flex items-start gap-2.5">
                {checkIcon(chk.status)}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2E1A2B]">{chk.name}</p>
                  <p className="text-xs text-[#5B2A4E] mt-0.5 break-words">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          {/* Scam Signals */}
          <div className="sk-card p-5">
            <h3 className="font-extrabold text-[#2E1A2B] text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#7D2240]" />
              {t.scamSignals}
            </h3>
            {report.scamSignals.length === 0 ? (
              <div className="sk-matcha-well p-3.5 mt-3 text-xs font-semibold flex items-center gap-2">
                <span className="sk-led sk-led-matcha shrink-0" />
                {t.noScamSignals}
              </div>
            ) : (
              <div className="space-y-2.5 mt-3">
                {report.scamSignals.map((sig) => (
                  <div key={sig.id} className="rounded-xl p-3 bg-[#F6E9EE] border border-[#D4AEBC] shadow-inner">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4E1629]">{sig.label}</span>
                      <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full sk-pill-danger">+{sig.weight}</span>
                    </div>
                    <p className="text-xs text-[#5B2A4E] mt-1">Evidence: “{sig.evidence}”</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grounded CV Match */}
          <div className="sk-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-[#2E1A2B] text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#5B2A4E]" />
                {t.cvMatchTitle}
              </h3>
              {report.cvMatch.hasCv && (
                <span className="px-3 py-0.5 rounded-full text-xs font-extrabold sk-pill-plum">
                  {report.cvMatch.matchScore}%
                </span>
              )}
            </div>
            {!report.cvMatch.hasCv ? (
              <p className="text-xs text-[#5B2A4E]/80 mt-2">{t.noCvNote}</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                <p className="text-xs text-[#5B2A4E]">{report.cvMatch.note}</p>
                {report.cvMatch.matchedSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold text-[#2E1A2B] mb-1.5">{t.matchedSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.matchedSkills.map((s) => (
                        <span key={s} className="text-xs font-semibold px-2.5 py-0.5 rounded-full sk-pill-matcha">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {report.cvMatch.missingSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold text-[#5B2A4E] mb-1.5">{t.missingSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.missingSkills.map((s) => (
                        <span key={s} className="text-xs font-semibold px-2.5 py-0.5 rounded-full sk-pill-olive-warn">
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

      {/* Physical Stamped Human Approval Review Card */}
      <div className="sk-stamp-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-[#2E1A2B] text-base flex items-center gap-2">
              <span className="p-1.5 rounded-lg sk-logo-plate text-[#B9C44A]">
                <Lock className="w-4 h-4" />
              </span>
              {t.reviewCardTitle}
            </h3>
            <p className="text-xs text-[#5B2A4E] mt-1">{t.reviewCardSub}</p>
          </div>
          <span className="text-[11px] font-mono sk-inset px-2.5 py-1 text-[#2E1A2B] font-semibold">
            Ticket: {report.ticketId}
          </span>
        </div>

        <div className="sk-matcha-well px-3.5 py-2 mt-3 text-xs font-semibold">
          {t.simulatedNote}
        </div>

        <div className="mt-4">
          <label className="block text-xs font-bold text-[#2E1A2B] mb-1.5">
            {t.coverLetterLabel}
          </label>
          <textarea
            rows={5}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder={isHighRisk ? 'Draft locked due to high risk. Flag as scam or verify independently.' : ''}
            className="sk-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        {isHighRisk && (
          <label className="flex items-start gap-2.5 mt-3 text-xs font-semibold text-[#5F1B33] cursor-pointer">
            <input
              type="checkbox"
              checked={ackHighRisk}
              onChange={(e) => setAckHighRisk(e.target.checked)}
              className="mt-0.5 accent-[#5B2A4E]"
            />
            <span>{t.highRiskCheck}</span>
          </label>
        )}

        <div className="flex flex-wrap gap-3 mt-5">
          <button
            disabled={busy || (isHighRisk && !ackHighRisk)}
            onClick={() => sendConfirmation('submit')}
            className="sk-btn-matcha inline-flex items-center gap-2 px-5 py-2.5 text-sm font-extrabold cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {t.confirmSubmit}
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('save')}
            className="sk-btn-cream inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold cursor-pointer"
          >
            <Bookmark className="w-4 h-4" />
            {t.saveOnly}
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('flag_scam')}
            className="sk-btn-danger inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold cursor-pointer"
          >
            <Flag className="w-4 h-4" />
            {t.flagScam}
          </button>
          {lastIdemKey && (
            <button
              disabled={busy}
              onClick={() => sendConfirmation('submit', lastIdemKey)}
              className="sk-btn-plum inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              <CopyCheck className="w-4 h-4" />
              {t.testDuplicate}
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`mt-4 rounded-xl px-4 py-2.5 text-xs font-bold border ${
              feedback.type === 'success'
                ? 'sk-matcha-well'
                : feedback.type === 'info'
                  ? 'sk-pill-cream'
                  : 'bg-[#F6E9EE] text-[#5F1B33] border-[#C98DA2]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
