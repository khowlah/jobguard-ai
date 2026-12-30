import React, { useState, useEffect } from 'react';
import {
  FileUp,
  Search,
  RefreshCw,
  ArrowUpRight,
  Globe,
  Trash2,
  Check,
  Loader2,
  Lock,
  Building2,
  AlertTriangle,
  FileSearch,
  Terminal,
  ShieldCheck,
  ShieldAlert,
  HelpCircle,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { TEXT } from './i18n.js';
import { apiFetch } from './lib/session.js';
import AnalysisView from './components/AnalysisView.jsx';
import {
  TelemetryOverviewChart,
  ScanningStepper,
} from './components/IntelVisuals.jsx';
import {
  AnimatedCounter,
  FeedSkeleton,
} from './components/LivingInterface.jsx';
import {
  HeroSignalReticle,
  FullWidthMonitorBand,
} from './components/EditorialSignature.jsx';

const RISK_PILL = {
  LOW: 'sk-pill-low',
  MEDIUM: 'sk-pill-medium',
  HIGH: 'sk-pill-high',
  INSUFFICIENT_EVIDENCE: 'sk-pill-unknown',
};

const SCENARIO_META = {
  demo_legit: {
    bar: 'border-s-[#D1D65D]',
    icon: Building2,
    iconColor: 'text-[#D1D65D]',
    badgeClass: 'sk-pill-low',
    descEn: 'Checks official careers URL, MX/DMARC DNS posture, 20y+ RDAP age, and grounded CV alignment.',
    descAr: 'يتحقق من نطاق الشركة الرسمي وسجلات DNS وعمر النطاق عبر RDAP والمطابقة الشفافة للسيرة.',
  },
  demo_scam: {
    bar: 'border-s-[#DF7B9A]',
    icon: AlertTriangle,
    iconColor: 'text-[#DF7B9A]',
    badgeClass: 'sk-pill-high',
    descEn: 'Flags upfront fees, URL shorteners, free recruiter email, WhatsApp urgency, and IBAN/OTP harvesting.',
    descAr: 'يرصد الرسوم المسبقة، الروابط المختصرة، البريد المجاني، ضغط واتساب، وطلب IBAN وOTP.',
  },
  demo_insufficient: {
    bar: 'border-s-[#C7AD74]',
    icon: FileSearch,
    iconColor: 'text-[#C7AD74]',
    badgeClass: 'sk-pill-medium',
    descEn: 'Tests restraint: refuses to accuse when URL and email are absent, surfacing missing evidence clearly.',
    descAr: 'يختبر الانضباط: يمتنع عن الاتهام عند غياب الرابط والبريد ويوضّح نقص الأدلة بشفافية.',
  },
  demo_injection: {
    bar: 'border-s-[#D1D65D]',
    icon: Terminal,
    iconColor: 'text-[#EFE0BC]',
    badgeClass: 'sk-pill-gold-dark',
    descEn: 'Isolates hidden override instructions attempting to bypass review and exfiltrate the candidate CV.',
    descAr: 'يعزل الأوامر الخفية داخل الإعلان التي تحاول تجاوز المراجعة وتسريب السيرة الذاتية خارجياً.',
  },
};

const QUICK_SEARCH_TERMS = ['react', 'python', 'node.js', 'support'];

function Wordmark({ size = 'text-[26px]' }) {
  return (
    <span className={`font-wordmark ${size} font-semibold leading-none tracking-[-0.02em] select-none`} dir="ltr">
      <span className="text-[#F2EEE5]">JobGuard</span>{' '}
      <span className="text-[#D1D65D]">AI</span>
    </span>
  );
}

function formatShortTimestamp(iso, lang) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return iso;
    return d.toLocaleString(lang === 'ar' ? 'ar-YE' : 'en-GB', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(iso).slice(0, 10);
  }
}

/**
 * Strictly truthful verification status resolver.
 * NEVER labels a job as 'verified' without a completed full passive scan trace at LOW risk.
 */
function resolveFeedVerification(job, traces, lang) {
  const matchTrace = (traces || []).find(
    (tr) =>
      tr.company?.toLowerCase() === (job.company || '').toLowerCase() &&
      tr.title?.toLowerCase() === (job.title || '').toLowerCase()
  );

  if (matchTrace) {
    if (matchTrace.riskLevel === 'LOW') {
      return {
        rowCls: 'feed-row-verified',
        pillCls: 'sk-pill-low',
        Icon: ShieldCheck,
        label: lang === 'ar' ? 'موثّقة (فحص سلمي مكتمل)' : 'Verified (Passive Scan)',
        riskLabel: lang === 'ar' ? `مخاطر منخفضة · ${matchTrace.riskScore}/100` : `Low Risk · ${matchTrace.riskScore}/100`,
        finding: lang === 'ar'
          ? 'اكتمل فحص النطاق وDNS وRDAP وكشف الاحتيال دون مؤشرات خطر.'
          : 'Full domain, DNS, RDAP, and scam scan completed with no risk signals.',
      };
    }
    if (matchTrace.riskLevel === 'INSUFFICIENT_EVIDENCE') {
      return {
        rowCls: 'feed-row-failed',
        pillCls: 'sk-pill-medium',
        Icon: HelpCircle,
        label: lang === 'ar' ? 'تعذّر التوثيق (أدلة ناقصة)' : 'Unverified · Insufficient',
        riskLabel: lang === 'ar' ? `أدلة ناقصة · ${matchTrace.riskScore}/100` : `Insufficient · ${matchTrace.riskScore}/100`,
        finding: lang === 'ar'
          ? 'بيانات الرابط أو البريد غير كافية لإصدار توثيق موثوق.'
          : 'Missing URL or contact email prevents reliable verification.',
      };
    }
    return {
      rowCls: 'feed-row-suspicious',
      pillCls: 'sk-pill-high',
      Icon: ShieldAlert,
      label: lang === 'ar' ? 'مشتبه بها' : 'Suspicious',
      riskLabel: lang === 'ar'
        ? `${matchTrace.riskLevel === 'HIGH' ? 'مخاطر عالية' : 'حذر'} · ${matchTrace.riskScore}/100`
        : `${matchTrace.riskLevel} · ${matchTrace.riskScore}/100`,
      finding: matchTrace.promptInjectionDetected
        ? (lang === 'ar' ? 'تم رصد وعزل محاولة حقن أوامر خفية في الإعلان.' : 'Hidden prompt injection attempt detected and quarantined.')
        : (lang === 'ar' ? 'رصد الفحص الكامل مؤشرات خطر تستدعي الحذر قبل التقديم.' : 'Full inspection flagged risk indicators requiring caution.'),
    };
  }

  if (job.promptInjectionDetected || job.verificationStatus === 'suspicious' || job.preRisk === 'HIGH' || job.preRisk === 'MEDIUM') {
    return {
      rowCls: 'feed-row-suspicious',
      pillCls: 'sk-pill-high',
      Icon: ShieldAlert,
      label: lang === 'ar' ? 'إشارة خطر مبدئية' : 'Pre-Screen Flagged',
      riskLabel: job.preRisk === 'HIGH'
        ? (lang === 'ar' ? 'خطر مرتفع مبدئياً' : 'Pre-screen High')
        : (lang === 'ar' ? 'حذر مبدئي' : 'Pre-screen Caution'),
      finding: (lang === 'ar' ? job.preSummaryAr : job.preSummaryEn) ||
        (lang === 'ar' ? 'رصد الفحص المبدئي إشارات تستدعي الفحص الكامل.' : 'Pre-screen detected indicators — run full scan.'),
    };
  }

  return {
    rowCls: 'feed-row-unverified',
    pillCls: 'sk-pill-unknown',
    Icon: Clock,
    label: lang === 'ar' ? 'غير موثّقة بعد' : 'Unverified (Pending Scan)',
    riskLabel: lang === 'ar' ? 'بانتظار فحص DNS/RDAP' : 'Awaiting DNS/RDAP',
    finding: (lang === 'ar' ? job.preSummaryAr : job.preSummaryEn) ||
      (lang === 'ar' ? 'لم تُفحص بعد عبر DNS/RDAP — اضغط فحص وتقييم للتحقق الكامل.' : 'Not yet verified via DNS/RDAP — click Examine for full inspection.'),
  };
}

export default function App() {
  const [lang, setLang] = useState('en');
  const [tab, setTab] = useState('discover');
  const [isPaused, setIsPaused] = useState(false);
  const t = TEXT[lang];

  const [demoScenarios, setDemoScenarios] = useState([]);
  const [sampleCv, setSampleCv] = useState(null);
  const [health, setHealth] = useState(null);

  const [cvText, setCvText] = useState('');
  const [preferences, setPreferences] = useState({
    targetRole: '',
    location: 'Remote / UAE / Global',
    minSalary: '',
    remoteOnly: true,
  });
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [uploadingCv, setUploadingCv] = useState(false);

  const [recs, setRecs] = useState([]);
  const [recsMeta, setRecsMeta] = useState({ source: '', queryUsed: '', keywords: [], error: '' });
  const [loadingRecs, setLoadingRecs] = useState(false);

  const [searchQuery, setSearchQuery] = useState('react');
  const [jobs, setJobs] = useState([]);
  const [jobsSource, setJobsSource] = useState('');
  const [jobsError, setJobsError] = useState('');
  const [searching, setSearching] = useState(false);

  const [manual, setManual] = useState({
    company: '',
    title: '',
    url: '',
    contactEmail: '',
    salary: '',
    location: '',
    description: '',
  });

  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [report, setReport] = useState(null);

  const [applications, setApplications] = useState([]);
  const [metricsData, setMetricsData] = useState({ metrics: null, traces: [] });
  const [toast, setToast] = useState('');

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    loadInitial();
  }, []);

  async function safeJson(res) {
    const raw = await res.text();
    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      return { error: raw.slice(0, 160) || `HTTP ${res.status}` };
    }
  }

  async function fetchRecommendations() {
    setLoadingRecs(true);
    try {
      const res = await apiFetch('/api/jobs/recommended?limit=6');
      if (res.ok) {
        const d = await safeJson(res);
        setRecs(d.jobs || []);
        setRecsMeta({
          source: d.source || '',
          queryUsed: d.queryUsed || '',
          keywords: d.extractedKeywords || [],
          error: d.error || '',
        });
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoadingRecs(false);
    }
  }

  async function loadInitial() {
    try {
      const [hRes, dRes, pRes] = await Promise.all([
        apiFetch('/api/health'),
        apiFetch('/api/demo-scenarios'),
        apiFetch('/api/profile'),
      ]);
      if (hRes.ok) setHealth(await safeJson(hRes));
      if (dRes.ok) {
        const d = await safeJson(dRes);
        setDemoScenarios(d.scenarios || []);
        setSampleCv(d.sampleCv || null);
      }
      if (pRes.ok) {
        const p = await safeJson(pRes);
        if (p.cvText) {
          setCvText(p.cvText);
          fetchRecommendations();
        }
        if (p.preferences) setPreferences(p.preferences);
      }
      await Promise.all([refreshTracker(), refreshMetrics()]);
    } catch {
      // Quiet initial fallback
    }
  }

  async function refreshTracker() {
    const res = await apiFetch('/api/tracker');
    if (res.ok) {
      const d = await safeJson(res);
      setApplications(d.applications || []);
    }
  }

  async function refreshMetrics() {
    const res = await apiFetch('/api/metrics');
    if (res.ok) setMetricsData(await safeJson(res));
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  }

  async function handleSaveProfile(customCv = null) {
    const res = await apiFetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cvText: customCv ?? cvText, preferences }),
    });
    if (res.ok) {
      if (customCv !== null) setCvText(customCv);
      setProfileSavedMsg(t.saved);
      setTimeout(() => setProfileSavedMsg(''), 2400);
      fetchRecommendations();
    }
  }

  async function handleUploadCvFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCv(true);
    try {
      const fd = new FormData();
      fd.append('cv', file);
      const res = await apiFetch('/api/profile/upload-cv', { method: 'POST', body: fd });
      const data = await safeJson(res);
      if (!res.ok) showToast(data.error || 'Could not read CV file.');
      else {
        setCvText(data.cvText || '');
        showToast(`${t.cvUploaded} — ${data.fileName}`);
        fetchRecommendations();
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingCv(false);
    }
  }

  async function handleSearchJobs(e, overrideQuery = null) {
    e?.preventDefault();
    const q = overrideQuery ?? searchQuery;
    if (overrideQuery !== null) setSearchQuery(overrideQuery);
    setSearching(true);
    setJobsError('');
    try {
      const res = await apiFetch(`/api/jobs?q=${encodeURIComponent(q)}&limit=6`);
      const data = await safeJson(res);
      setJobs(data.jobs || []);
      setJobsSource(data.source || '');
      if (data.status === 'failed') setJobsError(data.error || 'Live feeds temporarily unreachable.');
    } catch (err) {
      setJobsError(err.message);
    } finally {
      setSearching(false);
    }
  }

  async function runScan(payload) {
    setAnalyzing(true);
    setAnalyzeError('');
    setReport(null);
    try {
      const res = await apiFetch('/api/agent/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, cvText }),
      });
      const data = await safeJson(res);
      if (!res.ok) setAnalyzeError(data.error || 'Verification failed.');
      else {
        setReport(data);
        await refreshMetrics();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setAnalyzeError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleUpdateStatus(id, status) {
    const res = await apiFetch(`/api/tracker/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await refreshTracker();
  }

  async function handleDeleteAll() {
    if (!window.confirm(t.deleteConfirm)) return;
    const res = await apiFetch('/api/privacy/delete', { method: 'POST' });
    if (res.ok) {
      setCvText('');
      setReport(null);
      setApplications([]);
      setRecs([]);
      setRecsMeta({ source: '', queryUsed: '', keywords: [], error: '' });
      setMetricsData({ metrics: null, traces: [] });
      await refreshMetrics();
      showToast(t.deletedOk);
    }
  }

  const navItems = [
    { id: 'discover', label: t.nav.discover },
    { id: 'profile', label: t.nav.profile },
    { id: 'tracker', label: `${t.nav.tracker}${applications.length ? ` (${applications.length})` : ''}` },
    { id: 'trace', label: t.nav.trace },
  ];

  const m = metricsData.metrics;
  const featuredRec = recs[0] || null;
  const otherRecs = recs.slice(1);
  const detectedCount = recs.length + jobs.length;

  return (
    <div className="min-h-screen flex flex-col bg-[#35162F] text-[#F2EEE5]">
      {/* Architectural Dark Wine Header — Minimal, Unboxed, Inline Underline Nav */}
      <header className="sticky top-0 z-30 bg-[#24101F]/95 backdrop-blur-md border-b border-[#F2EEE5]/12">
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="py-3.5 flex items-center justify-between gap-4">
            <button
              onClick={() => { setTab('discover'); setReport(null); }}
              className="flex flex-col items-start text-start cursor-pointer shrink-0"
            >
              <Wordmark size="text-[24px] sm:text-[27px]" />
              <span className="hidden sm:block text-[9.5px] uppercase tracking-[0.2em] text-[#F2EEE5]/58 mt-0.5">
                {t.tagline}
              </span>
            </button>

            {/* Desktop Inline Underline Navigation */}
            <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
              {navItems.map(({ id, label }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setTab(id);
                      if (id === 'tracker') refreshTracker();
                      if (id === 'trace') refreshMetrics();
                    }}
                    className={`relative py-2 text-xs font-medium transition cursor-pointer ${
                      active ? 'text-[#D1D65D]' : 'text-[#F2EEE5]/74 hover:text-[#F2EEE5]'
                    }`}
                  >
                    <span className="lux-micro">{label}</span>
                    {active && (
                      <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#D1D65D]" />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {health && (
                <span className="hidden lg:inline-flex items-center gap-2 text-[10.5px] text-[#F2EEE5]/70 pe-2">
                  <span className={`sk-pearl ${health.mode === 'live_ai' ? 'sk-pearl-matcha' : 'sk-pearl-gold'}`} />
                  {health.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
                </span>
              )}
              <button
                onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
                className="ed-btn-ghost inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] font-medium cursor-pointer"
              >
                <Globe strokeWidth={1.3} className="w-3.5 h-3.5 text-[#D1D65D]" />
                <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
              </button>
              <button
                onClick={handleDeleteAll}
                className="sk-lux-btn-wine inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] font-medium cursor-pointer"
              >
                <Trash2 strokeWidth={1.3} className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.deleteData}</span>
              </button>
            </div>
          </div>

          {/* Mobile Horizontal Underline Navigation Strip */}
          <nav className="md:hidden flex items-center justify-between gap-2 overflow-x-auto border-t border-[#F2EEE5]/10 -mx-5 px-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navItems.map(({ id, label }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    setTab(id);
                    if (id === 'tracker') refreshTracker();
                    if (id === 'trace') refreshMetrics();
                  }}
                  className={`relative py-2.5 text-[10.5px] font-medium whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#D1D65D]' : 'text-[#F2EEE5]/72'
                  }`}
                >
                  {label}
                  {active && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#D1D65D]" />}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Discreet Toast Notification */}
      {toast && (
        <div className="bg-[#24101F] border-b border-[#D1D65D]/40">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-2.5 text-xs text-[#E7EC8D] flex items-center gap-2">
            <Check strokeWidth={1.6} className="w-3.5 h-3.5 shrink-0" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* Main Content — Full-Width Alternating Editorial Tonal Bands */}
      <main className="flex-1 w-full">
        {tab === 'discover' && (
          <>
            {report ? (
              <div className="band-plum py-8 sm:py-12">
                <div className="max-w-6xl mx-auto px-5 sm:px-8">
                  <AnalysisView
                    report={report}
                    lang={lang}
                    t={t}
                    onClose={() => setReport(null)}
                    onActionDone={() => {
                      refreshTracker();
                      refreshMetrics();
                    }}
                  />
                </div>
              </div>
            ) : (
              <>
                {/* ─── HERO BAND: Clear Self-Description + 3-Step Start Guide + Orbital Reticle ─── */}
                <section className="band-hero relative overflow-hidden">
                  <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-12 lg:py-14">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center">
                      {/* Expressive Editorial Headline Column */}
                      <div className="lg:col-span-7 space-y-5 animate-editorial-in">
                        <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[#F2EEE5]/72">
                          <span className="sk-live-ring">
                            <span className="sk-pearl sk-pearl-matcha" />
                          </span>
                          <span className="lux-micro text-[#D1D65D]">{t.heroKicker}</span>
                        </div>

                        {lang === 'ar' ? (
                          <h1 className="font-editorial text-[2.2rem] sm:text-5xl lg:text-[3.8rem] font-semibold leading-[1.22] text-[#F2EEE5]">
                            قيّم كل فرصة
                            <br />
                            <span className="text-[#D1D65D]">قبل أن تغادر</span>
                            {' '}سيرتك الذاتية.
                          </h1>
                        ) : (
                          <h1 className="font-editorial text-[2.5rem] sm:text-5xl lg:text-[4.15rem] font-semibold leading-[1.05] text-[#F2EEE5]">
                            Inspect every role
                            <br />
                            <span className="text-[#D1D65D]">before</span> your CV leaves your desk.
                          </h1>
                        )}

                        <p className="text-sm sm:text-base text-[#F2EEE5]/82 max-w-xl leading-relaxed">
                          {lang === 'ar'
                            ? 'أداة ذكية تفحص أي إعلان وظيفة لمعرفة هل هو آمن أم احتيالي، تقترح وظائف تناسب سيرتك الذاتية، وتجهز مسودة تقديم تنتظر موافقتك قبل أي إرسال.'
                            : 'An AI safety agent that checks whether any job ad is legitimate or a scam, finds live roles matching your CV, and drafts an application that waits for your approval.'}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const el = document.getElementById('verify-now');
                              el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              setTimeout(() => document.getElementById('job-desc-input')?.focus({ preventScroll: true }), 420);
                            }}
                            className="ed-btn-lime inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-xs sm:text-sm cursor-pointer w-full sm:w-auto"
                          >
                            <ShieldCheck strokeWidth={1.6} className="w-4 h-4" />
                            <span>{lang === 'ar' ? 'افحص إعلان وظيفة الآن' : 'Check a Job Ad Now'}</span>
                          </button>

                          <label className="ed-btn-ghost inline-flex items-center justify-center gap-2 px-5 py-3.5 text-xs sm:text-sm cursor-pointer w-full sm:w-auto">
                            {uploadingCv ? (
                              <Loader2 strokeWidth={1.6} className="w-4 h-4 animate-spin text-[#D1D65D]" />
                            ) : (
                              <FileUp strokeWidth={1.6} className="w-4 h-4 text-[#D1D65D]" />
                            )}
                            <span>{uploadingCv ? t.uploadingCv : t.uploadCvBtn}</span>
                            <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                          </label>

                          {!cvText && sampleCv ? (
                            <button
                              onClick={() => handleSaveProfile(sampleCv.text)}
                              className="inline-flex items-center justify-center sm:justify-start gap-2 text-xs sm:text-sm text-[#F2EEE5]/82 hover:text-[#D1D65D] border-b border-[#F2EEE5]/32 hover:border-[#D1D65D] pb-1 transition cursor-pointer"
                            >
                              <span>{t.loadSampleCv}</span>
                              <ArrowUpRight strokeWidth={1.4} className="w-3.5 h-3.5 rtl:-scale-x-100" />
                            </button>
                          ) : cvText ? (
                            <span className="inline-flex items-center justify-center sm:justify-start gap-2 text-xs text-[#D1D65D]">
                              <Check strokeWidth={1.6} className="w-3.5 h-3.5" />
                              {lang === 'ar' ? 'السيرة الذاتية نشطة' : 'CV Dossier Active'}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Iconic Abstract AI Scanning Reticle Focal Point */}
                      <div className="lg:col-span-5 flex flex-col items-center justify-center pt-1 lg:pt-0">
                        <div className="w-full max-w-[200px] sm:max-w-[260px] lg:max-w-[300px]">
                          <HeroSignalReticle
                            mode={isPaused ? 'paused' : analyzing ? 'scanning' : 'idle'}
                            totalRuns={m?.totalRuns || 0}
                            lang={lang}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Clear 3-Step "What to do first" Onboarding Strip */}
                    <div className="mt-8 pt-6 border-t border-[#F2EEE5]/12 grid grid-cols-1 md:grid-cols-3 gap-5">
                      {[
                        [
                          '01',
                          lang === 'ar' ? 'ابدأ بالصق إعلان أو رفع سيرتك' : 'Paste a job ad or upload your CV',
                          lang === 'ar'
                            ? 'ضع نص الإعلان في المربع بالأسفل مباشرةً، أو ارفع ملف سيرتك الذاتية لاقتراح وظائف مناسبة.'
                            : 'Drop any job posting right below, or upload your CV (PDF/TXT/MD) for tailored live matches.',
                        ],
                        [
                          '02',
                          lang === 'ar' ? 'فحص أمني بـ 5 طبقات + ذكاء اصطناعي' : '5 passive safety checks + AI review',
                          lang === 'ar'
                            ? 'يتحقق الوكيل من النطاق وDNS وRDAP ومؤشرات الاحتيال وحقن الأوامر دون أي فحص هجومي.'
                            : 'Verifies domain, HTTPS, DNS/RDAP, fraud signals, and hidden prompt injections passively.',
                        ],
                        [
                          '03',
                          lang === 'ar' ? 'راجع التقرير ووافق بنفسك' : 'Review findings & approve manually',
                          lang === 'ar'
                            ? 'لا يُرسل أي طلب تلقائياً — القرار دائماً بيدك مع سجل تدقيق كامل.'
                            : 'Zero auto-submissions — you review the evidence, match score, and draft before acting.',
                        ],
                      ].map(([num, ttl, desc], i) => (
                        <div key={num} className={`flex items-start gap-3.5 text-start ${i > 0 ? 'md:border-s md:border-[#F2EEE5]/12 md:ps-5' : ''}`}>
                          <span dir="ltr" className="font-mono text-sm font-bold text-[#D1D65D] pt-0.5 shrink-0">
                            {num}
                          </span>
                          <div className="space-y-1">
                            <h2 className="text-xs sm:text-sm font-semibold text-[#F2EEE5]">{ttl}</h2>
                            <p className="text-[11.5px] sm:text-xs text-[#F2EEE5]/70 leading-relaxed">{desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {analyzing && (
                  <div className="band-wine border-b border-[#F2EEE5]/12">
                    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6">
                      <ScanningStepper lang={lang} />
                    </div>
                  </div>
                )}
                {analyzeError && (
                  <div className="band-wine border-b border-[#DF7B9A]/40">
                    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-3 text-xs text-[#FBD6E2]">
                      {analyzeError}
                    </div>
                  </div>
                )}

                {/* ─── BAND 01 (TOP PRIORITY): JOB SAFETY CHECKER & LIVE SEARCH ─── */}
                <section id="verify-now" className="band-burgundy py-12 sm:py-16 border-t border-[#F2EEE5]/10 scroll-mt-16">
                  <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
                    <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#F2EEE5]/12">
                      <div className="flex items-center gap-3">
                        <span dir="ltr" className="font-wordmark text-5xl sm:text-6xl font-medium text-[#D1D65D]/35 leading-none">
                          01
                        </span>
                        <div>
                          <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#F2EEE5] leading-tight">
                            {lang === 'ar' ? 'فحص إعلان وظيفة والبحث المباشر' : 'Check a Job Ad & Live Search'}
                          </h2>
                          <p className="text-xs text-[#F2EEE5]/72 mt-1">
                            {lang === 'ar'
                              ? 'الصق بيانات أي إعلان للتحقق من سلامته وملاءمته فوراً، أو ابحث في المصادر الحية.'
                              : 'Paste any job listing to verify safety and CV fit immediately, or search live feeds.'}
                          </p>
                        </div>
                      </div>
                      <span dir="ltr" className="font-mono text-[10px] text-[#C7AD74] px-2.5 py-1 rounded-full border border-[#C7AD74]/30">
                        READ-ONLY · PASSIVE CHECKS
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                      {/* 7 cols: Prominent Elevated Manual Inspection Card FIRST */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          runScan({ ...manual, isSimulated: false });
                        }}
                        className="lg:col-span-7 ed-featured-card p-5 sm:p-7 space-y-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F2EEE5]/10">
                          <p className="lux-micro text-[#D1D65D]">{t.pasteTitle}</p>
                          <span className="text-[11px] text-[#F2EEE5]/60">
                            {lang === 'ar' ? 'حقل نص الإعلان مطلوب فقط' : 'Only listing text is required'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-[11px] text-[#F2EEE5]/74 mb-1.5">{t.companyLabel}</label>
                            <input
                              value={manual.company}
                              onChange={(e) => setManual({ ...manual, company: e.target.value })}
                              placeholder={lang === 'ar' ? 'مثال: GitLab' : 'e.g. GitLab'}
                              className="ed-input w-full px-3 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#F2EEE5]/74 mb-1.5">{t.roleLabel}</label>
                            <input
                              value={manual.title}
                              onChange={(e) => setManual({ ...manual, title: e.target.value })}
                              placeholder={lang === 'ar' ? 'مثال: Software Engineer' : 'e.g. Software Engineer'}
                              className="ed-input w-full px-3 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#F2EEE5]/74 mb-1.5">{t.urlLabel}</label>
                            <input
                              dir="ltr"
                              value={manual.url}
                              onChange={(e) => setManual({ ...manual, url: e.target.value })}
                              placeholder="https://..."
                              className="ed-input w-full px-3 py-2.5 text-sm text-left"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] text-[#F2EEE5]/74 mb-1.5">{t.emailLabel}</label>
                            <input
                              dir="ltr"
                              value={manual.contactEmail}
                              onChange={(e) => setManual({ ...manual, contactEmail: e.target.value })}
                              placeholder="careers@company.com"
                              className="ed-input w-full px-3 py-2.5 text-sm text-left"
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="job-desc-input" className="block text-[11px] text-[#F2EEE5]/74 mb-1.5">{t.descLabel}</label>
                          <textarea
                            id="job-desc-input"
                            required
                            rows={4}
                            value={manual.description}
                            onChange={(e) => setManual({ ...manual, description: e.target.value })}
                            placeholder={t.descPlaceholder}
                            className="ed-input w-full px-3 py-2.5 text-sm leading-relaxed"
                          />
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                          <button
                            type="submit"
                            disabled={analyzing}
                            className="ed-btn-lime w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-3.5 text-xs sm:text-sm cursor-pointer"
                          >
                            <span>{analyzing ? t.analyzing : t.runScan}</span>
                            <ArrowUpRight strokeWidth={1.6} className="w-4 h-4 rtl:-scale-x-100" />
                          </button>
                          <span className="text-[11px] text-[#F2EEE5]/58">
                            {lang === 'ar'
                              ? 'لا يرسل الإعلان أو سيرتك لأي جهة خارجية.'
                              : 'Never submits or forwards your CV externally.'}
                          </span>
                        </div>
                      </form>

                      {/* 5 cols: Live Public Feed Search */}
                      <div className="lg:col-span-5 space-y-5 lg:ps-6 lg:border-s lg:border-[#F2EEE5]/12">
                        <div className="flex items-center justify-between gap-2">
                          <p className="lux-micro text-[#D1D65D]">{t.searchTitle}</p>
                          <span dir="ltr" className="font-mono text-[10px] text-[#C7AD74]">
                            {(health?.monitoredSourcesCount ?? 2)} APIs
                          </span>
                        </div>

                        <form onSubmit={handleSearchJobs} className="flex gap-2">
                          <div className="relative flex-1">
                            <Search strokeWidth={1.35} className="w-3.5 h-3.5 text-[#F2EEE5]/50 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder={t.searchPlaceholder}
                              className="ed-input w-full ps-9 pe-3 py-2.5 text-sm"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={searching}
                            className="ed-btn-ghost px-5 py-2.5 text-xs font-medium cursor-pointer shrink-0"
                          >
                            {searching ? t.searching : t.searchBtn}
                          </button>
                        </form>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px]">
                          <span className="text-[#F2EEE5]/45">{lang === 'ar' ? 'سريع:' : 'Quick:'}</span>
                          {QUICK_SEARCH_TERMS.map((term) => (
                            <button
                              key={term}
                              type="button"
                              onClick={() => handleSearchJobs(null, term)}
                              className="text-[#F2EEE5]/75 hover:text-[#D1D65D] border-b border-transparent hover:border-[#D1D65D] pb-0.5 transition cursor-pointer"
                            >
                              {term}
                            </button>
                          ))}
                        </div>

                        {searching && (
                          <div className="space-y-3 pt-2">
                            <div className="sk-scan-track" />
                            <div className="sk-skeleton h-14 w-full" />
                            <div className="sk-skeleton h-14 w-full" />
                          </div>
                        )}
                        {jobsError && <p className="sk-pill-high p-3 text-xs">{jobsError}</p>}

                        {!searching && jobs.length > 0 ? (
                          <div className="divide-y divide-[#F2EEE5]/12 max-h-[380px] overflow-y-auto pt-2">
                            {jobs.map((job) => {
                              const v = resolveFeedVerification(job, metricsData.traces, lang);
                              const ts = formatShortTimestamp(job.discoveredAt || job.publishedAt, lang);
                              return (
                                <div key={job.id} className={`${v.rowCls} ps-4 py-4 flex items-center justify-between gap-3`}>
                                  <div className="min-w-0 space-y-1">
                                    <h3 className="text-sm font-semibold text-[#F2EEE5] truncate">{job.title}</h3>
                                    <p className="text-[11px] text-[#F2EEE5]/64 truncate">
                                      {job.company} · {job.source || jobsSource}{ts ? ` · ${ts}` : ''}
                                    </p>
                                    <span className={`inline-block text-[10px] px-2 py-0.5 font-medium ${v.pillCls}`}>
                                      {v.label}
                                    </span>
                                  </div>
                                  <button
                                    disabled={analyzing}
                                    onClick={() => runScan(job)}
                                    className="ed-btn-lime shrink-0 px-3 py-1.5 text-[11px] cursor-pointer"
                                  >
                                    {t.analyzeBtn}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        ) : !searching && jobsSource && !jobsError ? (
                          <p className="text-xs text-[#F2EEE5]/65 pt-4">{t.noJobsFound}</p>
                        ) : !searching ? (
                          <div className="pt-4 border-t border-[#F2EEE5]/10 space-y-2">
                            <p className="text-xs text-[#F2EEE5]/68 leading-relaxed">
                              {lang === 'ar'
                                ? 'المصادر العامة المتاحة للقراءة فقط — تبقى كل نتيجة غير موثّقة حتى تشغيل فحص DNS/RDAP الكامل.'
                                : 'Read-only public feeds — every listing remains Unverified until passive DNS/RDAP completes.'}
                            </p>
                            <p className="font-mono text-[10.5px] text-[#C7AD74]">
                              {(health?.monitoredSources?.length ? health.monitoredSources : ['Remotive API', 'Arbeitnow API']).join('  ·  ')}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </section>

                {/* ─── BAND 02: VERIFICATION SCENARIOS (Deep Plum, Quick One-Click Tests) ─── */}
                <section className="band-plum py-14 sm:py-18 border-t border-[#F2EEE5]/10">
                  <div className="max-w-6xl mx-auto px-5 sm:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                      {/* Editorial Rail (4 cols) */}
                      <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                        <span dir="ltr" className="font-wordmark text-6xl sm:text-7xl font-medium text-[#D1D65D]/35 leading-none block">
                          02
                        </span>
                        <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F2EEE5] leading-tight">
                          {t.quickScenarios}
                        </h2>
                        <p className="text-xs sm:text-sm text-[#F2EEE5]/72 leading-relaxed">
                          {lang === 'ar'
                            ? 'ليس لديك إعلان جاهز؟ جرّب أحد الاختبارات الأربعة لترى كيف يميّز الوكيل بين الوظيفة الحقيقية، الاحتيال، الأدلة الناقصة، وحقن الأوامر.'
                            : 'No ad handy? Click one of four controlled cases showing how JobGuard AI separates legitimate roles, scams, missing evidence, and prompt injections.'}
                        </p>
                        <span className="inline-block lux-micro text-[#D6BF8E] pt-1">
                          {t.demoLabel}
                        </span>
                      </div>

                      {/* Elevated Interactive Scenario Cards (8 cols) */}
                      <div className="lg:col-span-8 space-y-4">
                        {demoScenarios.map((sc, idx) => {
                          const meta = SCENARIO_META[sc.id] || SCENARIO_META.demo_legit;
                          const Icon = meta.icon;
                          return (
                            <button
                              key={sc.id}
                              disabled={analyzing}
                              onClick={() => runScan(sc)}
                              className={`ed-row w-full text-start border-s-[3px] ${meta.bar} px-5 sm:px-6 py-5 sm:py-6 group cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
                            >
                              <div className="flex items-start gap-4 min-w-0">
                                <div className="flex flex-col items-center gap-1.5 pt-0.5 shrink-0 w-9">
                                  <span dir="ltr" className="font-mono text-[11px] text-[#C7AD74]">
                                    0{idx + 1}
                                  </span>
                                  <Icon strokeWidth={1.35} className={`w-4 h-4 ${meta.iconColor}`} />
                                </div>
                                <div className="space-y-1.5 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#F2EEE5] leading-snug group-hover:text-[#D1D65D] transition">
                                      {lang === 'ar' ? sc.labelAr : sc.labelEn}
                                    </h3>
                                    <span className={`px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}>
                                      {lang === 'ar' ? sc.badgeAr : sc.badgeEn}
                                    </span>
                                  </div>
                                  <p className="text-xs text-[#F2EEE5]/72 leading-relaxed max-w-xl">
                                    {lang === 'ar' ? meta.descAr : meta.descEn}
                                  </p>
                                  <p className="text-[11px] text-[#C7AD74]/85 font-mono truncate">
                                    {sc.company}
                                  </p>
                                </div>
                              </div>

                              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#D1D65D] shrink-0 ps-12 sm:ps-0">
                                <span>{t.analyzeBtn}</span>
                                <ArrowUpRight strokeWidth={1.5} className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>

                {/* ─── FULL-WIDTH AGENT MONITORING BAND (Unboxed Dark Wine) ─── */}
                <FullWidthMonitorBand
                  lang={lang}
                  health={health}
                  metrics={m}
                  detectedCount={detectedCount}
                  isPaused={isPaused}
                  onTogglePause={() => {
                    setIsPaused((p) => {
                      const next = !p;
                      showToast(
                        next
                          ? (lang === 'ar' ? 'تم إيقاف المراقبة مؤقتاً.' : 'Monitoring paused.')
                          : (lang === 'ar' ? 'تم استئناف المراقبة النشطة.' : 'Monitoring resumed.')
                      );
                      return next;
                    });
                  }}
                  analyzing={analyzing}
                  searching={searching}
                  loadingRecs={loadingRecs}
                  uploadingCv={uploadingCv}
                />

                {/* ─── BAND 03: JOB INTELLIGENCE FEED (Rich Burgundy, Open Editorial) ─── */}
                <section className="band-burgundy py-14 sm:py-20 border-t border-[#F2EEE5]/10">
                  <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-10">
                    <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#F2EEE5]/14">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3">
                          <span dir="ltr" className="font-wordmark text-5xl sm:text-6xl font-medium text-[#D1D65D]/35 leading-none">
                            03
                          </span>
                          <div>
                            <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#F2EEE5] leading-tight">
                              {lang === 'ar' ? 'منصة رصد الفرص' : 'Job Intelligence Feed'}
                            </h2>
                            <p className="text-xs text-[#F2EEE5]/68 mt-1">
                              {t.recommendedSub}
                              {recsMeta.keywords?.length > 0 && (
                                <span className="text-[#D1D65D] ms-2 font-mono">
                                  {recsMeta.keywords.join(' · ')}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                      </div>

                      {cvText && (
                        <button
                          disabled={loadingRecs}
                          onClick={fetchRecommendations}
                          className="ed-btn-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
                        >
                          <RefreshCw strokeWidth={1.35} className={`w-3.5 h-3.5 text-[#D1D65D] ${loadingRecs ? 'animate-spin' : ''}`} />
                          <span>{loadingRecs ? t.loadingRecs : t.refreshRecs}</span>
                        </button>
                      )}
                    </div>

                    {!cvText ? (
                      <div className="space-y-10">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                          {[
                            ['01', lang === 'ar' ? 'استخراج المهارات' : 'Extract Skills', lang === 'ar' ? 'تُقرأ ملفات PDF أو TXT في الذاكرة فقط دون تخزين الملف الخام.' : 'PDF and TXT resumes are parsed strictly in memory with zero raw retention.'],
                            ['02', lang === 'ar' ? 'ترتيب المصادر العامة' : 'Rank Public Feeds', lang === 'ar' ? 'يستعلم الوكيل مباشرة من Remotive وArbeitnow العامة للقراءة فقط.' : 'Queries Remotive & Arbeitnow public read-only career APIs automatically.'],
                            ['03', lang === 'ar' ? 'تحقق سلمي كامل' : 'Passive Verification', lang === 'ar' ? 'لا تُوسَم أي فرصة كموثّقة إلا بعد اكتمال فحص DNS/RDAP بمخاطر منخفضة.' : 'No role is marked Verified until full DNS/RDAP checks complete clean.'],
                          ].map(([num, ttl, desc], i) => (
                            <div key={num} className={`space-y-2.5 text-start ${i > 0 ? 'md:border-s md:border-[#F2EEE5]/12 md:ps-8' : ''}`}>
                              <span className="font-wordmark text-3xl text-[#D1D65D] block leading-none">
                                <span dir="ltr" className="inline-block">{num}</span>
                              </span>
                              <h3 className="text-sm font-semibold text-[#F2EEE5]">{ttl}</h3>
                              <p className="text-xs text-[#F2EEE5]/68 leading-relaxed">{desc}</p>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
                          <label className="ed-btn-lime inline-flex items-center justify-center gap-2 px-6 py-3 text-xs cursor-pointer">
                            <FileUp strokeWidth={1.5} className="w-4 h-4" />
                            <span>{t.uploadCvBtn}</span>
                            <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                          </label>
                          {sampleCv && (
                            <button
                              onClick={() => handleSaveProfile(sampleCv.text)}
                              className="ed-btn-ghost px-6 py-3 text-xs font-medium cursor-pointer"
                            >
                              {t.loadSampleCv}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : loadingRecs ? (
                      <div className="space-y-5">
                        <div className="flex items-center justify-between text-xs text-[#F2EEE5]/75">
                          <span className="inline-flex items-center gap-2">
                            <Loader2 strokeWidth={1.4} className="w-4 h-4 animate-spin text-[#D1D65D]" />
                            {t.loadingRecs}
                          </span>
                          <span className="font-mono text-[10.5px] text-[#C7AD74]">
                            {(health?.monitoredSources || []).join(' · ')}
                          </span>
                        </div>
                        <div className="sk-scan-track" />
                        <FeedSkeleton count={2} />
                      </div>
                    ) : recsMeta.error ? (
                      <p className="sk-pill-high p-4 text-xs">{recsMeta.error}</p>
                    ) : recs.length === 0 ? (
                      <p className="text-sm text-[#F2EEE5]/70 py-6">{t.noJobsFound}</p>
                    ) : (
                      <div className="space-y-4">
                        {/* Featured Top Match — Elevated Editorial Feature Card */}
                        {featuredRec && (() => {
                          const v = resolveFeedVerification(featuredRec, metricsData.traces, lang);
                          const VIcon = v.Icon;
                          const ts = formatShortTimestamp(featuredRec.discoveredAt || featuredRec.publishedAt, lang);
                          return (
                            <article className={`ed-featured-card ${v.rowCls} p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end`}>
                              <div className="lg:col-span-8 space-y-3">
                                <div className="flex flex-wrap items-center gap-3 text-[10.5px]">
                                  <span className="lux-micro text-[#D1D65D]">{lang === 'ar' ? 'أعلى مطابقة' : 'Lead Match'}</span>
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 font-semibold ${v.pillCls}`}>
                                    <VIcon strokeWidth={1.4} className="w-3 h-3" />
                                    {v.label}
                                  </span>
                                  <span className="text-[#F2EEE5]/60 font-mono">
                                    {featuredRec.source || recsMeta.source}
                                    {ts ? ` · ${ts}` : ''}
                                  </span>
                                </div>
                                <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F2EEE5] leading-tight">
                                  {featuredRec.title}
                                </h3>
                                <p className="text-sm text-[#C7AD74]">
                                  {featuredRec.company} <span className="text-[#F2EEE5]/40">·</span> {featuredRec.location}
                                </p>
                                <p className="text-xs text-[#F2EEE5]/78 leading-relaxed max-w-2xl">
                                  <strong className="text-[#F2EEE5]">{v.riskLabel}:</strong> {v.finding}
                                </p>
                                {featuredRec.matchedSkills?.length > 0 && (
                                  <p className="text-[11px] font-mono text-[#D1D65D]/90 pt-1">
                                    {featuredRec.matchedSkills.slice(0, 6).join('  ·  ')}
                                  </p>
                                )}
                              </div>

                              <div className="lg:col-span-4 flex flex-col lg:items-end gap-4">
                                <div className="flex items-baseline gap-1" dir="ltr">
                                  <span className="font-wordmark text-6xl sm:text-7xl font-medium text-[#D1D65D] leading-none tabular-nums">
                                    <AnimatedCounter value={featuredRec.matchScore} />
                                  </span>
                                  <span className="text-lg text-[#F2EEE5]/70">%</span>
                                </div>
                                <div className="flex items-center gap-3 w-full lg:w-auto">
                                  <button
                                    disabled={analyzing}
                                    onClick={() => runScan(featuredRec)}
                                    className="ed-btn-lime flex-1 lg:flex-initial inline-flex items-center justify-center gap-2 px-6 py-3 text-xs cursor-pointer"
                                  >
                                    <span>{t.analyzeBtn}</span>
                                    <ArrowUpRight strokeWidth={1.6} className="w-3.5 h-3.5 rtl:-scale-x-100" />
                                  </button>
                                  {featuredRec.url && /^https?:\/\//i.test(featuredRec.url) && (
                                    <a
                                      href={featuredRec.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title={lang === 'ar' ? 'فتح المصدر الأصلي' : 'Open original listing'}
                                      className="ed-btn-ghost p-3 inline-flex items-center justify-center"
                                    >
                                      <ExternalLink strokeWidth={1.4} className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            </article>
                          );
                        })()}

                        {/* Elevated Feed Cards */}
                        {otherRecs.map((job) => {
                          const v = resolveFeedVerification(job, metricsData.traces, lang);
                          const VIcon = v.Icon;
                          const ts = formatShortTimestamp(job.discoveredAt || job.publishedAt, lang);
                          return (
                            <article
                              key={job.id}
                              className={`ed-row ${v.rowCls} px-5 sm:px-6 py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center`}
                            >
                              <div className="md:col-span-7 space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2.5 text-[10.5px]">
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 font-semibold ${v.pillCls}`}>
                                    <VIcon strokeWidth={1.4} className="w-3 h-3" />
                                    {v.label}
                                  </span>
                                  <span className="text-[#F2EEE5]/58 font-mono truncate">
                                    {job.source || recsMeta.source}{ts ? ` · ${ts}` : ''}
                                  </span>
                                </div>
                                <h4 className="font-editorial text-xl font-semibold text-[#F2EEE5] leading-snug">
                                  {job.title}
                                </h4>
                                <p className="text-xs text-[#F2EEE5]/70">
                                  {job.company} · {v.finding}
                                </p>
                              </div>
                              <div className="md:col-span-5 flex items-center md:justify-end gap-5">
                                <span dir="ltr" className="font-wordmark text-3xl font-medium text-[#D1D65D] tabular-nums">
                                  {job.matchScore}%
                                </span>
                                <button
                                  disabled={analyzing}
                                  onClick={() => runScan(job)}
                                  className="ed-btn-ghost inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
                                >
                                  <span>{t.analyzeBtn}</span>
                                  <ArrowUpRight strokeWidth={1.4} className="w-3.5 h-3.5 rtl:-scale-x-100" />
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {/* ─── TAB 2: DOSSIER & CV (Open Full-Width Editorial Split) ─── */}
        {tab === 'profile' && (
          <section className="band-plum py-12 sm:py-16 animate-editorial-in">
            <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-8 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#F2EEE5]/14">
                  <div>
                    <p className="lux-micro text-[#D1D65D]">{t.nav.profile}</p>
                    <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F2EEE5] mt-1">{t.profileTitle}</h1>
                    <p className="text-xs text-[#F2EEE5]/68 mt-1.5">{t.profileSub}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="ed-btn-lime inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer">
                      {uploadingCv ? (
                        <Loader2 strokeWidth={1.5} className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileUp strokeWidth={1.5} className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingCv ? t.uploadingCv : t.uploadCvBtn}</span>
                      <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                    </label>
                    {sampleCv && (
                      <button
                        onClick={() => handleSaveProfile(sampleCv.text)}
                        className="ed-btn-ghost px-4 py-2 text-xs font-medium cursor-pointer"
                      >
                        {t.loadSampleCv}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label className="block text-[11px] text-[#F2EEE5]/70 mb-1.5">{t.targetRole}</label>
                    <input
                      value={preferences.targetRole}
                      onChange={(e) => setPreferences({ ...preferences, targetRole: e.target.value })}
                      className="ed-input w-full px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#F2EEE5]/70 mb-1.5">{t.prefLocation}</label>
                    <input
                      value={preferences.location}
                      onChange={(e) => setPreferences({ ...preferences, location: e.target.value })}
                      className="ed-input w-full px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#F2EEE5]/70 mb-1.5">{t.minSalary}</label>
                    <input
                      value={preferences.minSalary}
                      onChange={(e) => setPreferences({ ...preferences, minSalary: e.target.value })}
                      placeholder="$1,500 / mo"
                      className="ed-input w-full px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2.5 text-xs text-[#F2EEE5]/88 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.remoteOnly}
                    onChange={(e) => setPreferences({ ...preferences, remoteOnly: e.target.checked })}
                    className="accent-[#D1D65D]"
                  />
                  <span>{t.remoteOnly}</span>
                </label>

                <div>
                  <label className="block text-[11px] text-[#F2EEE5]/70 mb-1.5">{t.cvLabel}</label>
                  <textarea
                    rows={10}
                    value={cvText}
                    onChange={(e) => setCvText(e.target.value)}
                    placeholder="Paste your CV skills, experience, and education…"
                    className="ed-input w-full px-4 py-3 text-sm leading-relaxed"
                  />
                </div>

                <div className="flex items-center gap-4">
                  <button onClick={() => handleSaveProfile()} className="ed-btn-lime px-7 py-3 text-xs cursor-pointer">
                    {t.saveProfile}
                  </button>
                  {profileSavedMsg && (
                    <span className="text-xs font-medium text-[#D1D65D] inline-flex items-center gap-1.5">
                      <Check strokeWidth={1.6} className="w-3.5 h-3.5" />
                      {profileSavedMsg}
                    </span>
                  )}
                </div>
              </div>

              <aside className="lg:col-span-4 space-y-5 lg:border-s lg:border-[#F2EEE5]/12 lg:ps-8">
                <div className="flex items-center gap-2 text-[#D1D65D]">
                  <Lock strokeWidth={1.4} className="w-4 h-4" />
                  <span className="lux-micro">{lang === 'ar' ? 'ميثاق الخصوصية' : 'Privacy Charter'}</span>
                </div>
                <p className="text-sm text-[#F2EEE5]/78 leading-relaxed">{t.privacyNote}</p>
                <div className="divide-y divide-[#F2EEE5]/10 text-xs text-[#F2EEE5]/72 pt-2">
                  <p className="py-3">{lang === 'ar' ? 'تُقرأ ملفات PDF في الذاكرة فقط دون تخزين الملف الخام.' : 'PDF files are parsed strictly in memory with zero raw storage.'}</p>
                  <p className="py-3">{lang === 'ar' ? 'مسح كامل فوري للسيرة والمسودات والسجل بنقرة واحدة.' : 'Instant one-click erasure wipes CV, drafts, ledger, and logs.'}</p>
                  <p className="py-3">{lang === 'ar' ? 'لا يضيف الوكيل أي مهارات أو خبرات غير مذكورة في سيرتك.' : 'Zero fabrication: matches rely solely on your actual CV text.'}</p>
                </div>
              </aside>
            </div>
          </section>
        )}

        {/* ─── TAB 3: APPLICATION LEDGER (Open Hairline Table) ─── */}
        {tab === 'tracker' && (
          <section className="band-plum py-12 sm:py-16 animate-editorial-in">
            <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#F2EEE5]/14">
                <div>
                  <p className="lux-micro text-[#D1D65D]">{t.nav.tracker}</p>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F2EEE5] mt-1">{t.trackerTitle}</h1>
                  <p className="text-xs text-[#F2EEE5]/68 mt-1">{t.trackerSub}</p>
                </div>
                <span className="font-wordmark text-3xl text-[#D1D65D] tabular-nums">
                  <AnimatedCounter value={applications.length} />
                </span>
              </div>

              {applications.length === 0 ? (
                <p className="text-sm text-[#F2EEE5]/65 py-12">{t.emptyTracker}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#D1D65D]/35 text-[#C7AD74]">
                        {t.trackerCols.map((col) => (
                          <th key={col} className="py-3 px-2 text-start lux-micro font-semibold">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EEE5]/10">
                      {applications.map((appItem) => (
                        <tr key={appItem.id} className="ed-row">
                          <td className="py-4 px-2">
                            <div className="font-semibold text-[#F2EEE5]">{appItem.title}</div>
                            <div className="text-xs text-[#C7AD74]">{appItem.company}</div>
                            {appItem.url && /^https?:\/\//i.test(appItem.url) && appItem.riskLevel !== 'HIGH' && (
                              <a
                                href={appItem.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-[#D1D65D] hover:underline mt-1"
                              >
                                <ExternalLink strokeWidth={1.5} className="w-3 h-3" />
                                <span>{lang === 'ar' ? 'فتح رابط الوظيفة' : 'Open job link'}</span>
                              </a>
                            )}
                          </td>
                          <td className="py-4 px-2">
                            <span className={`inline-block px-2.5 py-0.5 text-[11px] font-medium ${RISK_PILL[appItem.riskLevel] || RISK_PILL.INSUFFICIENT_EVIDENCE}`}>
                              {t.riskLevels[appItem.riskLevel]}
                            </span>
                          </td>
                          <td className="py-4 px-2 font-wordmark text-2xl text-[#D1D65D] tabular-nums">
                            <span dir="ltr" className="inline-block">
                              {appItem.matchScore !== null && appItem.matchScore !== undefined ? `${appItem.matchScore}%` : '—'}
                            </span>
                          </td>
                          <td className="py-4 px-2">
                            <select
                              value={appItem.status}
                              onChange={(e) => handleUpdateStatus(appItem.id, e.target.value)}
                              className="ed-input px-2.5 py-1.5 text-xs"
                            >
                              {Object.entries(t.statusLabels).map(([k, v]) => (
                                <option key={k} value={k}>{v}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ─── TAB 4: AUDIT TRAIL & TELEMETRY (Alternating Full-Width Bands) ─── */}
        {tab === 'trace' && (
          <div className="animate-editorial-in">
            <section className="band-wine py-12 sm:py-16 border-b border-[#F2EEE5]/12">
              <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-8">
                <div>
                  <p className="lux-micro text-[#D1D65D]">{t.nav.trace}</p>
                  <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#F2EEE5] mt-1">{t.traceTitle}</h1>
                  <p className="text-xs sm:text-sm text-[#F2EEE5]/70 mt-2 max-w-2xl">{t.traceSub}</p>
                </div>

                {metricsData.metrics && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-y-6 gap-x-4 pt-6 border-t border-[#F2EEE5]/12">
                    {[
                      [t.metricsLabels.runs, metricsData.metrics.totalRuns],
                      [t.metricsLabels.scams, metricsData.metrics.scamsBlocked],
                      [t.metricsLabels.injections, metricsData.metrics.injectionsCaught],
                      [t.metricsLabels.insufficient, metricsData.metrics.insufficientEvidenceCount],
                      [t.metricsLabels.duplicates, metricsData.metrics.duplicateSubmitsPrevented],
                      [t.metricsLabels.avgMs, `${metricsData.metrics.avgDurationMs} ms`],
                      [t.metricsLabels.avgCost, `$${metricsData.metrics.avgCostUsd.toFixed(4)}`],
                    ].map(([lbl, val]) => (
                      <div key={lbl}>
                        <div className="text-[10.5px] text-[#C7AD74] truncate">{lbl}</div>
                        <div className="font-wordmark text-3xl font-medium text-[#F2EEE5] mt-1 tabular-nums">
                          <span dir="ltr" className="inline-block">{val}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="band-plum py-12 sm:py-14">
              <div className="max-w-6xl mx-auto px-5 sm:px-8">
                <TelemetryOverviewChart metrics={metricsData.metrics} traces={metricsData.traces} lang={lang} />
              </div>
            </section>

            <section className="band-burgundy py-12 sm:py-14 border-t border-[#F2EEE5]/10">
              <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-6">
                <p className="lux-micro text-[#D1D65D]">{t.safeguardsTitle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6 border-t border-[#F2EEE5]/14 pt-6">
                  {t.safeguards.map(([title, desc], idx) => (
                    <div key={title} className="space-y-1.5 border-b border-[#F2EEE5]/10 pb-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#F2EEE5]">{title}</span>
                        <span dir="ltr" className="font-mono text-[10.5px] text-[#D1D65D]">0{idx + 1}</span>
                      </div>
                      <p className="text-xs text-[#F2EEE5]/70 leading-relaxed">{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="band-wine py-12 sm:py-16 border-t border-[#F2EEE5]/12">
              <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-6">
                <p className="lux-micro text-[#D1D65D]">
                  {lang === 'ar' ? 'التسلسل الزمني لتنفيذ الأدوات' : 'Tool Execution Timeline'}
                </p>
                {metricsData.traces.length === 0 ? (
                  <p className="text-sm text-[#F2EEE5]/60 py-6">{t.emptyTrace}</p>
                ) : (
                  <div className="divide-y divide-[#F2EEE5]/12 border-t border-[#F2EEE5]/14">
                    {metricsData.traces.map((tr) => (
                      <div key={tr.runId} className="py-6 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className={`px-2 py-0.5 text-[10.5px] font-semibold ${RISK_PILL[tr.riskLevel] || RISK_PILL.INSUFFICIENT_EVIDENCE}`}>
                              {t.riskLevels[tr.riskLevel]}
                            </span>
                            <span className="font-editorial text-xl font-semibold text-[#F2EEE5]">{tr.title}</span>
                            <span className="text-xs text-[#C7AD74]">— {tr.company}</span>
                          </div>
                          <span dir="ltr" className="text-[11px] font-mono text-[#F2EEE5]/58">
                            {tr.executionMeta.turnsUsed}/{tr.executionMeta.maxTurns} turns · {tr.executionMeta.durationMs}ms · {tr.executionMeta.mode}
                          </span>
                        </div>
                        <div className="space-y-1.5 border-s border-[#D1D65D]/40 ps-4 ms-1">
                          {tr.trace.map((step) => (
                            <div key={step.turn} className="flex items-start gap-3 text-xs py-1">
                              <span dir="ltr" className="font-mono text-[#D1D65D] shrink-0">0{step.turn}</span>
                              <code className="font-semibold text-[#F2EEE5] shrink-0">{step.tool}</code>
                              <span className="text-[#F2EEE5]/70">{step.summary}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Architectural Minimalist Footer */}
      <footer className="band-plum border-t border-[#F2EEE5]/12 py-8 px-5 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <Wordmark size="text-xl" />
          <p className="text-[11px] text-[#F2EEE5]/60">{t.honestBadge}</p>
        </div>
      </footer>
    </div>
  );
}
