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
} from 'lucide-react';
import { TEXT } from './i18n.js';
import AnalysisView from './components/AnalysisView.jsx';

const RISK_PILL = {
  LOW: 'sk-pill-low',
  MEDIUM: 'sk-pill-medium',
  HIGH: 'sk-pill-high',
  INSUFFICIENT_EVIDENCE: 'sk-pill-unknown',
};

const RISK_PEARL = {
  LOW: 'sk-pearl sk-pearl-matcha',
  MEDIUM: 'sk-pearl sk-pearl-matcha',
  HIGH: 'sk-pearl sk-pearl-wine',
  INSUFFICIENT_EVIDENCE: 'sk-pearl sk-pearl-plum',
};

const SCENARIO_PEARL = {
  emerald: 'sk-pearl sk-pearl-matcha',
  rose: 'sk-pearl sk-pearl-wine',
  amber: 'sk-pearl sk-pearl-matcha',
  purple: 'sk-pearl sk-pearl-plum',
};

/* Pure typographic luxury wordmark in exact #2E1A2B + #B9C44A palette */
function Wordmark({ size = 'text-[27px]' }) {
  return (
    <span className={`font-wordmark ${size} font-semibold leading-none tracking-[-0.015em] select-none`} dir="ltr">
      <span className="text-[#2E1A2B]">JobGuard</span>{' '}
      <span className="text-[#B9C44A]">AI</span>
    </span>
  );
}

export default function App() {
  const [lang, setLang] = useState('en');
  const [tab, setTab] = useState('discover');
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

  async function handleSearchJobs(e) {
    e?.preventDefault();
    setSearching(true);
    setJobsError('');
    try {
      const res = await fetch(`/api/jobs?q=${encodeURIComponent(searchQuery)}&limit=6`);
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

  return (
    <div className="min-h-screen flex flex-col">
      {/* Warm Porcelain Elevated Header + Pure Typographic Wordmark */}
      <header className="sticky top-0 z-30 bg-[#F3EFE6]/92 backdrop-blur-md border-b border-[#2E1A2B]/10 shadow-[0_10px_24px_-18px_rgba(46,26,43,0.32)]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={() => { setTab('discover'); setReport(null); }}
            className="flex flex-col items-start text-start cursor-pointer"
          >
            <Wordmark />
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#5B2A4E]/80 mt-1.5 font-medium">{t.tagline}</span>
          </button>

          <div className="flex items-center gap-2.5">
            {health && (
              <span className="hidden md:inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1 rounded-full sk-pill-unknown">
                <span className={`sk-pearl ${health.mode === 'live_ai' ? 'sk-pearl-matcha' : 'sk-pearl-plum'}`} />
                {health.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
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

        {/* Softly Recessed Tactile Tab Track */}
        <div className="max-w-6xl mx-auto px-6 pb-3.5">
          <nav className="sk-lux-inset p-1 inline-flex gap-1 overflow-x-auto max-w-full">
            {navItems.map(({ id, label }) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  if (id === 'tracker') refreshTracker();
                  if (id === 'trace') refreshMetrics();
                }}
                className={`px-4 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  tab === id
                    ? 'sk-lux-tab-active'
                    : 'text-[#5B2A4E] hover:bg-[#F3EFE6]/70'
                }`}
              >
                <span className="lux-micro">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      {toast && (
        <div className="max-w-6xl mx-auto px-6 mt-5 w-full">
          <div className="sk-lux-matcha-tray px-4 py-2.5 text-xs font-medium flex items-center gap-2">
            <Check strokeWidth={1.5} className="w-3.5 h-3.5" />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto px-6 py-8 w-full space-y-8">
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
                {/* Velvet Plum Embossed Hero Console */}
                <section className="sk-lux-hero p-8 sm:p-11">
                  <span className="inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1 rounded-full bg-[#2E1A2B]/65 text-[#DDE5A0] border border-[#DDE5A0]/25 shadow-inner">
                    <span className="sk-pearl sk-pearl-matcha" />
                    <span className="lux-micro">{t.heroKicker}</span>
                  </span>
                  <h1 className="font-wordmark text-3xl sm:text-5xl font-medium mt-5 leading-[1.14] max-w-2xl text-[#F3EFE6]">
                    {t.heroTitle}
                  </h1>
                  <p className="text-sm text-[#DDE5A0]/88 mt-3.5 max-w-2xl leading-relaxed font-light">
                    {t.heroSub}
                  </p>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <label className="sk-lux-btn-matcha inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer">
                      {uploadingCv ? (
                        <Loader2 strokeWidth={1.25} className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileUp strokeWidth={1.25} className="w-3.5 h-3.5" />
                      )}
                      <span>{uploadingCv ? t.uploadingCv : t.uploadCvBtn}</span>
                      <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                    </label>
                    {!cvText && sampleCv && (
                      <button
                        onClick={() => handleSaveProfile(sampleCv.text)}
                        className="sk-lux-btn-hero-out inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium cursor-pointer"
                      >
                        <span>{t.loadSampleCv}</span>
                      </button>
                    )}
                  </div>
                </section>

                {/* Curated Matches for Your Profile */}
                <section className="sk-lux-card p-6 sm:p-7 space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="lux-micro text-[#5B2A4E] flex items-center gap-2">
                        <span className="sk-pearl sk-pearl-matcha" />
                        {t.recommendedTitle}
                      </p>
                      <p className="text-xs text-[#5B2A4E]/80 mt-1">
                        {t.recommendedSub}
                        {recsMeta.keywords?.length > 0 && ` — ${recsMeta.keywords.join(', ')}`}
                      </p>
                    </div>
                    {cvText && (
                      <button
                        disabled={loadingRecs}
                        onClick={fetchRecommendations}
                        className="sk-lux-btn-cream inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <RefreshCw strokeWidth={1.25} className={`w-3.5 h-3.5 text-[#5B2A4E] ${loadingRecs ? 'animate-spin' : ''}`} />
                        <span>{loadingRecs ? t.loadingRecs : t.refreshRecs}</span>
                      </button>
                    )}
                  </div>

                  <hr className="sk-groove" />

                  {!cvText ? (
                    <div className="sk-lux-inset p-7 text-center text-xs text-[#5B2A4E]">
                      {t.noRecsYet}
                    </div>
                  ) : loadingRecs ? (
                    <div className="flex items-center gap-2 text-xs text-[#5B2A4E] py-4">
                      <Loader2 strokeWidth={1.25} className="w-4 h-4 animate-spin text-[#5B2A4E]" />
                      {t.loadingRecs}
                    </div>
                  ) : recsMeta.error ? (
                    <p className="text-xs sk-pill-high p-3.5 rounded-xl">{recsMeta.error}</p>
                  ) : recs.length === 0 ? (
                    <p className="sk-lux-inset text-xs text-[#5B2A4E] p-4">{t.noJobsFound}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {recs.map((job) => (
                        <article key={job.id} className="sk-lux-tile p-5 flex flex-col justify-between gap-4">
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${RISK_PILL[job.preRisk] || RISK_PILL.LOW}`}>
                                <span className={RISK_PEARL[job.preRisk] || RISK_PEARL.LOW} />
                                {t.riskLevels[job.preRisk]}
                              </span>
                              <span className="font-wordmark text-xl font-semibold text-[#2E1A2B]">
                                {job.matchScore}%
                              </span>
                            </div>
                            <div>
                              <h3 className="font-wordmark text-xl font-semibold text-[#2E1A2B] leading-snug line-clamp-2">
                                {job.title}
                              </h3>
                              <p className="text-xs text-[#5B2A4E] mt-1">
                                {job.company} · {job.location}
                              </p>
                            </div>
                            {job.matchedSkills?.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {job.matchedSkills.slice(0, 4).map((s) => (
                                  <span key={s} className="text-[11px] font-medium px-2 py-0.5 rounded-full sk-pill-low">
                                    {s}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            disabled={analyzing}
                            onClick={() => runScan(job)}
                            className="sk-lux-btn-plum w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium cursor-pointer"
                          >
                            <span>{t.analyzeBtn}</span>
                            <ArrowUpRight strokeWidth={1.25} className="w-3.5 h-3.5 text-[#DDE5A0] rtl:-scale-x-100" />
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                {/* Tactile Refined Demo Scenarios */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="lux-micro text-[#5B2A4E]">{t.quickScenarios}</p>
                    <span className="text-[11px] text-[#5B2A4E]/80 sk-pill-unknown px-2.5 py-0.5 rounded-full">{t.demoLabel}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {demoScenarios.map((sc, idx) => (
                      <button
                        key={sc.id}
                        disabled={analyzing}
                        onClick={() => runScan(sc)}
                        className="sk-lux-tile hover:-translate-y-0.5 text-start p-5 cursor-pointer flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-wordmark text-xl text-[#5B2A4E]">0{idx + 1}</span>
                            <span className={SCENARIO_PEARL[sc.tone] || 'sk-pearl sk-pearl-matcha'} />
                          </div>
                          <div className="font-semibold text-sm text-[#2E1A2B]">
                            {lang === 'ar' ? sc.labelAr : sc.labelEn}
                          </div>
                          <div className="text-xs text-[#5B2A4E]/80 truncate">{sc.company}</div>
                        </div>
                        <div className="text-[11px] text-[#5B2A4E] pt-2.5 border-t border-[#2E1A2B]/8 flex items-center justify-between">
                          <span>{lang === 'ar' ? sc.badgeAr : sc.badgeEn}</span>
                          <ArrowUpRight strokeWidth={1.25} className="w-3.5 h-3.5 rtl:-scale-x-100" />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {analyzing && (
              <div className="sk-lux-matcha-tray p-4 flex items-center gap-3 text-xs font-semibold">
                <Loader2 strokeWidth={1.25} className="w-4 h-4 animate-spin text-[#2E1A2B]" />
                {t.analyzing}
              </div>
            )}
            {analyzeError && (
              <div className="sk-pill-high p-4 text-xs rounded-xl">{analyzeError}</div>
            )}

            {/* Two Columns: Live Search + Manual Inspection */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <section className="sk-lux-card p-6 space-y-4">
                <div>
                  <p className="lux-micro text-[#5B2A4E]">{t.searchTitle}</p>
                  {jobsSource && <p className="text-[11px] text-[#5B2A4E]/75 mt-1">{jobsSource}</p>}
                </div>
                <form onSubmit={handleSearchJobs} className="flex gap-2.5">
                  <div className="relative flex-1">
                    <Search strokeWidth={1.25} className="w-3.5 h-3.5 text-[#5B2A4E]/70 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                    className="sk-lux-btn-plum px-5 py-2 text-xs font-medium cursor-pointer"
                  >
                    {searching ? t.searching : t.searchBtn}
                  </button>
                </form>

                {jobsError && <p className="text-xs sk-pill-high p-3 rounded-xl">{jobsError}</p>}

                {jobs.length > 0 && (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
                    {jobs.map((job) => (
                      <div key={job.id} className="sk-lux-inset p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#2E1A2B] truncate">{job.title}</h3>
                          <p className="text-xs text-[#5B2A4E] truncate mt-0.5">
                            {job.company} · {job.location}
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
                    ))}
                  </div>
                )}
                {jobs.length === 0 && !searching && jobsSource && !jobsError && (
                  <p className="sk-lux-inset text-xs text-[#5B2A4E] p-3">{t.noJobsFound}</p>
                )}
              </section>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runScan({ ...manual, isSimulated: false });
                }}
                className="sk-lux-card p-6 space-y-3.5"
              >
                <p className="lux-micro text-[#5B2A4E]">{t.pasteTitle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <button
                  type="submit"
                  disabled={analyzing}
                  className="sk-lux-btn-matcha w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <span>{analyzing ? t.analyzing : t.runScan}</span>
                  <ArrowUpRight strokeWidth={1.25} className="w-3.5 h-3.5 rtl:-scale-x-100" />
                </button>
              </form>
            </div>
          </>
        )}

        {/* TAB 2: DOSSIER & CV */}
        {tab === 'profile' && (
          <section className="sk-lux-card p-7 sm:p-8 max-w-3xl space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="lux-micro text-[#5B2A4E]">{t.nav.profile}</p>
                <h1 className="font-wordmark text-3xl font-semibold text-[#2E1A2B] mt-1">{t.profileTitle}</h1>
                <p className="text-xs text-[#5B2A4E]/80 mt-1">{t.profileSub}</p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <label className="sk-lux-btn-matcha inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer">
                  {uploadingCv ? (
                    <Loader2 strokeWidth={1.25} className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileUp strokeWidth={1.25} className="w-3.5 h-3.5" />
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
            <p className="sk-lux-inset text-xs text-[#5B2A4E] p-3.5">{t.privacyNote}</p>
          </section>
        )}

        {/* TAB 3: APPLICATION LEDGER */}
        {tab === 'tracker' && (
          <section className="sk-lux-card p-7 space-y-4">
            <div>
              <p className="lux-micro text-[#5B2A4E]">{t.nav.tracker}</p>
              <h1 className="font-wordmark text-3xl font-semibold text-[#2E1A2B] mt-1">{t.trackerTitle}</h1>
              <p className="text-xs text-[#5B2A4E]/80 mt-1">{t.trackerSub}</p>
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
                    <tr className="border-b border-[#2E1A2B]/10 text-[#5B2A4E]">
                      {t.trackerCols.map((col) => (
                        <th key={col} className="py-3 px-2 text-start lux-micro font-medium">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2E1A2B]/8">
                    {applications.map((appItem) => (
                      <tr key={appItem.id}>
                        <td className="py-3.5 px-2">
                          <div className="font-semibold text-[#2E1A2B]">{appItem.title}</div>
                          <div className="text-xs text-[#5B2A4E]">{appItem.company}</div>
                        </td>
                        <td className="py-3.5 px-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${RISK_PILL[appItem.riskLevel] || RISK_PILL.INSUFFICIENT_EVIDENCE}`}>
                            <span className={RISK_PEARL[appItem.riskLevel] || RISK_PEARL.INSUFFICIENT_EVIDENCE} />
                            {t.riskLevels[appItem.riskLevel]}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 font-wordmark text-lg text-[#2E1A2B]">
                          {appItem.matchScore !== null && appItem.matchScore !== undefined ? `${appItem.matchScore}%` : '—'}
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

        {/* TAB 4: AUDIT TRAIL & TELEMETRY */}
        {tab === 'trace' && (
          <div className="space-y-6">
            <section className="sk-lux-hero p-7">
              <p className="lux-micro text-[#DDE5A0]">{t.nav.trace}</p>
              <h1 className="font-wordmark text-3xl font-semibold text-[#F3EFE6] mt-1">{t.traceTitle}</h1>
              <p className="text-xs text-[#DDE5A0]/82 mt-1">{t.traceSub}</p>

              {metricsData.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-6 pt-5 border-t border-[#DDE5A0]/18">
                  {[
                    [t.metricsLabels.runs, metricsData.metrics.totalRuns],
                    [t.metricsLabels.scams, metricsData.metrics.scamsBlocked],
                    [t.metricsLabels.injections, metricsData.metrics.injectionsCaught],
                    [t.metricsLabels.insufficient, metricsData.metrics.insufficientEvidenceCount],
                    [t.metricsLabels.duplicates, metricsData.metrics.duplicateSubmitsPrevented],
                    [t.metricsLabels.avgMs, `${metricsData.metrics.avgDurationMs} ms`],
                    [t.metricsLabels.avgCost, `$${metricsData.metrics.avgCostUsd.toFixed(4)}`],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-xl bg-[#2E1A2B]/60 border border-[#F3EFE6]/12 p-3 shadow-inner">
                      <div className="text-[11px] text-[#DDE5A0]/82">{lbl}</div>
                      <div dir="ltr" className="font-wordmark text-2xl font-medium text-[#F3EFE6] mt-0.5 text-start">{val}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="sk-lux-card p-7">
              <p className="lux-micro text-[#5B2A4E] mb-4 flex items-center gap-2">
                <Lock strokeWidth={1.25} className="w-3.5 h-3.5" />
                {t.safeguardsTitle}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {t.safeguards.map(([title, desc]) => (
                  <div key={title} className="sk-lux-matcha-tray p-4">
                    <div className="text-xs font-semibold text-[#2E1A2B] flex items-center gap-2">
                      <span className="sk-pearl sk-pearl-matcha" />
                      {title}
                    </div>
                    <div className="text-xs text-[#2E1A2B]/80 mt-1 leading-relaxed">{desc}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="sk-lux-card p-7 space-y-4">
              {metricsData.traces.length === 0 ? (
                <p className="sk-lux-inset text-xs text-[#5B2A4E] text-center py-8">{t.emptyTrace}</p>
              ) : (
                metricsData.traces.map((tr) => (
                  <div key={tr.runId} className="sk-lux-tile p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${RISK_PILL[tr.riskLevel] || RISK_PILL.INSUFFICIENT_EVIDENCE}`}>
                          <span className={RISK_PEARL[tr.riskLevel] || RISK_PEARL.INSUFFICIENT_EVIDENCE} />
                          {t.riskLevels[tr.riskLevel]}
                        </span>
                        <span className="font-wordmark text-lg font-semibold text-[#2E1A2B]">{tr.title}</span>
                        <span className="text-xs text-[#5B2A4E]">— {tr.company}</span>
                      </div>
                      <span dir="ltr" className="text-[11px] font-mono text-[#5B2A4E]">
                        {tr.executionMeta.turnsUsed}/{tr.executionMeta.maxTurns} turns · {tr.executionMeta.durationMs}ms · {tr.executionMeta.mode}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {tr.trace.map((step) => (
                        <div key={step.turn} className="sk-lux-inset flex items-start gap-2.5 text-xs p-2.5">
                          <span className="font-mono font-semibold text-[#5B2A4E] shrink-0">0{step.turn}</span>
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

      <footer className="border-t border-[#2E1A2B]/10 bg-[#EFE9DC] py-6 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <Wordmark size="text-xl" />
          <p className="text-[11px] text-[#5B2A4E]">{t.honestBadge}</p>
        </div>
      </footer>
    </div>
  );
}
