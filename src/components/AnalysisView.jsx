import React, { useState, useEffect } from 'react';
import {
  Check,
  X,
  AlertCircle,
  Minus,
  Lock,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Flag,
  Copy,
} from 'lucide-react';

const RISK_STYLES = {
  LOW: {
    pill: 'sk-pill-low',
    pearl: 'sk-pearl sk-pearl-matcha',
    plate: 'sk-lux-matcha-tray',
  },
  MEDIUM: {
    pill: 'sk-pill-medium',
    pearl: 'sk-pearl sk-pearl-matcha',
    plate: 'sk-lux-card',
  },
  HIGH: {
    pill: 'sk-pill-high',
    pearl: 'sk-pearl sk-pearl-wine',
    plate: 'sk-lux-hero',
  },
  INSUFFICIENT_EVIDENCE: {
    pill: 'sk-pill-unknown',
    pearl: 'sk-pearl sk-pearl-plum',
    plate: 'sk-lux-card',
  },
};

function checkGlyph(status) {
  if (status === 'pass') return <Check strokeWidth={1.5} className="w-3.5 h-3.5 text-[#6D761E] shrink-0 mt-0.5" />;
  if (status === 'fail') return <X strokeWidth={1.5} className="w-3.5 h-3.5 text-[#6B213A] shrink-0 mt-0.5" />;
  if (status === 'warn') return <AlertCircle strokeWidth={1.25} className="w-3.5 h-3.5 text-[#7A6128] shrink-0 mt-0.5" />;
  return <Minus strokeWidth={1.25} className="w-3.5 h-3.5 text-[#5B2A4E]/60 shrink-0 mt-0.5" />;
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
  const isHighRisk = report.risk.level === 'HIGH' || report.promptInjection?.detected;
  const isDarkPlate = report.risk.level === 'HIGH';
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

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
        setFeedback({ type: 'error', text: data.error || 'Action declined.' });
      } else {
        setLastIdemKey(idempotencyKey);
        setFeedback({
          type: data.idempotentReplay ? 'info' : 'success',
          text: data.idempotentReplay
            ? lang === 'ar'
              ? 'تم منع التكرار بنجاح عبر مفتاح Idempotency — لم يُنشأ سجل مكرر.'
              : 'Duplicate request safely ignored via Idempotency Key — no duplicate record created.'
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
    <div className="space-y-7">
      {onClose && (
        <button
          onClick={onClose}
          className="sk-lux-btn-cream inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium cursor-pointer"
        >
          <BackIcon strokeWidth={1.25} className="w-3.5 h-3.5 text-[#5B2A4E]" />
          <span>{t.close}</span>
        </button>
      )}

      {/* Embossed Verdict Plate */}
      <div className={`${style.plate} p-7 sm:p-8`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold ${style.pill}`}>
              <span className={style.pearl} />
              {t.riskLevels[report.risk.level]} · {report.risk.score}/100
            </span>
            {report.isSimulatedData && (
              <span className="px-2.5 py-1 text-[11px] font-medium rounded-full sk-pill-unknown">
                {t.demoLabel}
              </span>
            )}
            <span className={`text-[11px] ${isDarkPlate ? 'text-[#DDE5A0]/80' : 'text-[#5B2A4E]'}`}>
              {report.executionMeta.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
            </span>
          </div>
          <span dir="ltr" className={`text-[11px] font-mono ${isDarkPlate ? 'text-[#F3EFE6]/70' : 'text-[#5B2A4E]/80'}`}>
            REF {report.ticketId}
          </span>
        </div>

        <hr className="sk-groove my-5" />

        <div className="space-y-1.5">
          <p className={`lux-micro ${isDarkPlate ? 'text-[#DDE5A0]' : 'text-[#5B2A4E]'}`}>
            {t.reportTitle}
          </p>
          <h2 className={`font-wordmark text-3xl sm:text-4xl font-semibold leading-tight ${isDarkPlate ? 'text-[#F3EFE6]' : 'text-[#2E1A2B]'}`}>
            {report.parsed.title}
          </h2>
          <p className={`text-xs flex flex-wrap items-center gap-2 pt-1 ${isDarkPlate ? 'text-[#DDE5A0]/90' : 'text-[#5B2A4E]'}`}>
            <span className={`font-semibold ${isDarkPlate ? 'text-[#F3EFE6]' : 'text-[#2E1A2B]'}`}>{report.parsed.company}</span>
            <span>/</span>
            <span>{report.parsed.location}</span>
            {report.parsed.salary && report.parsed.salary !== 'Not specified' && (
              <>
                <span>/</span>
                <span>{report.parsed.salary}</span>
              </>
            )}
          </p>
        </div>

        <div className={`mt-5 rounded-xl p-4 text-sm leading-relaxed ${isDarkPlate ? 'bg-[#2E1A2B]/65 border border-[#DDE5A0]/20 text-[#F3EFE6]' : 'sk-lux-inset text-[#2E1A2B]'}`}>
          {lang === 'ar' ? report.summaryAr : report.summaryEn}
        </div>
      </div>

      {/* Prompt Injection Quarantine Plate */}
      {report.promptInjection?.detected && (
        <div className="sk-lux-hero p-6 border border-[#B9C44A]/60">
          <div className="flex items-start gap-3.5">
            <Lock strokeWidth={1.25} className="w-5 h-5 text-[#B9C44A] shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="lux-micro text-[#DDE5A0]">{t.injectionAlert}</p>
              <p className="text-xs sm:text-sm text-[#F3EFE6]/90 leading-relaxed">{t.injectionBody}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {report.promptInjection.signals.map((sig, i) => (
                  <code
                    key={i}
                    className="text-xs px-2.5 py-1 rounded-lg bg-[#2E1A2B] text-[#DDE5A0] border border-[#B9C44A]/45"
                  >
                    “{sig.evidence}”
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two-Column Tactile Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="sk-lux-card p-6 space-y-3">
          <div>
            <p className="lux-micro text-[#5B2A4E]">{t.passiveChecks}</p>
            <p className="text-xs text-[#5B2A4E]/80 mt-1 leading-relaxed">{t.passiveDisclaimer}</p>
          </div>
          <hr className="sk-groove" />
          <div className="space-y-2.5">
            {report.securityChecks.map((chk) => (
              <div key={chk.id} className="sk-lux-inset p-3.5 flex items-start gap-3">
                {checkGlyph(chk.status)}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#2E1A2B]">{chk.name}</p>
                  <p className="text-xs text-[#5B2A4E] mt-0.5 break-words leading-relaxed">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-6">
          <section className="sk-lux-card p-6 space-y-3">
            <p className="lux-micro text-[#5B2A4E]">{t.scamSignals}</p>
            {report.scamSignals.length === 0 ? (
              <div className="sk-lux-matcha-tray p-4 text-xs font-medium flex items-center gap-2.5">
                <span className="sk-pearl sk-pearl-matcha" />
                <span>{t.noScamSignals}</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {report.scamSignals.map((sig) => (
                  <div key={sig.id} className="rounded-xl p-3.5 bg-[#F5E9ED] border border-[#6B213A]/20 shadow-inner">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#6B213A]">{sig.label}</span>
                      <span dir="ltr" className="text-[11px] font-mono font-semibold text-[#6B213A]">+{sig.weight}</span>
                    </div>
                    <p className="text-xs text-[#5B2A4E] mt-1">Evidence: “{sig.evidence}”</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="sk-lux-card p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="lux-micro text-[#5B2A4E]">{t.cvMatchTitle}</p>
              {report.cvMatch.hasCv && (
                <span className="font-wordmark text-2xl font-semibold text-[#2E1A2B]">
                  {report.cvMatch.matchScore}%
                </span>
              )}
            </div>
            {!report.cvMatch.hasCv ? (
              <p className="text-xs text-[#5B2A4E]">{t.noCvNote}</p>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs text-[#5B2A4E]">{report.cvMatch.note}</p>
                {report.cvMatch.matchedSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-[#2E1A2B] mb-2">{t.matchedSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.matchedSkills.map((s) => (
                        <span key={s} className="text-xs font-medium px-2.5 py-0.5 rounded-full sk-pill-low">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {report.cvMatch.missingSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-[#5B2A4E] mb-2">{t.missingSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.missingSkills.map((s) => (
                        <span key={s} className="text-xs font-medium px-2.5 py-0.5 rounded-full sk-pill-medium">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Double-Beveled Stamped Human Authorization Sheet */}
      <section className="sk-lux-stamp p-7 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="lux-micro text-[#5B2A4E] flex items-center gap-2">
              <Lock strokeWidth={1.25} className="w-3.5 h-3.5" />
              {t.reviewCardTitle}
            </p>
            <p className="text-xs sm:text-sm text-[#5B2A4E]/85">{t.reviewCardSub}</p>
          </div>
          <span className="text-[11px] text-[#2E1A2B] sk-lux-inset px-3 py-1.5">
            {t.simulatedNote}
          </span>
        </div>

        <hr className="sk-groove" />

        <div>
          <label className="block lux-micro text-[#5B2A4E] mb-2">{t.coverLetterLabel}</label>
          <textarea
            rows={5}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder={
              isHighRisk
                ? 'Draft withheld due to high-risk findings. Quarantine this listing or verify independently.'
                : ''
            }
            className="sk-lux-input w-full px-4 py-3 text-sm leading-relaxed"
          />
        </div>

        {isHighRisk && (
          <label className="flex items-start gap-2.5 text-xs font-medium text-[#6B213A] cursor-pointer">
            <input
              type="checkbox"
              checked={ackHighRisk}
              onChange={(e) => setAckHighRisk(e.target.checked)}
              className="mt-0.5 accent-[#5B2A4E]"
            />
            <span>{t.highRiskCheck}</span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            disabled={busy || (isHighRisk && !ackHighRisk)}
            onClick={() => sendConfirmation('submit')}
            className="sk-lux-btn-matcha inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <span>{t.confirmSubmit}</span>
            <ArrowUpRight strokeWidth={1.25} className="w-3.5 h-3.5" />
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('save')}
            className="sk-lux-btn-cream inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <Bookmark strokeWidth={1.25} className="w-3.5 h-3.5 text-[#5B2A4E]" />
            <span>{t.saveOnly}</span>
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('flag_scam')}
            className="sk-lux-btn-wine inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <Flag strokeWidth={1.25} className="w-3.5 h-3.5" />
            <span>{t.flagScam}</span>
          </button>
          {lastIdemKey && (
            <button
              disabled={busy}
              onClick={() => sendConfirmation('submit', lastIdemKey)}
              className="sk-lux-btn-plum inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
            >
              <Copy strokeWidth={1.25} className="w-3.5 h-3.5" />
              <span>{t.testDuplicate}</span>
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium ${
              feedback.type === 'success'
                ? 'sk-lux-matcha-tray'
                : feedback.type === 'info'
                  ? 'sk-pill-unknown'
                  : 'sk-pill-high'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>
    </div>
  );
}
