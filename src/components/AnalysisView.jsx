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
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { DialGauge, RiskBreakdownBar } from './IntelVisuals.jsx';
import { apiFetch } from '../lib/session.js';

const RISK_STYLES = {
  LOW: {
    pill: 'sk-pill-low',
    pearl: 'sk-pearl sk-pearl-matcha',
    plate: 'bg-[#2A291C] border-t-2 border-t-[#D1D65D] border-b border-b-[#F2EEE5]/12',
    gaugeTone: 'matcha',
  },
  MEDIUM: {
    pill: 'sk-pill-medium',
    pearl: 'sk-pearl sk-pearl-gold',
    plate: 'bg-[#2E1E28] border-t-2 border-t-[#C7AD74] border-b border-b-[#F2EEE5]/12',
    gaugeTone: 'gold',
  },
  HIGH: {
    pill: 'sk-pill-high',
    pearl: 'sk-pearl sk-pearl-wine',
    plate: 'bg-[#3D1425] border-t-2 border-t-[#DF7B9A] border-b border-b-[#F2EEE5]/12',
    gaugeTone: 'wine',
  },
  INSUFFICIENT_EVIDENCE: {
    pill: 'sk-pill-unknown',
    pearl: 'sk-pearl sk-pearl-plum',
    plate: 'bg-[#24101F] border-t-2 border-t-[#C7AD74] border-b border-b-[#F2EEE5]/12',
    gaugeTone: 'plum',
  },
};

function checkGlyph(status) {
  if (status === 'pass') return <Check strokeWidth={1.6} className="w-3.5 h-3.5 text-[#D1D65D] shrink-0 mt-0.5" />;
  if (status === 'fail') return <X strokeWidth={1.6} className="w-3.5 h-3.5 text-[#F5A8C0] shrink-0 mt-0.5" />;
  if (status === 'warn') return <AlertCircle strokeWidth={1.35} className="w-3.5 h-3.5 text-[#D6BF8E] shrink-0 mt-0.5" />;
  return <Minus strokeWidth={1.35} className="w-3.5 h-3.5 text-[#F2EEE5]/56 shrink-0 mt-0.5" />;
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
      const res = await apiFetch('/api/agent/confirm', {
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
    <div className="space-y-7 animate-editorial-in">
      {onClose && (
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="sk-lux-btn-cream inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium cursor-pointer"
          >
            <BackIcon strokeWidth={1.35} className="w-3.5 h-3.5 text-[#E8D5E2]" />
            <span>{t.close}</span>
          </button>
          <span dir="ltr" className="text-[11px] font-mono text-[#D6BF8E] tracking-wider">
            MEMORANDUM · {report.ticketId}
          </span>
        </div>
      )}

      {/* Editorial Embossed Verdict Plate with Dual SVG Dials */}
      <div className={`${style.plate} p-6 sm:p-8`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-sm text-[11px] font-semibold ${style.pill}`}>
              <span className={style.pearl} />
              {t.riskLevels[report.risk.level]}
            </span>
            {report.isSimulatedData && (
              <span className={`px-2.5 py-1 text-[10.5px] font-medium rounded-sm ${'sk-pill-gold-dark'}`}>
                {t.demoLabel}
              </span>
            )}
            <span className={`text-[11px] ${isDarkPlate ? 'text-[#E8D5A8]/85' : 'text-[#F2EEE5]/78'}`}>
              {report.executionMeta.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
              {' · '}
              <span dir="ltr" className="font-mono">{report.executionMeta.durationMs}ms</span>
            </span>
          </div>
          <span dir="ltr" className={`text-[10.5px] font-mono ${isDarkPlate ? 'text-[#F2EEE5]/65' : 'text-[#F2EEE5]/68'}`}>
            {report.executionMeta.turnsUsed}/{report.executionMeta.maxTurns} turns
          </span>
        </div>

        <hr className="sk-groove my-5" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <p className={`lux-micro ${isDarkPlate ? 'text-[#D6BF8E]' : 'text-[#D6BF8E]'}`}>
              {t.reportTitle}
            </p>
            <h2 className={`font-editorial text-2xl sm:text-4xl font-semibold leading-[1.15] ${isDarkPlate ? 'text-[#F2EEE5]' : 'text-[#F2EEE5]'}`}>
              {report.parsed.title}
            </h2>
            <p className={`text-xs flex flex-wrap items-center gap-2 pt-1 ${isDarkPlate ? 'text-[#D1D65D]/90' : 'text-[#E8D5E2]'}`}>
              <span className={`font-semibold ${isDarkPlate ? 'text-[#F2EEE5]' : 'text-[#F2EEE5]'}`}>{report.parsed.company}</span>
              <span className="opacity-50">/</span>
              <span>{report.parsed.location}</span>
              {report.parsed.salary && report.parsed.salary !== 'Not specified' && (
                <>
                  <span className="opacity-50">/</span>
                  <span>{report.parsed.salary}</span>
                </>
              )}
            </p>
          </div>

          {/* Precision Dual SVG Gauges */}
          <div className={`lg:col-span-5 grid grid-cols-1 ${report.cvMatch.hasCv ? 'sm:grid-cols-2' : ''} gap-4 pt-4 lg:pt-0 lg:border-s ${isDarkPlate ? 'border-[#C7AD74]/24 lg:ps-6' : 'border-[#F2EEE5]/12 lg:ps-6'}`}>
            <DialGauge
              value={report.risk.score}
              tone={style.gaugeTone}
              dark={isDarkPlate}
              size={84}
              label={lang === 'ar' ? 'مؤشر المخاطر' : 'Risk Index'}
              sublabel={t.riskLevels[report.risk.level]}
            />
            {report.cvMatch.hasCv && (
              <DialGauge
                value={report.cvMatch.matchScore}
                tone="matcha"
                dark={isDarkPlate}
                size={84}
                label={lang === 'ar' ? 'مواءمة السيرة' : 'CV Alignment'}
                sublabel={`${report.cvMatch.matchedSkills.length} ${lang === 'ar' ? 'مهارات مطابقة' : 'matched'}`}
              />
            )}
          </div>
        </div>

        <div className={`mt-6 rounded-md p-4 text-sm leading-relaxed ${isDarkPlate ? 'bg-[#1A0B17]/70 border border-[#C7AD74]/26 text-[#F2EEE5]' : 'sk-lux-inset text-[#F2EEE5]'}`}>
          {lang === 'ar' ? report.summaryAr : report.summaryEn}
        </div>
      </div>

      {/* Prompt Injection Quarantine Plate */}
      {report.promptInjection?.detected && (
        <div className="sk-lux-hero p-6 border-s-4 border-s-[#C2A56B]">
          <div className="flex items-start gap-3.5">
            <Lock strokeWidth={1.35} className="w-5 h-5 text-[#D6BF8E] shrink-0 mt-0.5" />
            <div className="space-y-2">
              <p className="lux-micro text-[#E8D5A8]">{t.injectionAlert}</p>
              <p className="text-xs sm:text-sm text-[#F2EEE5]/90 leading-relaxed">{t.injectionBody}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {report.promptInjection.signals.map((sig, i) => (
                  <code
                    key={i}
                    className="text-xs px-2.5 py-1 rounded-sm bg-[#1A0B17] text-[#D1D65D] border border-[#C7AD74]/42"
                  >
                    “{sig.evidence}”
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Asymmetric 7 / 5 Intelligence Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 sk-lux-card p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="lux-micro text-[#E8D5E2] flex items-center gap-2">
                <ShieldCheck strokeWidth={1.35} className="w-3.5 h-3.5 text-[#D6BF8E]" />
                {t.passiveChecks}
              </p>
              <p className="text-xs text-[#F2EEE5]/74 mt-1.5 leading-relaxed">{t.passiveDisclaimer}</p>
            </div>
            <span dir="ltr" className="text-[11px] font-mono text-[#D6BF8E] shrink-0">
              {report.securityChecks.length} checks
            </span>
          </div>
          <hr className="sk-groove" />
          <div className="divide-y divide-[#2E1A2B]/8">
            {report.securityChecks.map((chk, idx) => (
              <div key={chk.id} className="py-3.5 first:pt-1 last:pb-1 flex items-start gap-3">
                <span dir="ltr" className="font-mono text-[10px] text-[#D6BF8E] mt-0.5 shrink-0 w-5">
                  0{idx + 1}
                </span>
                {checkGlyph(chk.status)}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#F2EEE5]">{chk.name}</p>
                  <p className="text-xs text-[#E8D5E2] mt-0.5 break-words leading-relaxed">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-6">
          <section className="sk-lux-card p-6 space-y-4">
            <p className="lux-micro text-[#E8D5E2]">{t.scamSignals}</p>
            {report.scamSignals.length === 0 ? (
              <div className="sk-lux-matcha-tray p-4 text-xs font-medium flex items-center gap-2.5">
                <span className="sk-pearl sk-pearl-matcha" />
                <span>{t.noScamSignals}</span>
              </div>
            ) : (
              <div className="space-y-3">
                <RiskBreakdownBar signals={report.scamSignals} totalScore={report.risk.score} lang={lang} />
                <div className="space-y-2.5 pt-1">
                  {report.scamSignals.map((sig) => (
                    <div key={sig.id} className="rounded-md p-3.5 bg-[#6D1D38]/34 border border-[#DF7B9A]/28 border-s-2 border-s-[#DF7B9A]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F5A8C0]">{sig.label}</span>
                        <span dir="ltr" className="text-[11px] font-mono font-semibold text-[#F5A8C0]">+{sig.weight}</span>
                      </div>
                      <p className="text-xs text-[#E8D5E2] mt-1">“{sig.evidence}”</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="sk-lux-card p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="lux-micro text-[#E8D5E2]">{t.cvMatchTitle}</p>
              {report.cvMatch.hasCv && (
                <span dir="ltr" className="font-wordmark text-2xl font-semibold text-[#F2EEE5] tabular-nums">
                  {report.cvMatch.matchScore}%
                </span>
              )}
            </div>
            {!report.cvMatch.hasCv ? (
              <p className="sk-lux-inset p-3.5 text-xs text-[#E8D5E2]">{t.noCvNote}</p>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs text-[#E8D5E2] leading-relaxed">{report.cvMatch.note}</p>
                {report.cvMatch.matchedSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-[#F2EEE5] mb-2">{t.matchedSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.matchedSkills.map((s) => (
                        <span key={s} className="text-[11px] font-medium px-2.5 py-0.5 rounded-sm sk-pill-low">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {report.cvMatch.missingSkills.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-[#E8D5E2] mb-2">{t.missingSkills}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {report.cvMatch.missingSkills.map((s) => (
                        <span key={s} className="text-[11px] font-medium px-2.5 py-0.5 rounded-sm sk-pill-medium">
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

      {/* Double-Beveled Stamped Human Authorization Dossier Sheet */}
      <section className="sk-lux-stamp p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="lux-micro text-[#E8D5E2] flex items-center gap-2">
              <Lock strokeWidth={1.35} className="w-3.5 h-3.5 text-[#D6BF8E]" />
              {t.reviewCardTitle}
            </p>
            <p className="text-xs sm:text-sm text-[#F2EEE5]/78">{t.reviewCardSub}</p>
          </div>
          <span className="text-[11px] text-[#F2EEE5] sk-lux-inset px-3 py-1.5">
            {t.simulatedNote}
          </span>
        </div>

        <hr className="sk-groove" />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label className="block lux-micro text-[#E8D5E2]">{t.coverLetterLabel}</label>
            {coverLetter && coverLetter.trim() && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(coverLetter);
                    setFeedback({
                      type: 'info',
                      text: lang === 'ar'
                        ? 'تم نسخ مسودة الرسالة — افتح رابط الوظيفة الرسمي والصقها للتقديم بنفسك بأمان.'
                        : 'Cover letter copied — open the official listing link to apply safely yourself.',
                    });
                  } catch {
                    setFeedback({
                      type: 'error',
                      text: lang === 'ar' ? 'تعذّر النسخ تلقائياً؛ حدّد النص وانسخه يدوياً.' : 'Copy failed; select and copy the text manually.',
                    });
                  }
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#D1D65D] hover:underline cursor-pointer"
              >
                <Copy strokeWidth={1.5} className="w-3 h-3" />
                <span>{lang === 'ar' ? 'نسخ الرسالة' : 'Copy Letter'}</span>
              </button>
            )}
          </div>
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
          <label className="flex items-start gap-2.5 text-xs font-medium text-[#F5A8C0] cursor-pointer">
            <input
              type="checkbox"
              checked={ackHighRisk}
              onChange={(e) => setAckHighRisk(e.target.checked)}
              className="mt-0.5 accent-[#DF7B9A]"
            />
            <span>{t.highRiskCheck}</span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {report.parsed?.url && /^https?:\/\//i.test(report.parsed.url) && !isHighRisk && (
            <a
              href={report.parsed.url}
              target="_blank"
              rel="noopener noreferrer"
              className="sk-lux-btn-matcha inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold"
            >
              <ExternalLink strokeWidth={1.5} className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'فتح رابط الوظيفة الرسمي' : 'Open Official Job Link'}</span>
            </a>
          )}
          <button
            disabled={busy || (isHighRisk && !ackHighRisk)}
            onClick={() => sendConfirmation('submit')}
            className={`${report.parsed?.url && /^https?:\/\//i.test(report.parsed.url) && !isHighRisk ? 'sk-lux-btn-cream' : 'sk-lux-btn-matcha'} inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer`}
          >
            <span>{t.confirmSubmit}</span>
            <ArrowUpRight strokeWidth={1.35} className="w-3.5 h-3.5 rtl:-scale-x-100" />
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('save')}
            className="sk-lux-btn-cream inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <Bookmark strokeWidth={1.35} className="w-3.5 h-3.5 text-[#E8D5E2]" />
            <span>{t.saveOnly}</span>
          </button>
          <button
            disabled={busy}
            onClick={() => sendConfirmation('flag_scam')}
            className="sk-lux-btn-wine inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            <Flag strokeWidth={1.35} className="w-3.5 h-3.5" />
            <span>{t.flagScam}</span>
          </button>
          {lastIdemKey && (
            <button
              disabled={busy}
              onClick={() => sendConfirmation('submit', lastIdemKey)}
              className="sk-lux-btn-plum inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium cursor-pointer"
            >
              <Copy strokeWidth={1.35} className="w-3.5 h-3.5" />
              <span>{t.testDuplicate}</span>
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`rounded-md px-4 py-3 text-xs font-medium ${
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
