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
    pill: 'lux-pill-low',
    accentBorder: 'border-s-[3px] border-s-[#1F4E3D]',
  },
  MEDIUM: {
    pill: 'lux-pill-medium',
    accentBorder: 'border-s-[3px] border-s-[#967738]',
  },
  HIGH: {
    pill: 'lux-pill-high',
    accentBorder: 'border-s-[3px] border-s-[#6D1F2E]',
  },
  INSUFFICIENT_EVIDENCE: {
    pill: 'lux-pill-unknown',
    accentBorder: 'border-s-[3px] border-s-[#6B7280]',
  },
};

function checkGlyph(status) {
  if (status === 'pass') return <Check strokeWidth={1.5} className="w-3.5 h-3.5 text-[#1F4E3D] shrink-0 mt-0.5" />;
  if (status === 'fail') return <X strokeWidth={1.5} className="w-3.5 h-3.5 text-[#6D1F2E] shrink-0 mt-0.5" />;
  if (status === 'warn') return <AlertCircle strokeWidth={1.5} className="w-3.5 h-3.5 text-[#967738] shrink-0 mt-0.5" />;
  return <Minus strokeWidth={1.5} className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />;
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
    <div className="space-y-8">
      {onClose && (
        <button
          onClick={onClose}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#525B69] hover:text-[#0E1A2B] transition cursor-pointer"
        >
          <BackIcon strokeWidth={1.25} className="w-3.5 h-3.5" />
          <span className="lux-micro">{t.close}</span>
        </button>
      )}

      {/* Editorial Memorandum Header */}
      <div className={`lux-card p-7 sm:p-9 ${style.accentBorder}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`px-3 py-1 text-[11px] font-medium tracking-wide rounded-[2px] ${style.pill}`}>
              {t.riskLevels[report.risk.level]} &nbsp;·&nbsp; {report.risk.score}/100
            </span>
            {report.isSimulatedData && (
              <span className="px-2.5 py-1 text-[11px] font-medium rounded-[2px] lux-pill-gold">
                {t.demoLabel}
              </span>
            )}
            <span className="text-[11px] text-[#525B69]">
              {report.executionMeta.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
            </span>
          </div>
          <span dir="ltr" className="text-[11px] font-mono text-[#525B69]">
            REF {report.ticketId}
          </span>
        </div>

        <hr className="lux-rule my-5" />

        <div className="space-y-1.5">
          <p className="lux-micro text-[#967738]">{t.reportTitle}</p>
          <h2 className="font-wordmark text-3xl sm:text-4xl font-semibold text-[#0E1A2B] leading-tight">
            {report.parsed.title}
          </h2>
          <p className="text-sm text-[#525B69] flex flex-wrap items-center gap-2 pt-0.5">
            <span className="font-medium text-[#0E1A2B]">{report.parsed.company}</span>
            <span className="text-[#C5A562]">/</span>
            <span>{report.parsed.location}</span>
            {report.parsed.salary && report.parsed.salary !== 'Not specified' && (
              <>
                <span className="text-[#C5A562]">/</span>
                <span>{report.parsed.salary}</span>
              </>
            )}
          </p>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-[#0E1A2B]/85 max-w-3xl border-s border-[#C5A562] ps-4">
          {lang === 'ar' ? report.summaryAr : report.summaryEn}
        </p>
      </div>

      {/* Prompt Injection Quarantine Notice */}
      {report.promptInjection?.detected && (
        <div className="lux-hero p-6">
          <div className="flex items-start gap-3.5">
            <Lock strokeWidth={1.25} className="w-5 h-5 text-[#C5A562] shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="lux-micro text-[#C5A562]">{t.injectionAlert}</p>
              <p className="text-sm text-[#FAF7F2]/90 leading-relaxed">{t.injectionBody}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {report.promptInjection.signals.map((sig, i) => (
                  <code
                    key={i}
                    className="text-xs px-2.5 py-1 bg-[#FAF7F2]/8 text-[#C5A562] border border-[#C5A562]/30 rounded-[2px]"
                  >
                    “{sig.evidence}”
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two-Column Editorial Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
        {/* Passive Domain & Technical Checks */}
        <section className="lux-card p-7">
          <p className="lux-micro text-[#967738] mb-1">{t.passiveChecks}</p>
          <p className="text-xs text-[#525B69] leading-relaxed mb-5">{t.passiveDisclaimer}</p>
          <div className="divide-y divide-[#0E1A2B]/8">
            {report.securityChecks.map((chk) => (
              <div key={chk.id} className="py-3.5 flex items-start gap-3">
                {checkGlyph(chk.status)}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0E1A2B]">{chk.name}</p>
                  <p className="text-xs text-[#525B69] mt-0.5 break-words leading-relaxed">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Risk Signals & Qualification Alignment */}
        <div className="space-y-7">
          <section className="lux-card p-7">
            <p className="lux-micro text-[#967738] mb-4">{t.scamSignals}</p>
            {report.scamSignals.length === 0 ? (
              <p className="text-xs text-[#1F4E3D] bg-[#EEF4F0] border border-[#1F4E3D]/20 p-4 rounded-[2px]">
                {t.noScamSignals}
              </p>
            ) : (
              <div className="divide-y divide-[#0E1A2B]/8">
                {report.scamSignals.map((sig) => (
                  <div key={sig.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#6D1F2E]">{sig.label}</span>
                      <span dir="ltr" className="text-[11px] font-mono text-[#6D1F2E]">+{sig.weight}</span>
                    </div>
                    <p className="text-xs text-[#525B69] mt-1">Evidence: “{sig.evidence}”</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lux-card p-7">
            <div className="flex items-center justify-between gap-2 mb-4">
              <p className="lux-micro text-[#967738]">{t.cvMatchTitle}</p>
              {report.cvMatch.hasCv && (
                <span className="font-wordmark text-2xl font-semibold text-[#0E1A2B]">
                  {report.cvMatch.matchScore}%
                </span>
              )}
            </div>
            {!report.cvMatch.hasCv ? (
              <p className="text-xs text-[#525B69]">{t.noCvNote}</p>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#525B69]">{report.cvMatch.note}</p>
                {report.cvMatch.matchedSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-[#1F4E3D] mb-2">{t.matchedSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.matchedSkills.map((s) => (
                        <span key={s} className="text-xs px-2.5 py-0.5 rounded-[2px] lux-pill-low">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {report.cvMatch.missingSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-[#7C5B18] mb-2">{t.missingSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.missingSkills.map((s) => (
                        <span key={s} className="text-xs px-2.5 py-0.5 rounded-[2px] lux-pill-medium">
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

      {/* Executive Human Authorization Sheet */}
      <section className="lux-card p-7 sm:p-9 border border-[#C5A562]/45">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="lux-micro text-[#967738] flex items-center gap-2">
              <Lock strokeWidth={1.25} className="w-3.5 h-3.5" />
              {t.reviewCardTitle}
            </p>
            <p className="text-sm text-[#525B69]">{t.reviewCardSub}</p>
          </div>
          <span className="text-[11px] text-[#525B69] bg-[#F3EEE5] px-3 py-1 rounded-[2px]">
            {t.simulatedNote}
          </span>
        </div>

        <hr className="lux-rule my-6" />

        <div>
          <label className="block lux-micro text-[#525B69] mb-2">{t.coverLetterLabel}</label>
          <textarea
            rows={5}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
            placeholder={
              isHighRisk
                ? 'Draft withheld due to high-risk findings. Quarantine this listing or verify independently.'
                : ''
            }
            className="lux-input w-full px-4 py-3 text-sm leading-relaxed"
          />
        </div>

        {isHighRisk && (
          <label className="flex items-start gap-2.5 mt-4 text-xs text-[#6D1F2E] cursor-pointer">
            <input
              type="checkbox"
              checked={ackHighRisk}
              onChange={(e) => setAckHighRisk(e.target.checked)}
              className="mt-0.5 accent-[#6D1F2E]"
            />
            <span>{t.highRiskCheck}</span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button
            disabled={busy || (isHighRisk && !ackHighRisk)}
            onClick={() => sendConfirmation('submit')}
            className="lux-btn-navy inline-flex items-center gap-2 px-6 py-3 text-xs font-medium cursor-pointer"
          >
            <span>{t.confirmSubmit}</span>
            <ArrowUpRight strokeWidth={1.25} className="w-3.5 h-3.5 text-[#C5A562]" />
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('save')}
            className="lux-btn-outline inline-flex items-center gap-2 px-5 py-3 text-xs font-medium cursor-pointer"
          >
            <Bookmark strokeWidth={1.25} className="w-3.5 h-3.5" />
            <span>{t.saveOnly}</span>
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('flag_scam')}
            className="lux-btn-burgundy inline-flex items-center gap-2 px-5 py-3 text-xs font-medium cursor-pointer"
          >
            <Flag strokeWidth={1.25} className="w-3.5 h-3.5" />
            <span>{t.flagScam}</span>
          </button>
          {lastIdemKey && (
            <button
              disabled={busy}
              onClick={() => sendConfirmation('submit', lastIdemKey)}
              className="lux-btn-gold inline-flex items-center gap-2 px-4 py-3 text-xs font-medium cursor-pointer"
            >
              <Copy strokeWidth={1.25} className="w-3.5 h-3.5" />
              <span>{t.testDuplicate}</span>
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`mt-5 px-4 py-3 text-xs rounded-[2px] ${
              feedback.type === 'success'
                ? 'lux-pill-low'
                : feedback.type === 'info'
                  ? 'lux-pill-gold'
                  : 'lux-pill-high'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </section>
    </div>
  );
}
