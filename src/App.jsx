import React, { useState, useEffect } from 'react';
import {
  Shield,
  Search,
  UserCheck,
  ListChecks,
  Activity,
  Trash2,
  Globe,
  Sparkles,
  ExternalLink,
  AlertTriangle,
  Lock,
  CheckCircle2,
  ShieldAlert,
  HelpCircle,
  Loader2,
  Zap,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { TEXT } from './i18n.js';
import AnalysisView from './components/AnalysisView.jsx';

const TONE_CLASSES = {
  emerald: 'border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 text-emerald-900',
  rose: 'border-rose-200 bg-rose-50/70 hover:bg-rose-50 text-rose-900',
  amber: 'border-amber-200 bg-amber-50/70 hover:bg-amber-50 text-amber-900',
  purple: 'border-purple-200 bg-purple-50/70 hover:bg-purple-50 text-purple-900',
};

const RISK_BADGE_MAP = {
  LOW: 'bg-emerald-100 text-emerald-800',
  MEDIUM: 'bg-amber-100 text-amber-800',
  HIGH: 'bg-rose-100 text-rose-800',
  INSUFFICIENT_EVIDENCE: 'bg-slate-200 text-slate-800',
};

export default function App() {
  const [lang, setLang] = useState('en');
  const [tab, setTab] = useState('discover');
  const t = TEXT[lang];

  const [demoScenarios, setDemoScenarios] = useState([]);
  const [sampleCv, setSampleCv] = useState(null);
  const [health, setHealth] = useState(null);

  // Profile state
  const [cvText, setCvText] = useState('');
  const [preferences, setPreferences] = useState({
    targetRole: '',
    location: 'Remote / UAE / Global',
    minSalary: '',
    remoteOnly: true,
  });
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [uploadingCv, setUploadingCv] = useState(false);

  // Recommended jobs state (auto-matched to CV)
  const [recs, setRecs] = useState([]);
  const [recsMeta, setRecsMeta] = useState({ source: '', queryUsed: '', keywords: [], error: '' });
  const [loadingRecs, setLoadingRecs] = useState(false);

  // Discover state
  const [searchQuery, setSearchQuery] = useState('react');
  const [jobs, setJobs] = useState([]);
  const [jobsSource, setJobsSource] = useState('');
  const [jobsError, setJobsError] = useState('');
  const [searching, setSearching] = useState(false);

  // Manual scan form
  const [manual, setManual] = useState({
    company: '',
    title: '',
    url: '',
    contactEmail: '',
    salary: '',
    location: '',
    description: '',
  });

  // Active analysis report
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [report, setReport] = useState(null);

  // Tracker & Trace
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

  async function fetchRecommendations() {
    setLoadingRecs(true);
    try {
      const res = await fetch('/api/jobs/recommended?limit=6');
      if (res.ok) {
        const d = await res.json();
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
      if (hRes.ok) setHealth(await hRes.json());
      if (dRes.ok) {
        const d = await dRes.json();
        setDemoScenarios(d.scenarios || []);
        setSampleCv(d.sampleCv || null);
      }
      if (pRes.ok) {
        const p = await pRes.json();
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
      const d = await res.json();
      setApplications(d.applications || []);
    }
  }

  async function refreshMetrics() {
    const res = await fetch('/api/metrics');
    if (res.ok) setMetricsData(await res.json());
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }

  async function handleSaveProfile(customCv = null) {
    const body = { cvText: customCv ?? cvText, preferences };
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      if (customCv !== null) setCvText(customCv);
      setProfileSavedMsg(t.saved);
      setTimeout(() => setProfileSavedMsg(''), 2500);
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
      const raw = await res.text();
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { error: raw.slice(0, 140) }; }
      if (!res.ok) {
        showToast(data.error || 'Could not read CV file.');
      } else {
        setCvText(data.cvText || '');
        showToast(`${t.cvUploaded} (${data.fileName})`);
        fetchRecommendations();
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadingCv(false);
    }
  }

  async function handleSearchJobs(e) {
    e?.preventDefault();
    setSearching(true);
    setJobsError('');
    try {
      const res = await fetch(`/api/jobs?q=${encodeURIComponent(searchQuery)}&limit=6`);
      const data = await res.json();
      setJobs(data.jobs || []);
      setJobsSource(data.source || '');
      if (data.status === 'failed') setJobsError(data.error || 'Could not reach live job feeds.');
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
      // If user hasn't uploaded CV yet during a quick demo, offer seamless sample match?
      // Keep honest: use saved cvText only!
      const res = await fetch('/api/agent/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, cvText }),
      });
      const raw = await res.text();
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { error: raw.slice(0, 160) || `HTTP ${res.status}` }; }
      if (!res.ok) {
        setAnalyzeError(data.error || 'Scan failed.');
      } else {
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
    { id: 'discover', label: t.nav.discover, Icon: Search },
    { id: 'profile', label: t.nav.profile, Icon: UserCheck },
    { id: 'tracker', label: `${t.nav.tracker}${applications.length ? ` (${applications.length})` : ''}`, Icon: ListChecks },
    { id: 'trace', label: t.nav.trace, Icon: Activity },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
              <Shield className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight text-base">{t.brand}</span>
                {health && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                    {health.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">{t.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'en' ? 'العربية' : 'EN'}
            </button>
            <button
              onClick={handleDeleteAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.deleteData}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto pb-2">
          {navItems.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                if (id === 'tracker') refreshTracker();
                if (id === 'trace') refreshMetrics();
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                tab === id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      {toast && (
        <div className="max-w-6xl mx-auto px-4 mt-4 w-full">
          <div className="rounded-xl bg-emerald-600 text-white px-4 py-2.5 text-sm font-medium shadow">
            {toast}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto px-4 py-6 w-full space-y-6">
        {/* TAB 1: DISCOVER & SCAN */}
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
                {/* Hero */}
                <section className="rounded-2xl bg-slate-900 text-white p-6 sm:p-8 shadow-sm">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/10 text-emerald-300 border border-white/10">
                    <Lock className="w-3 h-3" />
                    {t.honestBadge}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold mt-3 tracking-tight max-w-2xl">
                    {t.heroTitle}
                  </h1>
                  <p className="text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">{t.heroSub}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-bold transition cursor-pointer">
                      {uploadingCv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      {uploadingCv ? t.uploadingCv : t.uploadCvBtn}
                      <input
                        type="file"
                        accept=".pdf,.txt,.md"
                        onChange={handleUploadCvFile}
                        className="hidden"
                      />
                    </label>
                    {!cvText && sampleCv && (
                      <button
                        onClick={() => handleSaveProfile(sampleCv.text)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {t.loadSampleCv}
                      </button>
                    )}
                  </div>
                </section>

                {/* Auto-Recommended Jobs Matched to Your CV */}
                <section className="card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        {t.recommendedTitle}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {t.recommendedSub}
                        {recsMeta.keywords?.length > 0 && ` (${recsMeta.keywords.join(', ')})`}
                      </p>
                    </div>
                    {cvText && (
                      <button
                        disabled={loadingRecs}
                        onClick={fetchRecommendations}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingRecs ? 'animate-spin' : ''}`} />
                        {loadingRecs ? t.loadingRecs : t.refreshRecs}
                      </button>
                    )}
                  </div>

                  {!cvText ? (
                    <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-5 text-center text-xs text-slate-600">
                      {t.noRecsYet}
                    </div>
                  ) : loadingRecs ? (
                    <div className="flex items-center gap-2 text-xs text-indigo-700 py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t.loadingRecs}
                    </div>
                  ) : recsMeta.error ? (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                      {recsMeta.error}
                    </p>
                  ) : recs.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3">{t.noJobsFound}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {recs.map((job) => (
                        <div key={job.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                                {job.matchScore}% Match
                              </span>
                              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${RISK_BADGE_MAP[job.preRisk] || RISK_BADGE_MAP.LOW}`}>
                                {t.preRiskLabel}: {t.riskLevels[job.preRisk]}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 line-clamp-2">{job.title}</h3>
                            <p className="text-xs text-slate-600">{job.company} • {job.location}</p>
                            {job.matchedSkills?.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-1">
                                {job.matchedSkills.slice(0, 4).map((s) => (
                                  <span key={s} className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    {s}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            disabled={analyzing}
                            onClick={() => runScan(job)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            {t.analyzeBtn}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 1-Click Judge Demo Scenarios */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-indigo-600" />
                      {t.quickScenarios}
                    </h2>
                    <span className="text-[11px] text-slate-500">{t.demoLabel}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {demoScenarios.map((sc) => (
                      <button
                        key={sc.id}
                        disabled={analyzing}
                        onClick={() => runScan(sc)}
                        className={`text-start rounded-2xl border p-4 transition cursor-pointer ${TONE_CLASSES[sc.tone] || TONE_CLASSES.amber}`}
                      >
                        <div className="text-[11px] font-bold opacity-80">
                          {lang === 'ar' ? sc.badgeAr : sc.badgeEn}
                        </div>
                        <div className="font-bold text-sm mt-1">
                          {lang === 'ar' ? sc.labelAr : sc.labelEn}
                        </div>
                        <div className="text-xs opacity-75 mt-1 truncate">{sc.company}</div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {analyzing && (
              <div className="card p-5 flex items-center gap-3 text-sm font-semibold text-indigo-700">
                <Loader2 className="w-5 h-5 animate-spin" />
                {t.analyzing}
              </div>
            )}
            {analyzeError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
                {analyzeError}
              </div>
            )}

            {/* Two columns: Live Job Search + Paste Any Job */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Live Public API Search */}
              <div className="card p-5 space-y-4">
                <div>
                  <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                    <Search className="w-4 h-4 text-indigo-600" />
                    {t.searchTitle}
                  </h2>
                  {jobsSource && <p className="text-[11px] text-slate-500 mt-0.5">{jobsSource}</p>}
                </div>
                <form onSubmit={handleSearchJobs} className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {searching ? t.searching : t.searchBtn}
                  </button>
                </form>

                {jobsError && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    {jobsError}
                  </p>
                )}

                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {jobs.length === 0 && !searching && jobsSource && !jobsError && (
                    <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3">{t.noJobsFound}</p>
                  )}
                  {jobs.map((job) => (
                    <div key={job.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">{job.title}</h3>
                          <p className="text-xs text-slate-600">
                            {job.company} • {job.location}
                          </p>
                        </div>
                        {job.url && (
                          <a
                            href={job.url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg hover:bg-white text-slate-500"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                      <button
                        disabled={analyzing}
                        onClick={() => runScan(job)}
                        className="self-start px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        {t.analyzeBtn}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Manual Job Inspection Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runScan({ ...manual, isSimulated: false });
                }}
                className="card p-5 space-y-3"
              >
                <h2 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <Shield className="w-4 h-4 text-emerald-600" />
                  {t.pasteTitle}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">{t.companyLabel}</label>
                    <input
                      value={manual.company}
                      onChange={(e) => setManual({ ...manual, company: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">{t.roleLabel}</label>
                    <input
                      value={manual.title}
                      onChange={(e) => setManual({ ...manual, title: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">{t.urlLabel}</label>
                    <input
                      value={manual.url}
                      onChange={(e) => setManual({ ...manual, url: e.target.value })}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">{t.emailLabel}</label>
                    <input
                      value={manual.contactEmail}
                      onChange={(e) => setManual({ ...manual, contactEmail: e.target.value })}
                      placeholder="careers@company.com"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">{t.descLabel}</label>
                  <textarea
                    required
                    rows={5}
                    value={manual.description}
                    onChange={(e) => setManual({ ...manual, description: e.target.value })}
                    placeholder={t.descPlaceholder}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={analyzing}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  <Shield className="w-4 h-4" />
                  {analyzing ? t.analyzing : t.runScan}
                </button>
              </form>
            </div>
          </>
        )}

        {/* TAB 2: PROFILE & CV */}
        {tab === 'profile' && (
          <div className="card p-6 max-w-3xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900">{t.profileTitle}</h1>
                <p className="text-xs text-slate-500 mt-1">{t.profileSub}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                  {uploadingCv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploadingCv ? t.uploadingCv : t.uploadCvBtn}
                  <input
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={handleUploadCvFile}
                    className="hidden"
                  />
                </label>
                {sampleCv && (
                  <button
                    onClick={() => handleSaveProfile(sampleCv.text)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold border border-indigo-200 cursor-pointer"
                  >
                    {t.loadSampleCv}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.targetRole}</label>
                <input
                  value={preferences.targetRole}
                  onChange={(e) => setPreferences({ ...preferences, targetRole: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.prefLocation}</label>
                <input
                  value={preferences.location}
                  onChange={(e) => setPreferences({ ...preferences, location: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{t.minSalary}</label>
                <input
                  value={preferences.minSalary}
                  onChange={(e) => setPreferences({ ...preferences, minSalary: e.target.value })}
                  placeholder="$1,500 / mo"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.remoteOnly}
                onChange={(e) => setPreferences({ ...preferences, remoteOnly: e.target.checked })}
              />
              <span>{t.remoteOnly}</span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t.cvLabel}</label>
              <textarea
                rows={10}
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                placeholder="Paste your CV skills, experience, and education…"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => handleSaveProfile()}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
              >
                {t.saveProfile}
              </button>
              {profileSavedMsg && (
                <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {profileSavedMsg}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100">
              {t.privacyNote}
            </p>
          </div>
        )}

        {/* TAB 3: APPLICATION TRACKER */}
        {tab === 'tracker' && (
          <div className="card p-6 space-y-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">{t.trackerTitle}</h1>
              <p className="text-xs text-slate-500 mt-1">{t.trackerSub}</p>
            </div>

            {applications.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
                {t.emptyTracker}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 text-start">
                      {t.trackerCols.map((col) => (
                        <th key={col} className="py-2.5 px-2 text-start">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {applications.map((appItem) => (
                      <tr key={appItem.id}>
                        <td className="py-3 px-2">
                          <div className="font-semibold text-slate-900">{appItem.title}</div>
                          <div className="text-xs text-slate-500">{appItem.company}</div>
                        </td>
                        <td className="py-3 px-2">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${RISK_BADGE_MAP[appItem.riskLevel] || RISK_BADGE_MAP.INSUFFICIENT_EVIDENCE}`}>
                            {t.riskLevels[appItem.riskLevel]}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-xs text-slate-700">
                          {appItem.matchScore !== null && appItem.matchScore !== undefined ? `${appItem.matchScore}%` : '—'}
                        </td>
                        <td className="py-3 px-2">
                          <select
                            value={appItem.status}
                            onChange={(e) => handleUpdateStatus(appItem.id, e.target.value)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs bg-white"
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
        )}

        {/* TAB 4: BEHIND THE SCREEN (AGENT TRACE & METRICS) */}
        {tab === 'trace' && (
          <div className="space-y-5">
            <div className="card p-6">
              <h1 className="text-xl font-bold text-slate-900">{t.traceTitle}</h1>
              <p className="text-xs text-slate-500 mt-1">{t.traceSub}</p>

              {metricsData.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-4">
                  {[
                    [t.metricsLabels.runs, metricsData.metrics.totalRuns],
                    [t.metricsLabels.scams, metricsData.metrics.scamsBlocked],
                    [t.metricsLabels.injections, metricsData.metrics.injectionsCaught],
                    [t.metricsLabels.insufficient, metricsData.metrics.insufficientEvidenceCount],
                    [t.metricsLabels.duplicates, metricsData.metrics.duplicateSubmitsPrevented],
                    [t.metricsLabels.avgMs, `${metricsData.metrics.avgDurationMs} ms`],
                    [t.metricsLabels.avgCost, `$${metricsData.metrics.avgCostUsd.toFixed(4)}`],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <div className="text-[11px] text-slate-500">{lbl}</div>
                      <div dir="ltr" className="text-lg font-extrabold text-slate-900 mt-0.5 text-start">{val}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-6">
              <h2 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-600" />
                {t.safeguardsTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {t.safeguards.map(([title, desc]) => (
                  <div key={title} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                    <div className="font-bold text-emerald-900">{title}</div>
                    <div className="text-emerald-800 mt-0.5">{desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card p-6 space-y-4">
              {metricsData.traces.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">{t.emptyTrace}</p>
              ) : (
                metricsData.traces.map((tr) => (
                  <div key={tr.runId} className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${RISK_BADGE_MAP[tr.riskLevel] || RISK_BADGE_MAP.INSUFFICIENT_EVIDENCE}`}>
                          {t.riskLevels[tr.riskLevel]}
                        </span>
                        <span className="font-bold text-sm text-slate-900">{tr.title}</span>
                        <span className="text-xs text-slate-500">— {tr.company}</span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        Turns: {tr.executionMeta.turnsUsed}/{tr.executionMeta.maxTurns} · {tr.executionMeta.durationMs}ms · {tr.executionMeta.mode}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {tr.trace.map((step) => (
                        <div key={step.turn} className="flex items-start gap-2 text-xs bg-white rounded-lg p-2 border border-slate-200">
                          <span className="font-mono font-bold text-indigo-700 shrink-0">#{step.turn}</span>
                          <code className="font-semibold text-slate-800 shrink-0">{step.tool}</code>
                          <span className="text-slate-600">{step.summary}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 text-center text-xs text-slate-500">
        {t.brand} — {t.tagline} · {t.honestBadge}
      </footer>
    </div>
  );
}
