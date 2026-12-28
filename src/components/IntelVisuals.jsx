import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

/**
 * Compact Editorial Posture Ring for the Hero Intelligence Console.
 * Uses strictly real metrics from /api/metrics (zero fabricated counts).
 */
export function HeroPostureRing({ metrics, lang }) {
  const total = metrics?.totalRuns || 0;
  const blocked = metrics?.scamsBlocked || 0;
  const injections = metrics?.injectionsCaught || 0;
  const insufficient = metrics?.insufficientEvidenceCount || 0;
  const safe = Math.max(0, total - blocked - insufficient);

  const r = 40;
  const c = 2 * Math.PI * r;

  const segments = total > 0
    ? [
        { val: safe, color: '#B9C44A', label: lang === 'ar' ? 'موثّقة' : 'Safe' },
        { val: insufficient, color: '#C2A56B', label: lang === 'ar' ? 'ناقصة' : 'Insufficient' },
        { val: blocked, color: '#B95B7A', label: lang === 'ar' ? 'محظورة' : 'Blocked' },
      ].filter((s) => s.val > 0)
    : [];

  let acc = 0;

  return (
    <div className="relative flex items-center justify-center w-[108px] h-[108px] shrink-0">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        {/* Delicate outer champagne compass ring */}
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="rgba(194,165,107,0.22)"
          strokeWidth="0.75"
          strokeDasharray="2 5"
          className="sk-orbit-slow"
        />
        {/* Recessed track */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="rgba(243,239,230,0.12)"
          strokeWidth="6"
        />
        {total === 0 ? (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="url(#idleGoldGrad)"
            strokeWidth="2.5"
            strokeDasharray={`${c * 0.24} ${c * 0.76}`}
            strokeLinecap="round"
            className="sk-orbit-slow"
          />
        ) : (
          segments.map((seg, i) => {
            const dash = (seg.val / total) * c;
            const offset = -acc;
            acc += dash;
            return (
              <circle
                key={i}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth="6"
                strokeDasharray={`${Math.max(dash - 2, 1)} ${c}`}
                strokeDashoffset={offset}
                style={{ transition: 'stroke-dasharray 0.6s ease, stroke-dashoffset 0.6s ease' }}
              >
                <title>{`${seg.label}: ${seg.val}`}</title>
              </circle>
            );
          })
        )}
        <defs>
          <linearGradient id="idleGoldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#DDE5A0" />
            <stop offset="100%" stopColor="#C2A56B" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span dir="ltr" className="font-wordmark text-2xl font-semibold text-[#F3EFE6] leading-none tabular-nums">
          {total}
        </span>
        <span className="text-[9.5px] uppercase tracking-[0.12em] text-[#DDE5A0]/80 mt-1">
          {lang === 'ar' ? (total === 1 ? 'فحص' : 'فحوصات') : (total === 1 ? 'Run' : 'Runs')}
        </span>
        {injections > 0 && (
          <span className="text-[9px] text-[#E8D5A8] mt-0.5 leading-none">
            {injections} {lang === 'ar' ? 'حقن' : 'inj.'}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Circular Editorial Gauge for Risk Score & CV Alignment.
 */
export function DialGauge({
  value = 0,
  label,
  sublabel,
  tone = 'matcha',
  dark = false,
  size = 92,
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 36;
  const c = 2 * Math.PI * r;
  const dash = (clamped / 100) * c;

  const strokes = {
    matcha: dark ? '#DDE5A0' : '#8B962A',
    gold: '#C2A56B',
    wine: dark ? '#E28AA7' : '#6E1F3A',
    plum: dark ? '#D4A8C7' : '#5B2A4E',
  };

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 92 92" className="w-full h-full -rotate-90">
          <circle
            cx="46"
            cy="46"
            r={r}
            fill="none"
            stroke={dark ? 'rgba(243,239,230,0.14)' : 'rgba(46,26,43,0.10)'}
            strokeWidth="5.5"
          />
          <circle
            cx="46"
            cy="46"
            r={r}
            fill="none"
            stroke={strokes[tone] || strokes.matcha}
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            style={{ transition: 'stroke-dasharray 0.7s cubic-bezier(0.22,1,0.36,1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            dir="ltr"
            className={`font-wordmark text-2xl font-semibold leading-none tabular-nums ${
              dark ? 'text-[#F3EFE6]' : 'text-[#2E1A2B]'
            }`}
          >
            {clamped}
          </span>
          <span className={`text-[9px] uppercase tracking-[0.12em] mt-0.5 ${dark ? 'text-[#DDE5A0]/75' : 'text-[#5B2A4E]/75'}`}>
            /100
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className={`lux-micro ${dark ? 'text-[#DDE5A0]' : 'text-[#5B2A4E]'}`}>{label}</p>
        {sublabel && (
          <p className={`text-xs mt-1 leading-snug ${dark ? 'text-[#F3EFE6]/78' : 'text-[#5B2A4E]/80'}`}>
            {sublabel}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Proportional Risk Signal Breakdown Bar.
 */
export function RiskBreakdownBar({ signals, totalScore, lang }) {
  if (!signals || signals.length === 0) return null;
  const totalWeight = signals.reduce((s, x) => s + (Number(x.weight) || 10), 0) || 1;
  const palette = ['#6E1F3A', '#8D3050', '#5B2A4E', '#9A7F4A', '#B59454'];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[11px] text-[#5B2A4E]">
        <span>{lang === 'ar' ? 'توزيع أوزان المؤشرات' : 'Weighted Signal Contribution'}</span>
        <span dir="ltr" className="font-mono font-semibold text-[#6E1F3A]">{totalScore}/100</span>
      </div>
      <div className="h-2.5 w-full rounded-sm overflow-hidden flex bg-[#E3DBCA] border border-[#2E1A2B]/10 shadow-inner">
        {signals.map((sig, i) => {
          const pct = Math.max(((Number(sig.weight) || 10) / totalWeight) * 100, 8);
          return (
            <div
              key={sig.id || i}
              title={`${sig.label} (+${sig.weight})`}
              style={{
                width: `${pct}%`,
                backgroundColor: palette[i % palette.length],
              }}
              className="h-full border-e border-[#F3EFE6]/60 last:border-0 transition-all duration-500"
            />
          );
        })}
      </div>
    </div>
  );
}

/**
 * Audit Trail SVG Distribution & Latency Bar Chart (honest live trace data).
 */
export function TelemetryOverviewChart({ metrics, traces, lang }) {
  const total = metrics?.totalRuns || 0;
  const blocked = metrics?.scamsBlocked || 0;
  const insufficient = metrics?.insufficientEvidenceCount || 0;
  const safe = Math.max(0, total - blocked - insufficient);

  const dist = [
    { label: lang === 'ar' ? 'مخاطر منخفضة' : 'Low Risk', value: safe, color: '#8B962A', chip: 'sk-pill-low' },
    { label: lang === 'ar' ? 'أدلة غير كافية' : 'Insufficient', value: insufficient, color: '#C2A56B', chip: 'sk-pill-medium' },
    { label: lang === 'ar' ? 'عالية / محظورة' : 'Blocked / High', value: blocked, color: '#6E1F3A', chip: 'sk-pill-high' },
  ];

  const recentTraces = (traces || []).slice(0, 12).reverse();
  const maxMs = Math.max(100, ...recentTraces.map((t) => t.executionMeta?.durationMs || 0));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Stacked risk distribution */}
      <div className="lg:col-span-6 sk-lux-tile p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="lux-micro text-[#5B2A4E]">
            {lang === 'ar' ? 'توزيع نتائج الفحص' : 'Verification Outcome Mix'}
          </p>
          <span className="text-[11px] font-mono text-[#5B2A4E]/80">
            {lang === 'ar' ? `${total} إجمالي` : `${total} total`}
          </span>
        </div>

        <div className="h-3.5 w-full rounded-sm overflow-hidden flex bg-[#E3DBCA] border border-[#2E1A2B]/10 shadow-inner">
          {total === 0 ? (
            <div className="h-full w-full bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,rgba(46,26,43,0.05)_6px,rgba(46,26,43,0.05)_12px)]" />
          ) : (
            dist.map((d) =>
              d.value > 0 ? (
                <div
                  key={d.label}
                  style={{ width: `${(d.value / total) * 100}%`, backgroundColor: d.color }}
                  title={`${d.label}: ${d.value}`}
                  className="h-full border-e border-[#FCF9F4]/60 last:border-0 transition-all duration-500"
                />
              ) : null
            )
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          {dist.map((d) => (
            <div key={d.label} className="sk-lux-inset p-2.5">
              <div className="flex items-center gap-1.5 text-[10.5px] text-[#5B2A4E]">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                <span className="truncate">{d.label}</span>
              </div>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span dir="ltr" className="font-wordmark text-xl font-semibold text-[#2E1A2B] tabular-nums">
                  {d.value}
                </span>
                <span dir="ltr" className="text-[11px] font-sans text-[#5B2A4E]/65">
                  {total > 0 ? `${Math.round((d.value / total) * 100)}%` : '—'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Latency bar chart */}
      <div className="lg:col-span-6 sk-lux-tile p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="lux-micro text-[#5B2A4E]">
            {lang === 'ar' ? 'زمن استجابة الوكيل (مللي ثانية)' : 'Recent Agent Latency (ms)'}
          </p>
          <span className="text-[11px] font-mono text-[#5B2A4E]/80">
            {lang === 'ar' ? `متوسط ${metrics?.avgDurationMs || 0} ms` : `avg ${metrics?.avgDurationMs || 0}ms`}
          </span>
        </div>

        {recentTraces.length === 0 ? (
          <div className="sk-lux-inset h-[108px] flex items-center justify-center text-xs text-[#5B2A4E]/75">
            {lang === 'ar' ? 'شغّلي أي فحص لعرض رسم الأداء الحي.' : 'Run an inspection to plot live latency bars.'}
          </div>
        ) : (
          <div className="sk-lux-inset p-3.5 h-[108px] flex items-end gap-2">
            {recentTraces.map((tr, i) => {
              const ms = tr.executionMeta?.durationMs || 0;
              const hPct = Math.max(12, Math.round((ms / maxMs) * 100));
              const fill = tr.riskLevel === 'HIGH' ? '#6E1F3A' : tr.riskLevel === 'LOW' ? '#8B962A' : '#C2A56B';
              return (
                <div key={tr.runId || i} className="flex-1 flex flex-col items-center justify-end h-full gap-1 group">
                  <div
                    title={`${tr.company}: ${ms}ms (${tr.riskLevel})`}
                    style={{ height: `${hPct}%`, backgroundColor: fill }}
                    className="w-full max-w-[26px] rounded-t-sm opacity-90 group-hover:opacity-100 transition-all duration-300"
                  />
                  <span dir="ltr" className="text-[9px] font-mono text-[#5B2A4E]/75 tabular-nums">
                    {ms}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Live 5-Step Scanning Stepper displayed while JobGuard AI verifies a listing.
 */
export function ScanningStepper({ lang }) {
  const steps = lang === 'ar'
    ? [
        'قراءة الإعلان وعزل البيانات غير الموثوقة',
        'فحص نطاق البريد والرابط وبروتوكول HTTPS',
        'التحقق السلمي من DNS (MX/SPF/DMARC) وRDAP',
        'رصد مؤشرات الاحتيال وحقن الأوامر الخفية',
        'مطابقة المهارات وإصدار تذكرة المراجعة البشرية',
      ]
    : [
        'Parsing listing & isolating untrusted text',
        'Inspecting email/domain alignment & HTTPS',
        'Running passive DNS (MX/SPF/DMARC) & RDAP',
        'Scanning fraud patterns & prompt injections',
        'Matching CV skills & issuing review ticket',
      ];

  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActive((s) => (s < steps.length - 1 ? s + 1 : s));
    }, 420);
    return () => clearInterval(id);
  }, [steps.length]);

  return (
    <div className="sk-lux-card p-5 space-y-3.5 animate-editorial-in border-s-4 border-s-[#C2A56B]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-[#2E1A2B]">
          <Loader2 strokeWidth={1.35} className="w-4 h-4 animate-spin text-[#5B2A4E]" />
          <span>{lang === 'ar' ? 'جارٍ تشغيل طبقات التحقق الخمس…' : 'Executing 5-layer passive verification…'}</span>
        </div>
        <span dir="ltr" className="text-[11px] font-mono text-[#9A7F4A]">
          0{active + 1}/05
        </span>
      </div>
      <div className="sk-scan-track" />
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-0.5">
        {steps.map((s, i) => {
          const done = i < active;
          const current = i === active;
          return (
            <div
              key={i}
              className={`rounded-md p-2 text-[10.5px] leading-snug border transition ${
                done
                  ? 'bg-[#EBF0D4]/75 border-[#8B962A]/35 text-[#2E1A2B]'
                  : current
                    ? 'bg-[#FCF9F4] border-[#C2A56B]/65 text-[#2E1A2B] font-medium shadow-sm'
                    : 'bg-[#ECE6D8]/60 border-[#2E1A2B]/8 text-[#5B2A4E]/60'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                {done ? (
                  <Check strokeWidth={1.6} className="w-3 h-3 text-[#5D6617] shrink-0" />
                ) : (
                  <span dir="ltr" className="font-mono text-[9.5px] text-[#9A7F4A]">0{i + 1}</span>
                )}
              </div>
              <span className="line-clamp-2">{s}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
