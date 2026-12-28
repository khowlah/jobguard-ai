import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Radio, Clock, Layers } from 'lucide-react';

/**
 * Smooth eased counter for REAL measured stats.
 * Respects prefers-reduced-motion automatically.
 */
export function AnimatedCounter({ value = 0, suffix = '', prefix = '', decimals = 0 }) {
  const numVal = Number(value) || 0;
  const [display, setDisplay] = useState(numVal);
  const prevRef = useRef(numVal);

  useEffect(() => {
    const start = prevRef.current;
    const end = numVal;
    if (start === end) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      prevRef.current = end;
      setDisplay(end);
      return;
    }

    const duration = 520;
    const t0 = performance.now();
    let rafId = 0;

    function tick(now) {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(start + (end - start) * eased);
      if (p < 1) rafId = requestAnimationFrame(tick);
      else prevRef.current = end;
    }
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [numVal]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : Math.round(display);
  return (
    <span dir="ltr" className="inline-block tabular-nums">
      {prefix}{formatted}{suffix}
    </span>
  );
}

function formatScanTimestamp(iso, lang) {
  if (!iso) return lang === 'ar' ? 'لا يوجد فحص بعد' : 'No scans yet';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return lang === 'ar' ? 'لا يوجد فحص بعد' : 'No scans yet';
    return d.toLocaleTimeString(lang === 'ar' ? 'ar-YE' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return lang === 'ar' ? 'لا يوجد فحص بعد' : 'No scans yet';
  }
}

/**
 * Compact, discreet Agent Activity Bar beneath the main navigation.
 * Strictly displays REAL backend state — never invents stats or fake activity.
 */
export function AgentActivityBar({
  lang,
  health,
  metrics,
  isPaused,
  onTogglePause,
  analyzing,
  searching,
  loadingRecs,
  uploadingCv,
}) {
  const isActive = !isPaused && (analyzing || searching || loadingRecs || uploadingCv);
  const sources = health?.monitoredSources || [];
  const sourceCount = typeof health?.monitoredSourcesCount === 'number'
    ? health.monitoredSourcesCount
    : sources.length;

  let statusKey = 'idle';
  if (isPaused || health?.liveChecksEnabled === false) statusKey = 'paused';
  else if (isActive) statusKey = 'active';

  const statusMeta = {
    active: {
      label: lang === 'ar' ? 'نشط' : 'Active',
      dot: 'sk-pearl sk-pearl-matcha',
      pill: 'bg-[#D1D65D]/18 text-[#E8EC92] border-[#D1D65D]/46',
      ring: 'sk-live-ring',
    },
    idle: {
      label: lang === 'ar' ? 'في وضع الاستعداد' : 'Idle · Ready',
      dot: 'sk-pearl sk-pearl-gold',
      pill: 'bg-[#C7AD74]/16 text-[#EFE0BC] border-[#C7AD74]/42',
      ring: 'sk-live-ring plum',
    },
    paused: {
      label: lang === 'ar' ? 'متوقف مؤقتاً' : 'Paused',
      dot: 'sk-pearl sk-pearl-plum',
      pill: 'bg-[#542443]/60 text-[#F2EEE5]/85 border-[#F2EEE5]/22',
      ring: '',
    },
  }[statusKey];

  let activityText = lang === 'ar' ? 'بانتظار إعلان أو سيرة ذاتية' : 'Awaiting listing or CV dossier';
  if (statusKey === 'paused') {
    activityText = health?.liveChecksEnabled === false
      ? (lang === 'ar' ? 'الفحص الشبكي معطّل في الخادم' : 'Live network checks disabled on server')
      : (lang === 'ar' ? 'تم إيقاف المراقبة مؤقتاً من المستخدم' : 'Monitoring paused by user');
  } else if (analyzing) {
    activityText = lang === 'ar' ? 'تحقيق نشط: DNS / RDAP / كشف حقن الأوامر' : 'Active investigation: DNS / RDAP / injection scan';
  } else if (searching || loadingRecs) {
    activityText = lang === 'ar' ? 'استعلام مباشر من مصادر الوظائف العامة' : 'Querying public read-only career APIs';
  } else if (uploadingCv) {
    activityText = lang === 'ar' ? 'استخراج مهارات السيرة الذاتية في الذاكرة' : 'Extracting CV skills in memory';
  }

  return (
    <div className={`sk-activity-bar ${isActive ? 'sk-hairline-active' : ''}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[11px]">
        {/* Operational Status + Activity */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span className={`inline-flex items-center gap-2 px-2.5 py-0.5 rounded-sm border font-semibold ${statusMeta.pill}`}>
            {statusMeta.ring ? (
              <span className={statusMeta.ring}>
                <span className={statusMeta.dot} />
              </span>
            ) : (
              <span className={statusMeta.dot} />
            )}
            <span>{statusMeta.label}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#E8D5E2] truncate">
            <Radio strokeWidth={1.3} className={`w-3 h-3 text-[#D6BF8E] shrink-0 ${isActive ? 'animate-pulse' : ''}`} />
            <span className="truncate">{activityText}</span>
          </span>
        </div>

        {/* Real Telemetry Metadata + Pause/Resume */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#E8D5E2]">
          <span
            title={sources.length ? sources.join(', ') : undefined}
            className="inline-flex items-center gap-1.5"
          >
            <Layers strokeWidth={1.3} className="w-3 h-3 text-[#D6BF8E]" />
            <span>{lang === 'ar' ? 'المصادر المراقبة:' : 'Monitored Sources:'}</span>
            <strong className="text-[#F2EEE5] font-semibold">
              <AnimatedCounter value={sourceCount} />
            </strong>
          </span>

          <span className="hidden sm:inline text-[#D6BF8E]/60">|</span>

          <span className="inline-flex items-center gap-1.5">
            <Clock strokeWidth={1.3} className="w-3 h-3 text-[#D6BF8E]" />
            <span>{lang === 'ar' ? 'آخر فحص:' : 'Last Scan:'}</span>
            <strong dir="ltr" className="text-[#F2EEE5] font-mono text-[10.5px] font-semibold">
              {formatScanTimestamp(metrics?.lastScanAt, lang)}
            </strong>
          </span>

          <button
            type="button"
            onClick={onTogglePause}
            className="sk-lux-btn-cream inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium cursor-pointer"
            title={isPaused ? (lang === 'ar' ? 'استئناف' : 'Resume') : (lang === 'ar' ? 'إيقاف مؤقت' : 'Pause')}
          >
            {isPaused ? (
              <>
                <Play strokeWidth={1.4} className="w-2.5 h-2.5 text-[#D1D65D]" />
                <span>{lang === 'ar' ? 'استئناف' : 'Resume'}</span>
              </>
            ) : (
              <>
                <Pause strokeWidth={1.4} className="w-2.5 h-2.5 text-[#E8D5E2]" />
                <span>{lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Lightweight architectural SVG schematic illustrating Detection → Analysis → Verification.
 * Zero generic robot illustrations — pure fine geometric instrument lines.
 */
export function ScanningSchematic({ lang, mode = 'idle', activeStage = -1 }) {
  const stages = lang === 'ar'
    ? ['رصد', 'تحليل', 'توثيق']
    : ['Detect', 'Analyze', 'Verify'];

  const isScanning = mode === 'scanning';

  const isRtl = lang === 'ar';
  const stageCoords = isRtl ? [244, 140, 36] : [36, 140, 244];
  const mainPath = isRtl ? "path('M 244 22 L 36 22')" : "path('M 36 22 L 244 22')";
  const arcPath = isRtl ? "path('M 244 22 L 140 8 L 36 22')" : "path('M 36 22 L 140 8 L 244 22')";

  return (
    <div className="space-y-2 pt-1">
      <svg
        viewBox="0 0 280 54"
        className="w-full h-[54px] overflow-visible"
        role="img"
        aria-label={isRtl ? 'مخطط مراحل التحقق' : 'Verification pipeline schematic'}
      >
        <defs>
          <linearGradient id="jgLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(194,165,107,0.28)" />
            <stop offset="50%" stopColor="rgba(221,229,160,0.72)" />
            <stop offset="100%" stopColor="rgba(194,165,107,0.28)" />
          </linearGradient>
        </defs>

        {/* Fine geometric crosshairs */}
        <line x1="24" y1="22" x2="256" y2="22" stroke="url(#jgLineGrad)" strokeWidth="1" />
        <line x1="36" y1="22" x2="140" y2="8" stroke="rgba(194,165,107,0.16)" strokeWidth="0.6" strokeDasharray="2 3" />
        <line x1="140" y1="8" x2="244" y2="22" stroke="rgba(194,165,107,0.16)" strokeWidth="0.6" strokeDasharray="2 3" />
        <line x1="36" y1="22" x2="140" y2="36" stroke="rgba(194,165,107,0.14)" strokeWidth="0.6" strokeDasharray="2 3" />
        <line x1="140" y1="36" x2="244" y2="22" stroke="rgba(194,165,107,0.14)" strokeWidth="0.6" strokeDasharray="2 3" />

        {/* Subtle moving signal pulse dots */}
        <circle
          r={isScanning ? '2.8' : '1.9'}
          fill={isScanning ? '#DDE5A0' : '#C2A56B'}
          className="sk-dot-travel"
          style={{
            offsetPath: mainPath,
            animationDuration: isScanning ? '1.35s' : '3.8s',
          }}
        />
        {isScanning && (
          <circle
            r="2"
            fill="#C2A56B"
            className="sk-dot-travel"
            style={{
              offsetPath: arcPath,
              animationDuration: '1.9s',
              animationDelay: '0.4s',
            }}
          />
        )}

        {/* Stage Nodes */}
        {stageCoords.map((cx, i) => {
          const isActiveNode = activeStage === i || (isScanning && activeStage === -1);
          const isDoneNode = activeStage > i;
          return (
            <g key={cx}>
              <circle
                cx={cx}
                cy="22"
                r={isActiveNode ? '9' : '7'}
                fill="none"
                stroke={isDoneNode ? '#B9C44A' : isActiveNode ? '#DDE5A0' : 'rgba(194,165,107,0.38)'}
                strokeWidth="0.8"
                className={isActiveNode ? 'sk-node-breathe' : ''}
              />
              <circle
                cx={cx}
                cy="22"
                r="3.2"
                fill={isDoneNode ? '#B9C44A' : isActiveNode ? '#DDE5A0' : '#C2A56B'}
              />
              <text
                x={cx}
                y="47"
                textAnchor="middle"
                fill={isActiveNode || isDoneNode ? '#DDE5A0' : 'rgba(243,239,230,0.68)'}
                fontSize="9.5"
                fontFamily="inherit"
                letterSpacing="0.04em"
              >
                {stages[i]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * Refined satin loading skeletons for Job Intelligence Feed & Search.
 */
export function FeedSkeleton({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="sk-lux-tile p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="sk-skeleton h-4 w-24" />
            <div className="sk-skeleton h-5 w-10" />
          </div>
          <div className="sk-skeleton h-5 w-4/5" />
          <div className="sk-skeleton h-3 w-2/3" />
          <div className="sk-skeleton h-10 w-full mt-2" />
          <div className="flex gap-2 pt-1">
            <div className="sk-skeleton h-4 w-14" />
            <div className="sk-skeleton h-4 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
