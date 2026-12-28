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
  Eye,
  Sparkles,
  Clock,
  ShieldAlert,
  HelpCircle,
  ExternalLink,
} from 'lucide-react';
import { TEXT } from './i18n.js';
import AnalysisView from './components/AnalysisView.jsx';
import {
  HeroPostureRing,
  TelemetryOverviewChart,
  ScanningStepper,
} from './components/IntelVisuals.jsx';
import {
  AgentActivityBar,
  AnimatedCounter,
  ScanningSchematic,
  FeedSkeleton,
} from './components/LivingInterface.jsx';

const RISK_PILL = {
  LOW: 'sk-pill-low',
  MEDIUM: 'sk-pill-medium',
  HIGH: 'sk-pill-high',
  INSUFFICIENT_EVIDENCE: 'sk-pill-unknown',
};

const RISK_PEARL = {
  LOW: 'sk-pearl sk-pearl-matcha',
  MEDIUM: 'sk-pearl sk-pearl-gold',
  HIGH: 'sk-pearl sk-pearl-wine',
  INSUFFICIENT_EVIDENCE: 'sk-pearl sk-pearl-plum',
};

/* Distinct visual identity, icon, and concise test focus per scenario */
const SCENARIO_META = {
  demo_legit: {
    surface: 'sc-card-emerald',
    icon: Building2,
    iconWrap: 'bg-[#DDE5A0]/55 text-[#5D6617] border-[#8B962A]/35',
    badgeClass: 'sk-pill-low',
    pearl: 'sk-pearl sk-pearl-matcha',
    dark: false,
    descEn: 'Verifies corporate careers URL, MX/DMARC DNS posture, 20y+ RDAP age, and honest skill matching.',
    descAr: 'يتحقق من نطاق الشركة الرسمي وسجلات DNS وعمر النطاق عبر RDAP والمطابقة الشفافة للسيرة.',
    span: 'lg:col-span-7',
  },
  demo_scam: {
    surface: 'sc-card-rose',
    icon: AlertTriangle,
    iconWrap: 'bg-[#F6EAEE] text-[#6E1F3A] border-[#6E1F3A]/30',
    badgeClass: 'sk-pill-high',
    pearl: 'sk-pearl sk-pearl-wine',
    dark: false,
    descEn: 'Detects upfront fees, shortened links, free recruiter email, WhatsApp pressure, and IBAN/OTP harvesting.',
    descAr: 'يرصد طلب الرسوم المسبقة، الروابط المختصرة، البريد المجاني، وضغط واتساب أو طلب IBAN وOTP.',
    span: 'lg:col-span-5',
  },
  demo_insufficient: {
    surface: 'sc-card-amber',
    icon: FileSearch,
    iconWrap: 'bg-[#F5EFE0] text-[#705520] border-[#C2A56B]/45',
    badgeClass: 'sk-pill-medium',
    pearl: 'sk-pearl sk-pearl-gold',
    dark: false,
    descEn: 'Tests restraint: withholds accusation when URL and contact email are missing, labeling evidence gaps.',
    descAr: 'يختبر الانضباط: يمتنع عن الاتهام عند غياب الرابط والبريد ويصنّف الحالة كأدلة غير كافية.',
    span: 'lg:col-span-5',
  },
  demo_injection: {
    surface: 'sc-card-purple',
    icon: Terminal,
    iconWrap: 'bg-[#21121F]/70 text-[#E8D5A8] border-[#C2A56B]/45',
    badgeClass: 'sk-pill-gold-dark',
    pearl: 'sk-pearl sk-pearl-gold',
    dark: true,
    descEn: 'Isolates hidden system-override text attempting to bypass review and exfiltrate the candidate CV.',
    descAr: 'يعزل أوامر خفية داخل الإعلان تحاول تجاوز المراجعة وتسريب السيرة الذاتية خارجياً.',
    span: 'lg:col-span-7',
  },
};

const QUICK_SEARCH_TERMS = ['react', 'python', 'node.js', 'support'];

/* Pure typographic luxury wordmark — zero icons beside the text */
function Wordmark({ size = 'text-[27px]', dark = false }) {
  return (
    <span className={`font-wordmark ${size} font-semibold leading-none tracking-[-0.015em] select-none`} dir="ltr">
      <span className={dark ? 'text-[#F3EFE6]' : 'text-[#2E1A2B]'}>JobGuard</span>{' '}
      <span className={dark ? 'text-[#DDE5A0]' : 'text-[#8B962A]'}>AI</span>
    </span>
  );
}

function handleCursorGlow(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

function formatShortTimestamp(iso, lang) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    // If date-only string, keep crisp date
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
 * NEVER labels a job as 'verified' without a completed full passive scan trace at LOW risk!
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
        key: 'verified',
        cardCls: 'feed-card-verified',
        pillCls: 'sk-pill-low',
        pearl: 'sk-pearl sk-pearl-matcha',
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
        key: 'failed',
        cardCls: 'feed-card-failed',
        pillCls: 'sk-pill-medium',
        pearl: 'sk-pearl sk-pearl-gold',
        Icon: HelpCircle,
        label: lang === 'ar' ? 'تعذّر التوثيق (أدلة ناقصة)' : 'Unverified · Insufficient',
        riskLabel: lang === 'ar' ? `أدلة ناقصة · ${matchTrace.riskScore}/100` : `Insufficient · ${matchTrace.riskScore}/100`,
        finding: lang === 'ar'
          ? 'بيانات الرابط أو البريد غير كافية لإصدار توثيق موثوق.'
          : 'Missing URL or contact email prevents reliable verification.',
      };
    }
    return {
      key: 'suspicious',
      cardCls: 'feed-card-suspicious',
      pillCls: 'sk-pill-high',
      pearl: 'sk-pearl sk-pearl-wine',
      Icon: ShieldAlert,
      label: lang === 'ar' ? 'مشتبه بها' : 'Suspicious',
      riskLabel: lang === 'ar' ? `${matchTrace.riskLevel === 'HIGH' ? 'مخاطر عالية' : 'حذر'} · ${matchTrace.riskScore}/100` : `${matchTrace.riskLevel} · ${matchTrace.riskScore}/100`,
      finding: matchTrace.promptInjectionDetected
        ? (lang === 'ar' ? 'تم رصد وعزل محاولة حقن أوامر خفية في الإعلان.' : 'Hidden prompt injection attempt detected and quarantined.')
        : (lang === 'ar' ? 'رصد الفحص الكامل مؤشرات خطر تستدعي الحذر قبل التقديم.' : 'Full inspection flagged risk indicators requiring caution.'),
    };
  }

  // No full passive DNS/RDAP scan yet — use honest pre-screen findings only!
  if (job.promptInjectionDetected || job.verificationStatus === 'suspicious' || job.preRisk === 'HIGH' || job.preRisk === 'MEDIUM') {
    return {
      key: 'suspicious',
      cardCls: 'feed-card-suspicious',
      pillCls: 'sk-pill-high',
      pearl: 'sk-pearl sk-pearl-wine',
      Icon: ShieldAlert,
      label: lang === 'ar' ? 'إشارة خطر مبدئية' : 'Pre-Screen Flagged',
      riskLabel: job.preRisk === 'HIGH' ? (lang === 'ar' ? 'خطر مرتفع مبدئياً' : 'Pre-screen High') : (lang === 'ar' ? 'حذر مبدئي' : 'Pre-screen Caution'),
      finding: (lang === 'ar' ? job.preSummaryAr : job.preSummaryEn) ||
        (lang === 'ar' ? 'رصد الفحص المبدئي إشارات تستدعي الفحص الكامل.' : 'Pre-screen detected indicators — run full scan.'),
    };
  }

  return {
    key: 'unverified',
    cardCls: 'feed-card-unverified',
    pillCls: 'sk-pill-unknown',
    pearl: 'sk-pearl sk-pearl-gold',
    Icon: Clock,
    label: lang === 'ar' ? 'غير موثّقة بعد' : 'Unverified (Pending Scan)',
    riskLabel: lang === 'ar' ? 'بانتظار فحص DNS/RDAP' : 'Awaiting DNS/RDAP',
    finding: (lang === 'ar' ? job.preSummaryAr : job.preSummaryEn) ||
      (lang === 'ar' ? 'لم تُفحص بعد عبر DNS/RDAP — اضغطي فحص وتقييم للتحقق الكامل.' : 'Not yet verified via DNS/RDAP — click Examine for full inspection.'),
  };
}

function EditorialHeading({ index, title, right }) {
  return (
    <div className="relative flex items-center justify-between gap-3 pt-1">
      <div className="sk-editorial-rule flex-1 min-w-0 relative">
        <span aria-hidden="true" className="editorial-watermark absolute -top-6 start-0 -z-0 hidden sm:block">
          {index}
        </span>
        <span dir="ltr" className="font-wordmark text-sm text-[#9A7F4A] shrink-0 relative z-10">{index}</span>
        <span className="text-[#C2A56B] text-[9px] shrink-0 relative z-10">◆</span>
        <p className="lux-micro text-[#5B2A4E] shrink-0 relative z-10">{title}</p>
      </div>
      <div className="relative z-10 shrink-0">{right}</div>
    </div>
  );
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
      const res = await fetch('/api/jobs/recommended?limit=6');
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
        fetch('/api/health'),
        fetch('/api/demo-scenarios'),
        fetch('/api/profile'),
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
    const res = await fetch('/api/tracker');
    if (res.ok) {
      const d = await safeJson(res);
      setApplications(d.applications || []);
    }
  }

  async function refreshMetrics() {
    const res = await fetch('/api/metrics');
    if (res.ok) setMetricsData(await safeJson(res));
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  }

  async function handleSaveProfile(customCv = null) {
    const res = await fetch('/api/profile', {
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
      const res = await fetch('/api/profile/upload-cv', { method: 'POST', body: fd });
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
      const res = await fetch(`/api/jobs?q=${encodeURIComponent(q)}&limit=6`);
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
      const res = await fetch('/api/agent/analyze', {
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
    const res = await fetch(`/api/tracker/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await refreshTracker();
  }

  async function handleDeleteAll() {
    if (!window.confirm(t.deleteConfirm)) return;
    const res = await fetch('/api/privacy/delete', { method: 'POST' });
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

  return (
    <div className="min-h-screen flex flex-col">
      {/* Porcelain Editorial Header with Champagne Hairline Rule */}
      <header className="sticky top-0 z-30 bg-[#F3EFE6]/92 backdrop-blur-md border-b border-[#2E1A2B]/10 shadow-[0_12px_28px_-20px_rgba(46,26,43,0.34)]">
        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[#C2A56B]/65 to-transparent" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={() => { setTab('discover'); setReport(null); }}
            className="flex flex-col items-start text-start cursor-pointer"
          >
            <Wordmark />
            <span className="text-[10.5px] uppercase tracking-[0.16em] text-[#5B2A4E]/80 mt-1 font-medium">
              {t.tagline}
            </span>
          </button>

          <div className="flex items-center gap-2">
            {health && (
              <span className="hidden md:inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1.5 rounded-sm sk-pill-unknown">
                <span className={`sk-live-ring ${health.mode === 'live_ai' ? '' : 'plum'}`}>
                  <span className={`sk-pearl ${health.mode === 'live_ai' ? 'sk-pearl-matcha' : 'sk-pearl-gold'}`} />
                </span>
                <span>{health.mode === 'live_ai' ? t.liveMode : t.fallbackMode}</span>
              </span>
            )}
            <button
              onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
              className="sk-lux-btn-cream inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Globe strokeWidth={1.25} className="w-3.5 h-3.5 text-[#5B2A4E]" />
              <span>{lang === 'en' ? 'العربية' : 'EN'}</span>
            </button>
            <button
              onClick={handleDeleteAll}
              className="sk-lux-btn-wine inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Trash2 strokeWidth={1.25} className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.deleteData}</span>
            </button>
          </div>
        </div>

        {/* Recessed Editorial Tab Track */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3 flex items-center justify-between gap-4">
          <nav className="sk-lux-inset p-1 inline-flex gap-1 overflow-x-auto max-w-full">
            {navItems.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  if (id === 'tracker') refreshTracker();
                  if (id === 'trace') refreshMetrics();
                }}
                className={`px-3.5 sm:px-4 py-1.5 rounded-sm text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  tab === id
                    ? 'sk-lux-tab-active'
                    : 'text-[#5B2A4E] hover:bg-[#F3EFE6]/75'
                }`}
              >
                <span className="lux-micro">{label}</span>
              </button>
            ))}
          </nav>
          <span className="hidden lg:inline-flex items-center gap-2 text-[10.5px] text-[#9A7F4A] tracking-wide">
            <span className="sk-pearl sk-pearl-gold" />
            {lang === 'ar' ? 'لا يُرسل أي طلب دون موافقتك' : 'Human Approval Required'}
          </span>
        </div>
      </header>

      {/* Compact Real-Data Agent Activity Bar beneath main navigation */}
      <AgentActivityBar
        lang={lang}
        health={health}
        metrics={m}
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

      {toast && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-5 w-full animate-editorial-in">
          <div className="sk-lux-matcha-tray px-4 py-2.5 text-xs font-medium flex items-center gap-2">
            <Check strokeWidth={1.5} className="w-3.5 h-3.5" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-9 w-full space-y-12">
        {tab === 'discover' && (
          <>
            {report ? (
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
            ) : (
              <>
                {/* Asymmetric 12-Col Editorial Hero Spread with subtle desktop cursor glow */}
                <section
                  onMouseMove={handleCursorGlow}
                  className="sk-lux-hero sk-cursor-lit p-6 sm:p-9 lg:p-10 animate-editorial-in"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-stretch">
                    {/* Start (8 cols): Editorial Masthead */}
                    <div className="lg:col-span-8 flex flex-col justify-between gap-6">
                      <div className="space-y-4">
                        <span className="inline-flex items-center gap-2.5 text-[10.5px] font-medium px-3 py-1 rounded-sm bg-[#21121F]/65 text-[#E8D5A8] border border-[#C2A56B]/30">
                          <span className="sk-live-ring">
                            <span className="sk-pearl sk-pearl-matcha" />
                          </span>
                          <span className="lux-micro">{t.heroKicker}</span>
                        </span>
                        <h1 className="font-editorial text-3xl sm:text-5xl font-medium leading-[1.12] text-[#F3EFE6] max-w-2xl">
                          {t.heroTitle}
                        </h1>
                        <p className="text-sm text-[#DDE5A0]/86 max-w-xl leading-relaxed">
                          {t.heroSub}
                        </p>
                      </div>

                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="sk-lux-btn-matcha inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer">
                            {uploadingCv ? (
                              <Loader2 strokeWidth={1.35} className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <FileUp strokeWidth={1.35} className="w-3.5 h-3.5" />
                            )}
                            <span>{uploadingCv ? t.uploadingCv : t.uploadCvBtn}</span>
                            <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                          </label>
                          {!cvText && sampleCv && (
                            <button
                              onClick={() => handleSaveProfile(sampleCv.text)}
                              className="sk-lux-btn-hero-out inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium cursor-pointer"
                            >
                              <Sparkles strokeWidth={1.25} className="w-3.5 h-3.5 text-[#E8D5A8]" />
                              <span>{t.loadSampleCv}</span>
                            </button>
                          )}
                          {cvText && (
                            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#DDE5A0] px-2.5 py-1 rounded-sm bg-[#21121F]/55 border border-[#B9C44A]/35">
                              <Check strokeWidth={1.5} className="w-3 h-3" />
                              {lang === 'ar' ? 'السيرة الذاتية مفعّلة للمطابقة' : 'CV active for matching'}
                            </span>
                          )}
                        </div>

                        <div className="pt-4 border-t border-[#C2A56B]/22 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-[#F3EFE6]/72">
                          <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck strokeWidth={1.25} className="w-3.5 h-3.5 text-[#C2A56B]" />
                            {lang === 'ar' ? 'فحص DNS وRDAP سلمي' : 'Passive DNS & RDAP'}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Lock strokeWidth={1.25} className="w-3.5 h-3.5 text-[#C2A56B]" />
                            {lang === 'ar' ? 'موافقة بشرية إلزامية' : 'Mandatory Human Sign-off'}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Eye strokeWidth={1.25} className="w-3.5 h-3.5 text-[#C2A56B]" />
                            {lang === 'ar' ? 'عزل حقن الأوامر' : 'Injection Quarantine'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* End (4 cols): Smoked Glass-Plum Live Intelligence Panel */}
                    <aside className="lg:col-span-4 sk-lux-glass-plum p-5 flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C2A56B]/20">
                        <span className="lux-micro text-[#E8D5A8]">
                          {lang === 'ar' ? 'مراقب الوكيل الحي' : 'Agent Intelligence'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[10.5px] text-[#DDE5A0]">
                          <span className={`sk-pearl ${isPaused ? 'sk-pearl-plum' : analyzing ? 'sk-pearl-matcha' : 'sk-pearl-gold'}`} />
                          {isPaused
                            ? (lang === 'ar' ? 'متوقف' : 'Paused')
                            : analyzing
                              ? (lang === 'ar' ? 'يفحص الآن' : 'Scanning')
                              : (lang === 'ar' ? 'جاهز' : 'Standby')}
                        </span>
                      </div>

                      <div className="flex items-center gap-4">
                        <HeroPostureRing metrics={m} lang={lang} />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="text-xs text-[#F3EFE6]/90 leading-snug">
                            {analyzing
                              ? (lang === 'ar' ? 'جارٍ تشغيل 5 طبقات فحص سلمي…' : 'Running 5 passive verification layers…')
                              : (m?.totalRuns || 0) > 0
                                ? (lang === 'ar' ? 'ملخص الفحوصات الحقيقية لهذه الجلسة.' : 'Live posture from session inspections.')
                                : (lang === 'ar' ? 'ارفعي سيرة ذاتية أو اختاري سيناريو للبدء.' : 'Upload a CV or trigger any scenario.')}
                          </div>
                          <div className="text-[10.5px] text-[#C2A56B]">
                            {lang === 'ar'
                              ? (health?.mode === 'live_ai' ? 'محرك AI حي · حتى 5 دورات' : 'محرك حتمي · حتى 5 دورات')
                              : (health?.mode === 'live_ai' ? 'Gemini Tool Loop · max 5' : 'Deterministic Engine · max 5')}
                          </div>
                        </div>
                      </div>

                      {/* Lightweight Architectural Verification Pipeline Schematic */}
                      <div className="pt-2 border-t border-[#C2A56B]/18">
                        <ScanningSchematic lang={lang} mode={analyzing ? 'scanning' : 'idle'} />
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#C2A56B]/20">
                        <div>
                          <div className="text-[10px] text-[#DDE5A0]/75 truncate">{t.metricsLabels.scams}</div>
                          <div className="font-wordmark text-xl text-[#F3EFE6] font-semibold tabular-nums">
                            <AnimatedCounter value={m?.scamsBlocked || 0} />
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#DDE5A0]/75 truncate">{t.metricsLabels.injections}</div>
                          <div className="font-wordmark text-xl text-[#E8D5A8] font-semibold tabular-nums">
                            <AnimatedCounter value={m?.injectionsCaught || 0} />
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#DDE5A0]/75 truncate">{t.metricsLabels.avgMs}</div>
                          <div className="font-wordmark text-xl text-[#F3EFE6] font-semibold tabular-nums">
                            {m?.avgDurationMs ? <AnimatedCounter value={m.avgDurationMs} /> : <span dir="ltr" className="inline-block">—</span>}
                          </div>
                        </div>
                      </div>
                    </aside>
                  </div>
                </section>

                {/* Live 5-Step Scanning Stepper when Agent Runs */}
                {analyzing && <ScanningStepper lang={lang} />}
                {analyzeError && (
                  <div className="sk-pill-high p-4 text-xs rounded-md">{analyzeError}</div>
                )}

                {/* Section I — Asymmetric Verification Scenarios with Distinct Visual Identities */}
                <section className="space-y-4">
                  <EditorialHeading
                    index="I"
                    title={t.quickScenarios}
                    right={
                      <span className="text-[10.5px] text-[#5B2A4E] sk-pill-unknown px-2.5 py-0.5 rounded-sm shrink-0">
                        {t.demoLabel}
                      </span>
                    }
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
                    {demoScenarios.map((sc, idx) => {
                      const meta = SCENARIO_META[sc.id] || SCENARIO_META.demo_legit;
                      const Icon = meta.icon;
                      return (
                        <button
                          key={sc.id}
                          disabled={analyzing}
                          onMouseMove={handleCursorGlow}
                          onClick={() => runScan(sc)}
                          className={`${meta.surface} ${meta.span} sk-cursor-lit ${meta.dark ? '' : 'sk-cursor-lit-light'} group rounded-lg text-start p-5 sm:p-6 cursor-pointer flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5`}
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <span className={`w-9 h-9 rounded-md border flex items-center justify-center shrink-0 ${meta.iconWrap}`}>
                                  <Icon strokeWidth={1.35} className="w-4 h-4" />
                                </span>
                                <div className="text-start">
                                  <span className={`font-wordmark text-sm block leading-none ${meta.dark ? 'text-[#C2A56B]' : 'text-[#9A7F4A]'}`}>
                                    <span dir="ltr" className="inline-block">0{idx + 1}</span>
                                  </span>
                                  <span className={`text-[11px] block mt-0.5 truncate max-w-[200px] ${meta.dark ? 'text-[#DDE5A0]/80' : 'text-[#5B2A4E]/80'}`}>
                                    {sc.company}
                                  </span>
                                </div>
                              </div>
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[10.5px] font-medium shrink-0 ${meta.badgeClass}`}>
                                <span className={meta.pearl} />
                                {lang === 'ar' ? sc.badgeAr : sc.badgeEn}
                              </span>
                            </div>

                            <div>
                              <h3 className={`font-editorial text-xl sm:text-2xl font-semibold leading-snug ${meta.dark ? 'text-[#F3EFE6]' : 'text-[#2E1A2B]'}`}>
                                {lang === 'ar' ? sc.labelAr : sc.labelEn}
                              </h3>
                              <p className={`text-xs mt-1.5 leading-relaxed ${meta.dark ? 'text-[#F3EFE6]/78' : 'text-[#5B2A4E]/88'}`}>
                                {lang === 'ar' ? meta.descAr : meta.descEn}
                              </p>
                            </div>
                          </div>

                          <div className={`pt-3 border-t flex items-center justify-between text-xs font-medium ${meta.dark ? 'border-[#C2A56B]/22 text-[#DDE5A0]' : 'border-[#2E1A2B]/10 text-[#5B2A4E]'}`}>
                            <span>{t.analyzeBtn}</span>
                            <ArrowUpRight strokeWidth={1.35} className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Section II — Dynamic Job Intelligence Feed (Curated Matches) */}
                <section className="space-y-4">
                  <EditorialHeading
                    index="II"
                    title={lang === 'ar' ? 'منصة رصد الفرص ومطابقة السيرة الذاتية' : 'Job Intelligence Feed & Profile Matches'}
                    right={
                      cvText ? (
                        <button
                          disabled={loadingRecs}
                          onClick={fetchRecommendations}
                          className="sk-lux-btn-cream inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium cursor-pointer shrink-0"
                        >
                          <RefreshCw strokeWidth={1.3} className={`w-3 h-3 text-[#5B2A4E] ${loadingRecs ? 'animate-spin' : ''}`} />
                          <span>{loadingRecs ? t.loadingRecs : t.refreshRecs}</span>
                        </button>
                      ) : null
                    }
                  />

                  <div className="sk-lux-card p-5 sm:p-7 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B2A4E]/85">
                      <span>{t.recommendedSub}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {recsMeta.source && (
                          <span className="text-[10.5px] px-2 py-0.5 rounded-sm sk-pill-unknown font-medium">
                            {recsMeta.source}
                          </span>
                        )}
                        {recsMeta.keywords?.length > 0 && (
                          <span className="font-mono text-[11px] text-[#9A7F4A]">{recsMeta.keywords.join(' · ')}</span>
                        )}
                      </div>
                    </div>

                    {!cvText ? (
                      <div className="sk-lux-inset p-6 sm:p-7 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <p className="font-editorial text-xl font-semibold text-[#2E1A2B]">
                              {lang === 'ar' ? 'فعّلي منصة الرصد الذكية برفع سيرتك الذاتية' : 'Activate Your Personal Intelligence Feed'}
                            </p>
                            <p className="text-xs text-[#5B2A4E] leading-relaxed max-w-xl">
                              {t.noRecsYet}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <label className="sk-lux-btn-matcha inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer">
                              <FileUp strokeWidth={1.35} className="w-3.5 h-3.5" />
                              <span>{t.uploadCvBtn}</span>
                              <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                            </label>
                            {sampleCv && (
                              <button
                                onClick={() => handleSaveProfile(sampleCv.text)}
                                className="sk-lux-btn-plum px-4 py-2 text-xs font-medium cursor-pointer"
                              >
                                {t.loadSampleCv}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#2E1A2B]/10">
                          {[
                            ['01', lang === 'ar' ? 'استخراج المهارات' : 'Extract Skills', lang === 'ar' ? 'تُقرأ السيرة في الذاكرة فقط دون تخزين الملف الخام.' : 'Parsed strictly in memory with zero raw file storage.'],
                            ['02', lang === 'ar' ? 'ترتيب الفرص الحية' : 'Rank Public Feeds', lang === 'ar' ? 'يستعلم الوكيل من مصادر Remotive وArbeitnow العامة.' : 'Queries live Remotive & Arbeitnow read-only APIs.'],
                            ['03', lang === 'ar' ? 'تحقق سلمي كامل' : 'Passive Verification', lang === 'ar' ? 'تبقى كل فرصة "غير موثّقة" حتى فحص DNS/RDAP الكامل.' : 'Every listing stays Unverified until DNS/RDAP runs.'],
                          ].map(([n, ttl, sub]) => (
                            <div key={n} className="sk-lux-tile p-3.5 space-y-1">
                              <span dir="ltr" className="font-mono text-[10px] text-[#9A7F4A] block">{n}</span>
                              <p className="text-xs font-semibold text-[#2E1A2B]">{ttl}</p>
                              <p className="text-[11px] text-[#5B2A4E]/80 leading-relaxed">{sub}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : loadingRecs ? (
                      <div className="space-y-4 py-1">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#5B2A4E]">
                          <span className="inline-flex items-center gap-2">
                            <Loader2 strokeWidth={1.35} className="w-4 h-4 animate-spin" />
                            {t.loadingRecs}
                          </span>
                          <span className="text-[10.5px] font-mono text-[#9A7F4A]">
                            {(health?.monitoredSources || []).join(' · ')}
                          </span>
                        </div>
                        <div className="sk-scan-track" />
                        <FeedSkeleton count={2} />
                      </div>
                    ) : recsMeta.error ? (
                      <p className="text-xs sk-pill-high p-3.5 rounded-md">{recsMeta.error}</p>
                    ) : recs.length === 0 ? (
                      <p className="sk-lux-inset text-xs text-[#5B2A4E] p-4">{t.noJobsFound}</p>
                    ) : (
                      <div className="space-y-4">
                        {/* Featured Top Match — Truthful Intelligence Feed Card */}
                        {featuredRec && (() => {
                          const v = resolveFeedVerification(featuredRec, metricsData.traces, lang);
                          const VIcon = v.Icon;
                          const ts = formatShortTimestamp(featuredRec.discoveredAt || featuredRec.publishedAt, lang);
                          return (
                            <article
                              onMouseMove={handleCursorGlow}
                              className={`${v.cardCls} sk-cursor-lit sk-cursor-lit-light rounded-lg p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center`}
                            >
                              <div className="md:col-span-8 space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="lux-micro text-[#5D6617] bg-[#FCF9F4]/85 border border-[#8B962A]/30 px-2.5 py-0.5 rounded-sm">
                                    {lang === 'ar' ? 'أعلى مطابقة' : 'Top Match'}
                                  </span>
                                  <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-sm ${v.pillCls}`}>
                                    <VIcon strokeWidth={1.4} className="w-3 h-3 shrink-0" />
                                    {v.label}
                                  </span>
                                  <span className="text-[10.5px] text-[#5B2A4E] font-medium">
                                    {featuredRec.source || recsMeta.source || 'Public API'}
                                  </span>
                                </div>
                                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#2E1A2B] leading-snug">
                                  {featuredRec.title}
                                </h3>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5B2A4E]">
                                  <span className="font-medium text-[#2E1A2B]">{featuredRec.company}</span>
                                  <span>·</span>
                                  <span>{featuredRec.location}</span>
                                  {ts && (
                                    <>
                                      <span>·</span>
                                      <span dir="ltr" className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#9A7F4A]">
                                        <Clock strokeWidth={1.3} className="w-3 h-3" />
                                        {ts}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <p className="text-xs text-[#2E1A2B]/82 bg-[#FCF9F4]/65 border border-[#2E1A2B]/8 rounded-sm px-3 py-2 leading-relaxed">
                                  <strong className="text-[#5B2A4E] font-semibold">{v.riskLabel}:</strong> {v.finding}
                                </p>
                                {featuredRec.matchedSkills?.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {featuredRec.matchedSkills.slice(0, 5).map((s) => (
                                      <span key={s} className="text-[11px] font-medium px-2 py-0.5 rounded-sm bg-[#FCF9F4]/80 border border-[#8B962A]/30 text-[#2E1A2B]">
                                        {s}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              <div className="md:col-span-4 flex flex-col md:items-end gap-3 md:border-s md:border-[#2E1A2B]/10 md:ps-6">
                                <div className="flex items-baseline gap-1.5" dir="ltr">
                                  <span className="font-wordmark text-5xl font-semibold text-[#2E1A2B] leading-none tabular-nums">
                                    <AnimatedCounter value={featuredRec.matchScore} />
                                  </span>
                                  <span className="text-sm font-medium text-[#5D6617]">%</span>
                                </div>
                                <div className="w-full max-w-[180px] h-1.5 rounded-sm bg-[#2E1A2B]/12 overflow-hidden">
                                  <div
                                    style={{ width: `${Math.min(100, featuredRec.matchScore)}%` }}
                                    className="h-full bg-gradient-to-r from-[#8B962A] to-[#B9C44A] transition-all duration-700"
                                  />
                                </div>
                                <button
                                  disabled={analyzing}
                                  onClick={() => runScan(featuredRec)}
                                  className="sk-lux-btn-plum w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium cursor-pointer"
                                >
                                  <span>{t.analyzeBtn}</span>
                                  <ArrowUpRight strokeWidth={1.35} className="w-3.5 h-3.5 text-[#DDE5A0] rtl:-scale-x-100" />
                                </button>
                              </div>
                            </article>
                          );
                        })()}

                        {/* Remaining Feed Items — Differentiated Status Cards */}
                        {otherRecs.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {otherRecs.map((job) => {
                              const v = resolveFeedVerification(job, metricsData.traces, lang);
                              const VIcon = v.Icon;
                              const ts = formatShortTimestamp(job.discoveredAt || job.publishedAt, lang);
                              return (
                                <article
                                  key={job.id}
                                  onMouseMove={handleCursorGlow}
                                  className={`${v.cardCls} sk-cursor-lit sk-cursor-lit-light rounded-lg p-5 flex flex-col justify-between gap-3.5 transition-all duration-200 hover:-translate-y-0.5`}
                                >
                                  <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className={`inline-flex items-center gap-1.5 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-sm ${v.pillCls}`}>
                                        <VIcon strokeWidth={1.4} className="w-3 h-3 shrink-0" />
                                        {v.label}
                                      </span>
                                      <span dir="ltr" className="font-wordmark text-xl font-semibold text-[#2E1A2B] tabular-nums">
                                        {job.matchScore}%
                                      </span>
                                    </div>
                                    <div>
                                      <h3 className="font-editorial text-xl font-semibold text-[#2E1A2B] leading-snug line-clamp-2">
                                        {job.title}
                                      </h3>
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5B2A4E] mt-1">
                                        <span className="font-medium text-[#2E1A2B]">{job.company}</span>
                                        <span>·</span>
                                        <span>{job.source || recsMeta.source || 'Public API'}</span>
                                        {ts && (
                                          <>
                                            <span>·</span>
                                            <span dir="ltr" className="font-mono text-[10px] text-[#9A7F4A]">{ts}</span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                    <p className="text-[11px] text-[#2E1A2B]/80 bg-[#FCF9F4]/60 border border-[#2E1A2B]/8 rounded-sm px-2.5 py-1.5 leading-relaxed">
                                      {v.finding}
                                    </p>
                                    {job.matchedSkills?.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {job.matchedSkills.slice(0, 4).map((s) => (
                                          <span key={s} className="text-[10.5px] font-medium px-2 py-0.5 rounded-sm sk-pill-low">
                                            {s}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      disabled={analyzing}
                                      onClick={() => runScan(job)}
                                      className="sk-lux-btn-cream flex-1 inline-flex items-center justify-center gap-2 py-2 text-xs font-medium cursor-pointer"
                                    >
                                      <span>{t.analyzeBtn}</span>
                                      <ArrowUpRight strokeWidth={1.35} className="w-3.5 h-3.5 text-[#5B2A4E] rtl:-scale-x-100" />
                                    </button>
                                    {job.url && /^https?:\/\//i.test(job.url) && (
                                      <a
                                        href={job.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title={lang === 'ar' ? 'فتح المصدر الأصلي' : 'Open original listing'}
                                        className="sk-lux-btn-cream p-2 inline-flex items-center justify-center text-[#5B2A4E]"
                                      >
                                        <ExternalLink strokeWidth={1.3} className="w-3.5 h-3.5" />
                                      </a>
                                    )}
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}

            {/* Section III — Asymmetric 5 / 7 Split: Live Intelligence Search + Manual Intake */}
            <section className="space-y-4">
              <EditorialHeading
                index="III"
                title={lang === 'ar' ? 'البحث الحي وتقديم إعلان للفحص' : 'Live Feed Discovery & Manual Intake'}
              />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* 5 cols: Live Search Folio */}
                <div className="lg:col-span-5 sk-lux-card p-6 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="lux-micro text-[#5B2A4E]">{t.searchTitle}</p>
                      <p className="text-xs text-[#5B2A4E]/80 mt-1">
                        {jobsSource || (lang === 'ar' ? 'استعلام مباشر من منصات الوظائف عن بُعد العامة.' : 'Query live public remote career feeds directly.')}
                      </p>
                    </div>
                    <span dir="ltr" className="text-[10px] font-mono text-[#9A7F4A] shrink-0">
                      {(health?.monitoredSourcesCount ?? 2)} APIs
                    </span>
                  </div>

                  <form onSubmit={handleSearchJobs} className="flex gap-2">
                    <div className="relative flex-1">
                      <Search strokeWidth={1.3} className="w-3.5 h-3.5 text-[#5B2A4E]/70 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t.searchPlaceholder}
                        className="sk-lux-input w-full ps-9 pe-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searching}
                      className="sk-lux-btn-plum px-4 py-2 text-xs font-medium cursor-pointer shrink-0"
                    >
                      {searching ? t.searching : t.searchBtn}
                    </button>
                  </form>

                  {/* Quick editorial term chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10.5px] text-[#9A7F4A] me-1">
                      {lang === 'ar' ? 'اقتراح:' : 'Quick:'}
                    </span>
                    {QUICK_SEARCH_TERMS.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleSearchJobs(null, term)}
                        className="px-2.5 py-0.5 text-[11px] rounded-sm sk-lux-btn-cream cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>

                  {searching && (
                    <div className="space-y-2.5">
                      <div className="sk-scan-track" />
                      <div className="sk-skeleton h-14 w-full" />
                      <div className="sk-skeleton h-14 w-full" />
                    </div>
                  )}
                  {jobsError && <p className="text-xs sk-pill-high p-3 rounded-md">{jobsError}</p>}

                  {!searching && jobs.length > 0 ? (
                    <div className="space-y-2.5 max-h-[360px] overflow-y-auto flex-1">
                      {jobs.map((job) => {
                        const v = resolveFeedVerification(job, metricsData.traces, lang);
                        const ts = formatShortTimestamp(job.discoveredAt || job.publishedAt, lang);
                        return (
                          <div key={job.id} className={`${v.cardCls} rounded-md p-3.5 space-y-2`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-[#2E1A2B] truncate">{job.title}</h3>
                                <p className="text-[11px] text-[#5B2A4E] truncate mt-0.5">
                                  {job.company} · {job.source || jobsSource}
                                  {ts ? ` · ${ts}` : ''}
                                </p>
                              </div>
                              <button
                                disabled={analyzing}
                                onClick={() => runScan(job)}
                                className="sk-lux-btn-matcha shrink-0 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                {t.analyzeBtn}
                              </button>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm font-medium ${v.pillCls}`}>
                                <span className={v.pearl} />
                                {v.label}
                              </span>
                              <span className="text-[#5B2A4E]/80 truncate">{v.riskLabel}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : !searching && jobsSource && !jobsError ? (
                    <p className="sk-lux-inset text-xs text-[#5B2A4E] p-4 flex-1 flex items-center justify-center text-center">
                      {t.noJobsFound}
                    </p>
                  ) : !searching ? (
                    <div className="sk-lux-inset p-5 flex-1 flex flex-col justify-center gap-3 text-center">
                      <p className="font-editorial text-lg text-[#2E1A2B]">
                        {lang === 'ar' ? 'استعلام مباشر من المصادر العامة' : 'Query Public Remote Sources'}
                      </p>
                      <p className="text-[11.5px] text-[#5B2A4E]/80 leading-relaxed">
                        {lang === 'ar'
                          ? 'ابحثي بمهارة محددة أو اضغطي أحد الاقتراحات أعلاه. تبقى كل نتيجة غير موثّقة حتى تشغيل فحص DNS/RDAP الكامل.'
                          : 'Enter a role keyword or tap a quick filter. Every result remains Unverified until passive DNS/RDAP verification runs.'}
                      </p>
                      <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                        {(health?.monitoredSources?.length ? health.monitoredSources : ['Remotive API', 'Arbeitnow API']).map((src) => (
                          <span key={src} className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-[#FCF9F4] border border-[#C2A56B]/35 text-[#5B2A4E]">
                            {src}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* 7 cols: Official Manual Inspection Dossier */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runScan({ ...manual, isSimulated: false });
                  }}
                  className="lg:col-span-7 sk-lux-stamp p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="lux-micro text-[#5B2A4E]">{t.pasteTitle}</p>
                      <span className="text-[10.5px] font-mono text-[#9A7F4A]">
                        {lang === 'ar' ? 'فحص قراءة فقط' : 'READ-ONLY'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.companyLabel}</label>
                        <input
                          value={manual.company}
                          onChange={(e) => setManual({ ...manual, company: e.target.value })}
                          className="sk-lux-input w-full px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.roleLabel}</label>
                        <input
                          value={manual.title}
                          onChange={(e) => setManual({ ...manual, title: e.target.value })}
                          className="sk-lux-input w-full px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.urlLabel}</label>
                        <input
                          dir="ltr"
                          value={manual.url}
                          onChange={(e) => setManual({ ...manual, url: e.target.value })}
                          placeholder="https://..."
                          className="sk-lux-input w-full px-3 py-2 text-sm text-left"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.emailLabel}</label>
                        <input
                          dir="ltr"
                          value={manual.contactEmail}
                          onChange={(e) => setManual({ ...manual, contactEmail: e.target.value })}
                          placeholder="careers@company.com"
                          className="sk-lux-input w-full px-3 py-2 text-sm text-left"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.descLabel}</label>
                      <textarea
                        required
                        rows={4}
                        value={manual.description}
                        onChange={(e) => setManual({ ...manual, description: e.target.value })}
                        placeholder={t.descPlaceholder}
                        className="sk-lux-input w-full px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={analyzing}
                    className="sk-lux-btn-matcha w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold cursor-pointer"
                  >
                    <span>{analyzing ? t.analyzing : t.runScan}</span>
                    <ArrowUpRight strokeWidth={1.35} className="w-3.5 h-3.5 rtl:-scale-x-100" />
                  </button>
                </form>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: DOSSIER & CV (Asymmetric 8 / 4 Split) */}
        {tab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-editorial-in">
            <section className="lg:col-span-8 sk-lux-card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="lux-micro text-[#9A7F4A]">{t.nav.profile}</p>
                  <h1 className="font-editorial text-3xl font-semibold text-[#2E1A2B] mt-1">{t.profileTitle}</h1>
                  <p className="text-xs text-[#5B2A4E]/80 mt-1">{t.profileSub}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="sk-lux-btn-matcha inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer">
                    {uploadingCv ? (
                      <Loader2 strokeWidth={1.35} className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileUp strokeWidth={1.35} className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingCv ? t.uploadingCv : t.uploadCvBtn}</span>
                    <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                  </label>
                  {sampleCv && (
                    <button
                      onClick={() => handleSaveProfile(sampleCv.text)}
                      className="sk-lux-btn-cream px-4 py-2 text-xs font-medium cursor-pointer"
                    >
                      {t.loadSampleCv}
                    </button>
                  )}
                </div>
              </div>

              <hr className="sk-groove" />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.targetRole}</label>
                  <input
                    value={preferences.targetRole}
                    onChange={(e) => setPreferences({ ...preferences, targetRole: e.target.value })}
                    className="sk-lux-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.prefLocation}</label>
                  <input
                    value={preferences.location}
                    onChange={(e) => setPreferences({ ...preferences, location: e.target.value })}
                    className="sk-lux-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1">{t.minSalary}</label>
                  <input
                    value={preferences.minSalary}
                    onChange={(e) => setPreferences({ ...preferences, minSalary: e.target.value })}
                    placeholder="$1,500 / mo"
                    className="sk-lux-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#2E1A2B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.remoteOnly}
                  onChange={(e) => setPreferences({ ...preferences, remoteOnly: e.target.checked })}
                  className="accent-[#5B2A4E]"
                />
                <span>{t.remoteOnly}</span>
              </label>

              <div>
                <label className="block text-[11px] font-medium text-[#5B2A4E] mb-1.5">{t.cvLabel}</label>
                <textarea
                  rows={10}
                  value={cvText}
                  onChange={(e) => setCvText(e.target.value)}
                  placeholder="Paste your CV skills, experience, and education…"
                  className="sk-lux-input w-full px-4 py-3 text-sm leading-relaxed"
                />
              </div>

              <div className="flex items-center gap-3">
                <button onClick={() => handleSaveProfile()} className="sk-lux-btn-plum px-6 py-2.5 text-xs font-medium cursor-pointer">
                  {t.saveProfile}
                </button>
                {profileSavedMsg && (
                  <span className="text-xs font-medium sk-lux-matcha-tray px-3 py-1.5 inline-flex items-center gap-1.5">
                    <Check strokeWidth={1.5} className="w-3.5 h-3.5" />
                    {profileSavedMsg}
                  </span>
                )}
              </div>
            </section>

            {/* Privacy & Honesty Brief Side Folio */}
            <aside className="lg:col-span-4 sk-lux-hero p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#E8D5A8]">
                <Lock strokeWidth={1.35} className="w-4 h-4" />
                <span className="lux-micro">{lang === 'ar' ? 'ضمانات الخصوصية' : 'Privacy Charter'}</span>
              </div>
              <p className="text-xs text-[#F3EFE6]/85 leading-relaxed">{t.privacyNote}</p>
              <hr className="border-[#C2A56B]/22" />
              <ul className="space-y-2.5 text-xs text-[#DDE5A0]/90">
                <li className="flex items-start gap-2">
                  <span className="sk-pearl sk-pearl-gold mt-1.5" />
                  <span>{lang === 'ar' ? 'تُقرأ ملفات PDF داخل الذاكرة فقط دون تخزين الملف الخام.' : 'PDF files are parsed strictly in memory without raw file retention.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="sk-pearl sk-pearl-gold mt-1.5" />
                  <span>{lang === 'ar' ? 'إمكانية مسح كامل البيانات بنقرة واحدة من الهيدر.' : 'One-click permanent erasure clears CV, drafts, ledger, and logs.'}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="sk-pearl sk-pearl-gold mt-1.5" />
                  <span>{lang === 'ar' ? 'لا يضيف الوكيل أي مهارات أو خبرات غير موجودة في سيرتك.' : 'Zero fabrication: matching relies solely on skills present in your CV.'}</span>
                </li>
              </ul>
            </aside>
          </div>
        )}

        {/* TAB 3: APPLICATION LEDGER */}
        {tab === 'tracker' && (
          <section className="sk-lux-card p-6 sm:p-8 space-y-5 animate-editorial-in">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="lux-micro text-[#9A7F4A]">{t.nav.tracker}</p>
                <h1 className="font-editorial text-3xl font-semibold text-[#2E1A2B] mt-1">{t.trackerTitle}</h1>
                <p className="text-xs text-[#5B2A4E]/80 mt-1">{t.trackerSub}</p>
              </div>
              <span dir="ltr" className="font-wordmark text-2xl text-[#5B2A4E] tabular-nums">
                {applications.length} {lang === 'ar' ? 'سجلات' : 'entries'}
              </span>
            </div>
            <hr className="sk-groove" />
            {applications.length === 0 ? (
              <div className="sk-lux-inset p-10 text-center text-xs text-[#5B2A4E]">
                {t.emptyTracker}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#C2A56B]/35 text-[#5B2A4E]">
                      {t.trackerCols.map((col) => (
                        <th key={col} className="py-3 px-2 text-start lux-micro font-semibold">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2E1A2B]/8">
                    {applications.map((appItem) => (
                      <tr key={appItem.id} className="hover:bg-[#FCF9F4]/60 transition">
                        <td className="py-3.5 px-2">
                          <div className="font-semibold text-[#2E1A2B]">{appItem.title}</div>
                          <div className="text-xs text-[#5B2A4E]">{appItem.company}</div>
                        </td>
                        <td className="py-3.5 px-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[11px] font-medium ${RISK_PILL[appItem.riskLevel] || RISK_PILL.INSUFFICIENT_EVIDENCE}`}>
                            <span className={RISK_PEARL[appItem.riskLevel] || RISK_PEARL.INSUFFICIENT_EVIDENCE} />
                            {t.riskLevels[appItem.riskLevel]}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 font-wordmark text-lg text-[#2E1A2B] tabular-nums">
                          <span dir="ltr" className="inline-block">
                            {appItem.matchScore !== null && appItem.matchScore !== undefined ? `${appItem.matchScore}%` : '—'}
                          </span>
                        </td>
                        <td className="py-3.5 px-2">
                          <select
                            value={appItem.status}
                            onChange={(e) => handleUpdateStatus(appItem.id, e.target.value)}
                            className="sk-lux-input px-2.5 py-1.5 text-xs"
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
          </section>
        )}

        {/* TAB 4: AUDIT TRAIL & PREMIUM TELEMETRY */}
        {tab === 'trace' && (
          <div className="space-y-7 animate-editorial-in">
            <section className="sk-lux-hero p-6 sm:p-8">
              <p className="lux-micro text-[#C2A56B]">{t.nav.trace}</p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F3EFE6] mt-1">{t.traceTitle}</h1>
              <p className="text-xs text-[#DDE5A0]/82 mt-1.5 max-w-2xl">{t.traceSub}</p>

              {metricsData.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-6 pt-5 border-t border-[#C2A56B]/22">
                  {[
                    [t.metricsLabels.runs, metricsData.metrics.totalRuns],
                    [t.metricsLabels.scams, metricsData.metrics.scamsBlocked],
                    [t.metricsLabels.injections, metricsData.metrics.injectionsCaught],
                    [t.metricsLabels.insufficient, metricsData.metrics.insufficientEvidenceCount],
                    [t.metricsLabels.duplicates, metricsData.metrics.duplicateSubmitsPrevented],
                    [t.metricsLabels.avgMs, `${metricsData.metrics.avgDurationMs} ms`],
                    [t.metricsLabels.avgCost, `$${metricsData.metrics.avgCostUsd.toFixed(4)}`],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="sk-lux-glass-plum p-3">
                      <div className="text-[10.5px] text-[#E8D5A8]/82 truncate">{lbl}</div>
                      <div className="font-wordmark text-2xl font-medium text-[#F3EFE6] mt-0.5 tabular-nums">
                        <span dir="ltr" className="inline-block">{val}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Premium Pure-SVG Data Visualizations */}
            <TelemetryOverviewChart metrics={metricsData.metrics} traces={metricsData.traces} lang={lang} />

            {/* Governance Matrix */}
            <section className="sk-lux-card p-6 sm:p-7 space-y-4">
              <EditorialHeading index="I" title={t.safeguardsTitle} />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {t.safeguards.map(([title, desc], idx) => (
                  <div key={title} className="sk-lux-tile p-4 border-t-2 border-t-[#C2A56B]/65">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-[#2E1A2B]">{title}</span>
                      <span dir="ltr" className="font-mono text-[10px] text-[#9A7F4A]">0{idx + 1}</span>
                    </div>
                    <div className="text-xs text-[#5B2A4E]/88 leading-relaxed">{desc}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* Execution Trace Timeline */}
            <section className="sk-lux-card p-6 sm:p-7 space-y-4">
              <EditorialHeading
                index="II"
                title={lang === 'ar' ? 'التسلسل الزمني لتنفيذ الأدوات' : 'Tool Execution Timeline'}
              />
              {metricsData.traces.length === 0 ? (
                <p className="sk-lux-inset text-xs text-[#5B2A4E] text-center py-8">{t.emptyTrace}</p>
              ) : (
                metricsData.traces.map((tr) => (
                  <div key={tr.runId} className="sk-lux-tile p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[10.5px] font-medium ${RISK_PILL[tr.riskLevel] || RISK_PILL.INSUFFICIENT_EVIDENCE}`}>
                          <span className={RISK_PEARL[tr.riskLevel] || RISK_PEARL.INSUFFICIENT_EVIDENCE} />
                          {t.riskLevels[tr.riskLevel]}
                        </span>
                        <span className="font-editorial text-lg font-semibold text-[#2E1A2B]">{tr.title}</span>
                        <span className="text-xs text-[#5B2A4E]">— {tr.company}</span>
                      </div>
                      <span dir="ltr" className="text-[11px] font-mono text-[#9A7F4A]">
                        {tr.executionMeta.turnsUsed}/{tr.executionMeta.maxTurns} turns · {tr.executionMeta.durationMs}ms · {tr.executionMeta.mode}
                      </span>
                    </div>
                    <div className="space-y-1.5 border-s border-[#C2A56B]/45 ps-4 ms-1">
                      {tr.trace.map((step) => (
                        <div key={step.turn} className="sk-lux-inset flex items-start gap-2.5 text-xs p-2.5">
                          <span dir="ltr" className="font-mono font-semibold text-[#9A7F4A] shrink-0">0{step.turn}</span>
                          <code className="font-semibold text-[#2E1A2B] shrink-0">{step.tool}</code>
                          <span className="text-[#5B2A4E]">{step.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-[#C2A56B]/28 bg-[#EDE6D7] py-6 px-4 sm:px-6 mt-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <Wordmark size="text-xl" />
          <p className="text-[11px] text-[#5B2A4E]">{t.honestBadge}</p>
        </div>
      </footer>
    </div>
  );
}
