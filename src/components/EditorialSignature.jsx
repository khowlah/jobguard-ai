import React from 'react';
import { Pause, Play, Radio, Layers, Clock } from 'lucide-react';
import { AnimatedCounter } from './LivingInterface.jsx';

/**
 * Distinctive abstract geometric AI scanning reticle for the Hero focal point.
 * Zero neon, zero cheesy robot/brain art — pure editorial precision instrumentation.
 */
export function HeroSignalReticle({ mode = 'idle', totalRuns = 0, lang = 'en' }) {
  const isScanning = mode === 'scanning';
  const isPaused = mode === 'paused';

  const tickAngles = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  return (
    <div className="relative flex items-center justify-center w-full max-w-[340px] mx-auto aspect-square select-none">
      <svg
        viewBox="0 0 320 320"
        className="w-full h-full overflow-visible"
        role="img"
        aria-label={lang === 'ar' ? 'مؤشر مسح الذكاء الاصطناعي' : 'Abstract AI scanning reticle'}
      >
        <defs>
          <radialGradient id="jgReticleGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isScanning ? 'rgba(209,214,93,0.20)' : 'rgba(209,214,93,0.08)'} />
            <stop offset="62%" stopColor="rgba(84,36,67,0.16)" />
            <stop offset="100%" stopColor="rgba(53,22,47,0)" />
          </radialGradient>
          <linearGradient id="jgArcLime" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#D1D65D" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#D1D65D" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft ambient depth */}
        <circle cx="160" cy="160" r="142" fill="url(#jgReticleGlow)" />

        {/* Architectural Crosshairs */}
        <line x1="160" y1="12" x2="160" y2="308" stroke="rgba(242,238,229,0.10)" strokeWidth="0.75" />
        <line x1="12" y1="160" x2="308" y2="160" stroke="rgba(242,238,229,0.10)" strokeWidth="0.75" />
        <line x1="56" y1="56" x2="264" y2="264" stroke="rgba(242,238,229,0.05)" strokeWidth="0.6" strokeDasharray="2 6" />
        <line x1="264" y1="56" x2="56" y2="264" stroke="rgba(242,238,229,0.05)" strokeWidth="0.6" strokeDasharray="2 6" />

        {/* Outer Coordinate Ring + Degree Ticks */}
        <circle cx="160" cy="160" r="136" fill="none" stroke="rgba(242,238,229,0.14)" strokeWidth="0.8" />
        {tickAngles.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 160 + Math.cos(rad) * 130;
          const y1 = 160 + Math.sin(rad) * 130;
          const x2 = 160 + Math.cos(rad) * 141;
          const y2 = 160 + Math.sin(rad) * 141;
          const major = deg % 90 === 0;
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={major ? '#D1D65D' : 'rgba(242,238,229,0.22)'}
              strokeWidth={major ? '1.2' : '0.7'}
            />
          );
        })}

        {/* Counter-rotating Dashed Orbital Ring */}
        <circle
          cx="160"
          cy="160"
          r="106"
          fill="none"
          stroke="rgba(199,173,116,0.34)"
          strokeWidth="0.9"
          strokeDasharray="3 7"
          className={isPaused ? '' : 'orbit-med-ccw'}
        />

        {/* Active Sweep Arc */}
        <circle
          cx="160"
          cy="160"
          r="106"
          fill="none"
          stroke="url(#jgArcLime)"
          strokeWidth="1.8"
          strokeDasharray="130 536"
          strokeLinecap="square"
          className={isPaused ? '' : isScanning ? 'orbit-fast-cw' : 'orbit-slow-cw'}
        />

        {/* Inner Signal Rings */}
        <circle cx="160" cy="160" r="74" fill="none" stroke="rgba(242,238,229,0.16)" strokeWidth="0.8" />
        <circle cx="160" cy="160" r="46" fill="rgba(36,16,31,0.72)" stroke={isScanning ? '#D1D65D' : 'rgba(209,214,93,0.44)'} strokeWidth="1" />

        {/* Orbital Signal Nodes */}
        <g className={isPaused ? '' : isScanning ? 'orbit-fast-cw' : 'orbit-slow-cw'}>
          <circle cx="160" cy="54" r="3.4" fill="#D1D65D" />
          <circle cx="266" cy="160" r="2.2" fill="#C7AD74" />
        </g>
        <g className={isPaused ? '' : 'orbit-med-ccw'}>
          <circle cx="86" cy="160" r="2.4" fill="#F2EEE5" opacity="0.65" />
        </g>

        {/* Center Monolith Readout */}
        <text
          x="160"
          y="157"
          textAnchor="middle"
          fill="#F2EEE5"
          fontSize="28"
          fontFamily="Cormorant Garamond, Georgia, serif"
          fontWeight="600"
        >
          {String(totalRuns).padStart(2, '0')}
        </text>
        <text
          x="160"
          y="175"
          textAnchor="middle"
          fill="#D1D65D"
          fontSize="8.5"
          fontFamily="inherit"
          letterSpacing="0.18em"
        >
          {lang === 'ar' ? 'فحوصات' : 'SCANS'}
        </text>

        {/* Outer Micro Coordinates */}
        <text x="160" y="10" textAnchor="middle" fill="rgba(242,238,229,0.44)" fontSize="8" fontFamily="monospace">
          DNS / RDAP
        </text>
        <text x="160" y="316" textAnchor="middle" fill="rgba(242,238,229,0.44)" fontSize="8" fontFamily="monospace">
          {isPaused ? 'PAUSED' : isScanning ? 'SCANNING' : 'PASSIVE · 05'}
        </text>
      </svg>
    </div>
  );
}

function formatScanTime(iso, lang) {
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
 * Full-width borderless Dark Wine Agent Monitoring Band.
 * Displays strictly REAL data — zero fabricated stats or fake monitoring logs.
 */
export function FullWidthMonitorBand({
  lang,
  health,
  metrics,
  detectedCount = 0,
  isPaused,
  onTogglePause,
  analyzing,
  searching,
  loadingRecs,
  uploadingCv,
}) {
  const isRtl = lang === 'ar';
  const totalRuns = metrics?.totalRuns || 0;
  const blocked = metrics?.scamsBlocked || 0;
  const insufficient = metrics?.insufficientEvidenceCount || 0;
  const verifiedLow = Math.max(0, totalRuns - blocked - insufficient);
  const sources = health?.monitoredSources || [];
  const sourceCount = typeof health?.monitoredSourcesCount === 'number'
    ? health.monitoredSourcesCount
    : sources.length;

  const isActive = !isPaused && (analyzing || searching || loadingRecs || uploadingCv);
  const statusKey = isPaused || health?.liveChecksEnabled === false ? 'paused' : isActive ? 'active' : 'idle';

  const statusText = statusKey === 'active'
    ? (isRtl ? 'نشط الآن' : 'Active')
    : statusKey === 'paused'
      ? (isRtl ? 'متوقف مؤقتاً' : 'Paused')
      : (isRtl ? 'في وضع الاستعداد' : 'Idle · Ready');

  const activityLine = statusKey === 'paused'
    ? (health?.liveChecksEnabled === false
      ? (isRtl ? 'الفحص الشبكي معطّل في الخادم' : 'Live network checks disabled')
      : (isRtl ? 'تم إيقاف المراقبة مؤقتاً من المستخدم' : 'Monitoring paused by user'))
    : analyzing
      ? (isRtl ? 'جارٍ تنفيذ 5 طبقات تحقق سلمي' : 'Running 5 passive verification layers')
      : searching || loadingRecs
        ? (isRtl ? 'استعلام من مصادر الوظائف العامة' : 'Querying public career APIs')
        : uploadingCv
          ? (isRtl ? 'استخراج مهارات السيرة الذاتية' : 'Extracting CV skills in memory')
          : (isRtl ? 'مراقبة سلمية جاهزة عند الطلب' : 'Discreet passive monitoring standing by');

  const stats = [
    {
      idx: '01',
      label: isRtl ? 'تم رصدها (الجلسة)' : 'Detected (Session)',
      val: detectedCount,
      accent: 'text-[#F2EEE5]',
      sub: isRtl ? 'من المصادر الحية' : 'From live feeds',
    },
    {
      idx: '02',
      label: isRtl ? 'تم تحليلها' : 'Analyzed',
      val: totalRuns,
      accent: 'text-[#F2EEE5]',
      sub: isRtl ? 'فحص سلمي كامل' : 'Full passive runs',
    },
    {
      idx: '03',
      label: isRtl ? 'موثّقة (مخاطر منخفضة)' : 'Verified (Low Risk)',
      val: verifiedLow,
      accent: 'text-[#D1D65D]',
      sub: isRtl ? 'بعد فحص DNS/RDAP' : 'Post DNS/RDAP',
    },
    {
      idx: '04',
      label: isRtl ? 'محظورة / عالية المخاطر' : 'Blocked / High Risk',
      val: blocked,
      accent: blocked > 0 ? 'text-[#DF7B9A]' : 'text-[#F2EEE5]/70',
      sub: isRtl ? 'تم إيقاف الإرسال' : 'Submission halted',
    },
  ];

  const stages = isRtl
    ? [
        { k: '01', t: 'رصد الفرص', s: `${detectedCount} ${detectedCount === 1 ? 'فرصة' : 'فرص'}`, active: searching || loadingRecs },
        { k: '02', t: 'التحليل الأمني', s: `${totalRuns} ${totalRuns === 1 ? 'فحص' : 'فحوصات'}`, active: analyzing },
        { k: '03', t: 'التوثيق والموافقة', s: `${verifiedLow} ${isRtl ? 'موثّقة' : 'verified'}`, active: false },
      ]
    : [
        { k: '01', t: 'Detect', s: `${detectedCount} live`, active: searching || loadingRecs },
        { k: '02', t: 'Analyze', s: `${totalRuns} runs`, active: analyzing },
        { k: '03', t: 'Verify', s: `${verifiedLow} clean`, active: false },
      ];

  return (
    <section
      aria-label={isRtl ? 'لوحة مراقبة الوكيل' : 'Agent monitoring dashboard'}
      className="band-wine border-y border-[#F2EEE5]/12 relative overflow-hidden"
    >
      {isActive && <div className="sk-scan-track w-full absolute top-0 left-0 right-0" />}

      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-8">
        {/* Top Status Hairline Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#F2EEE5]/10 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 font-semibold text-[#F2EEE5]">
              {statusKey !== 'paused' ? (
                <span className={`sk-live-ring ${statusKey === 'idle' ? 'gold' : ''}`}>
                  <span className={`sk-pearl ${statusKey === 'active' ? 'sk-pearl-matcha' : 'sk-pearl-gold'}`} />
                </span>
              ) : (
                <span className="sk-pearl sk-pearl-plum" />
              )}
              <span className={statusKey === 'active' ? 'text-[#D1D65D]' : statusKey === 'paused' ? 'text-[#F2EEE5]/65' : 'text-[#C7AD74]'}>
                {statusText}
              </span>
            </span>
            <span className="text-[#F2EEE5]/25">|</span>
            <span className="inline-flex items-center gap-1.5 text-[#F2EEE5]/75">
              <Radio strokeWidth={1.3} className={`w-3.5 h-3.5 text-[#D1D65D] ${isActive ? 'animate-pulse' : ''}`} />
              <span>{activityLine}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[#F2EEE5]/70">
            <span title={sources.join(', ')} className="inline-flex items-center gap-1.5">
              <Layers strokeWidth={1.3} className="w-3.5 h-3.5 text-[#C7AD74]" />
              <span>{isRtl ? 'المصادر:' : 'Sources:'}</span>
              <strong className="text-[#F2EEE5] font-semibold"><AnimatedCounter value={sourceCount} /></strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock strokeWidth={1.3} className="w-3.5 h-3.5 text-[#C7AD74]" />
              <span>{isRtl ? 'آخر فحص:' : 'Last scan:'}</span>
              <strong dir="ltr" className="text-[#F2EEE5] font-mono text-[10.5px]">
                {formatScanTime(metrics?.lastScanAt, lang)}
              </strong>
            </span>
            <button
              type="button"
              onClick={onTogglePause}
              className="ed-btn-ghost inline-flex items-center gap-1.5 px-2.5 py-1 text-[10.5px] font-medium cursor-pointer"
            >
              {isPaused ? (
                <>
                  <Play strokeWidth={1.4} className="w-2.5 h-2.5 text-[#D1D65D]" />
                  <span>{isRtl ? 'استئناف' : 'Resume'}</span>
                </>
              ) : (
                <>
                  <Pause strokeWidth={1.4} className="w-2.5 h-2.5" />
                  <span>{isRtl ? 'إيقاف مؤقت' : 'Pause'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Oversized Editorial Statistics Strip (Zero Nested Boxes!) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-7 gap-x-6">
          {stats.map((st, idx) => (
            <div key={st.idx} className={`text-start ${idx > 0 ? 'lg:border-s lg:border-[#F2EEE5]/12 lg:ps-6' : ''}`}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="lux-micro text-[#F2EEE5]/60">{st.label}</span>
                <span dir="ltr" className="font-mono text-[10px] text-[#C7AD74]/75">{st.idx}</span>
              </div>
              <div className={`font-wordmark text-5xl sm:text-6xl font-medium leading-none tabular-nums ${st.accent}`}>
                <AnimatedCounter value={st.val} />
              </div>
              <p className="text-[11px] text-[#F2EEE5]/50 mt-2">{st.sub}</p>
            </div>
          ))}
        </div>

        {/* Expansive Full-Width 3-Stage Editorial Pipeline */}
        <div className="pt-6 border-t border-[#F2EEE5]/10">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-8 relative">
            {stages.map((stg, idx) => (
              <div key={stg.k} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2 h-2 rounded-full ${stg.active ? 'bg-[#D1D65D]' : idx === 2 && verifiedLow > 0 ? 'bg-[#D1D65D]' : 'bg-[#C7AD74]/55'}`} />
                    <span className="text-xs font-semibold text-[#F2EEE5]">{stg.t}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[#D1D65D]/85">{stg.s}</span>
                </div>
                <div className={`h-[2px] w-full ${stg.active ? 'sk-scan-track' : 'bg-[#F2EEE5]/14'}`}>
                  {!stg.active && (
                    <div
                      className="h-full bg-[#D1D65D]/70 transition-all duration-700"
                      style={{
                        width: idx === 0 ? (detectedCount > 0 ? '100%' : '18%') : idx === 1 ? (totalRuns > 0 ? '100%' : '12%') : (verifiedLow > 0 ? '100%' : '8%'),
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
