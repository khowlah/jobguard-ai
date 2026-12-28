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
  Lock,
  CheckCircle2,
  Loader2,
  Zap,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { TEXT } from './i18n.js';
import AnalysisView from './components/AnalysisView.jsx';

const RISK_BADGE_MAP = {
  LOW: 'sk-pill-matcha',
  MEDIUM: 'sk-pill-olive-warn',
  HIGH: 'sk-pill-danger',
  INSUFFICIENT_EVIDENCE: 'sk-pill-cream',
};

const SCENARIO_LED = {
  emerald: 'sk-led sk-led-matcha',
  rose: 'sk-led sk-led-danger',
  amber: 'sk-led sk-led-matcha',
  purple: 'sk-led sk-led-plum',
};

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
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { error: raw.slice(0, 140) };
      }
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
      const res = await fetch('/api/agent/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, cvText }),
      });
      const raw = await res.text();
      let data = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = { error: raw.slice(0, 160) || `HTTP ${res.status}` };
      }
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
    <div className="min-h-screen flex flex-col">
      {/* Tactile Raised Header */}
      <header className="sticky top-0 z-30 bg-[#F3EFE6]/92 backdrop-blur-md border-b border-[#D4C9B2] shadow-[0_6px_18px_-12px_rgba(46,26,43,0.35)]">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="sk-logo-plate w-11 h-11 rounded-2xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-[#B9C44A]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-[#2E1A2B] tracking-tight text-lg leading-none">{t.brand}</span>
                {health && (
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full sk-pill-cream">
                    <span className={`sk-led ${health.mode === 'live_ai' ? 'sk-led-matcha' : 'sk-led-plum'}`} />
                    {health.mode === 'live_ai' ? t.liveMode : t.fallbackMode}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#5B2A4E] font-medium hidden sm:block mt-0.5">{t.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
              className="sk-btn-cream inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#5B2A4E]" />
              {lang === 'en' ? 'العربية' : 'EN'}
            </button>
            <button
              onClick={handleDeleteAll}
              className="sk-btn-danger inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.deleteData}</span>
            </button>
          </div>
        </div>

        {/* Physical Recessed Tab Rail */}
        <div className="max-w-6xl mx-auto px-4 pb-3">
          <nav className="sk-inset p-1.5 inline-flex gap-1 overflow-x-auto max-w-full">
            {navItems.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => {
                  setTab(id);
                  if (id === 'tracker') refreshTracker();
                  if (id === 'trace') refreshMetrics();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  tab === id ? 'sk-tab-active' : 'text-[#5B2A4E] hover:bg-[#F3EFE6]/70'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {toast && (
        <div className="max-w-6xl mx-auto px-4 mt-4 w-full">
          <div className="sk-matcha-well px-4 py-2.5 text-sm font-bold flex items-center gap-2">
            <span className="sk-led sk-led-matcha" />
            {toast}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto px-4 py-6 w-full space-y-6">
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
                {/* Embossed Deep Plum Hero Console */}
                <section className="sk-plum-panel p-6 sm:p-8">
                  <span className="inline-flex items-center gap-2 text-[11px] font-bold px-3 py-1 rounded-full bg-[#2E1A2B]/80 text-[#DDE5A0] border border-[#B9C44A]/40 shadow-inner">
                    <span className="sk-led sk-led-matcha" />
                    {t.honestBadge}
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold mt-4 tracking-tight max-w-2xl text-[#F3EFE6]">
                    {t.heroTitle}
                  </h1>
                  <p className="text-sm text-[#DDE5A0]/90 mt-2.5 max-w-2xl leading-relaxed">{t.heroSub}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <label className="sk-btn-matcha inline-flex items-center gap-2 px-5 py-2.5 text-xs font-extrabold cursor-pointer">
                      {uploadingCv ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                      {uploadingCv ? t.uploadingCv : t.uploadCvBtn}
                      <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                    </label>
                    {!cvText && sampleCv && (
                      <button
                        onClick={() => handleSaveProfile(sampleCv.text)}
                        className="sk-btn-cream inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#5B2A4E]" />
                        {t.loadSampleCv}
                      </button>
                    )}
                  </div>
                </section>

                {/* Auto-Recommended Jobs Matched to Your CV */}
                <section className="sk-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-[#2E1A2B] flex items-center gap-2">
                        <span className="sk-led sk-led-matcha" />
                        {t.recommendedTitle}
                      </h2>
                      <p className="text-xs text-[#5B2A4E] mt-0.5">
                        {t.recommendedSub}
                        {recsMeta.keywords?.length > 0 && ` (${recsMeta.keywords.join(', ')})`}
                      </p>
                    </div>
                    {cvText && (
                      <button
                        disabled={loadingRecs}
                        onClick={fetchRecommendations}
                        className="sk-btn-cream inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 text-[#5B2A4E] ${loadingRecs ? 'animate-spin' : ''}`} />
                        {loadingRecs ? t.loadingRecs : t.refreshRecs}
                      </button>
                    )}
                  </div>

                  <hr className="sk-groove" />

                  {!cvText ? (
                    <div className="sk-inset p-6 text-center text-xs font-semibold text-[#5B2A4E]">
                      {t.noRecsYet}
                    </div>
                  ) : loadingRecs ? (
                    <div className="flex items-center gap-2 text-xs font-bold text-[#5B2A4E] py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t.loadingRecs}
                    </div>
                  ) : recsMeta.error ? (
                    <p className="text-xs font-semibold text-[#5F1B33] bg-[#F6E9EE] border border-[#D4AEBC] rounded-xl p-3">
                      {recsMeta.error}
                    </p>
                  ) : recs.length === 0 ? (
                    <p className="sk-inset text-xs text-[#5B2A4E] p-3">{t.noJobsFound}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {recs.map((job) => (
                        <div key={job.id} className="sk-tile p-4 flex flex-col justify-between gap-3">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full sk-pill-plum">
                                {job.matchScore}% Match
                              </span>
                              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${RISK_BADGE_MAP[job.preRisk] || RISK_BADGE_MAP.LOW}`}>
                                {t.preRiskLabel}: {t.riskLevels[job.preRisk]}
                              </span>
                            </div>
                            <h3 className="text-sm font-extrabold text-[#2E1A2B] line-clamp-2">{job.title}</h3>
                            <p className="text-xs font-medium text-[#5B2A4E]">{job.company} • {job.location}</p>
                            {job.matchedSkills?.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {job.matchedSkills.slice(0, 4).map((s) => (
                                  <span key={s} className="text-[10px] font-bold px-2 py-0.5 rounded-full sk-pill-matcha">
                                    {s}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            disabled={analyzing}
                            onClick={() => runScan(job)}
                            className="sk-btn-plum w-full px-3 py-2 text-xs font-bold cursor-pointer"
                          >
                            {t.analyzeBtn}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Tactile 1-Click Demo Keycaps */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold text-[#2E1A2B] flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#5B2A4E]" />
                      {t.quickScenarios}
                    </h2>
                    <span className="text-[11px] font-bold sk-pill-cream px-2.5 py-0.5 rounded-full">{t.demoLabel}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {demoScenarios.map((sc) => (
                      <button
                        key={sc.id}
                        disabled={analyzing}
                        onClick={() => runScan(sc)}
                        className="sk-btn-cream text-start p-4 cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#5B2A4E]">
                          <span className={SCENARIO_LED[sc.tone] || 'sk-led sk-led-matcha'} />
                          {lang === 'ar' ? sc.badgeAr : sc.badgeEn}
                        </div>
                        <div className="font-extrabold text-sm text-[#2E1A2B]">
                          {lang === 'ar' ? sc.labelAr : sc.labelEn}
                        </div>
                        <div className="text-xs text-[#5B2A4E]/80 truncate">{sc.company}</div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {analyzing && (
              <div className="sk-matcha-well p-4 flex items-center gap-3 text-sm font-extrabold">
                <Loader2 className="w-5 h-5 animate-spin text-[#2E1A2B]" />
                {t.analyzing}
              </div>
            )}
            {analyzeError && (
              <div className="rounded-xl bg-[#F6E9EE] border border-[#C98DA2] p-4 text-sm font-semibold text-[#5F1B33]">
                {analyzeError}
              </div>
            )}

            {/* Two columns: Live Search + Manual Inspection */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="sk-card p-5 space-y-4">
                <div>
                  <h2 className="font-extrabold text-[#2E1A2B] text-base flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#5B2A4E]" />
                    {t.searchTitle}
                  </h2>
                  {jobsSource && <p className="text-[11px] text-[#5B2A4E] mt-0.5">{jobsSource}</p>}
                </div>
                <form onSubmit={handleSearchJobs} className="flex gap-2.5">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="sk-input flex-1 px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    className="sk-btn-plum px-5 py-2 text-sm font-bold cursor-pointer"
                  >
                    {searching ? t.searching : t.searchBtn}
                  </button>
                </form>

                {jobsError && (
                  <p className="text-xs font-semibold text-[#5F1B33] bg-[#F6E9EE] border border-[#D4AEBC] rounded-xl p-3">
                    {jobsError}
                  </p>
                )}

                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {jobs.length === 0 && !searching && jobsSource && !jobsError && (
                    <p className="sk-inset text-xs text-[#5B2A4E] p-3">{t.noJobsFound}</p>
                  )}
                  {jobs.map((job) => (
                    <div key={job.id} className="sk-tile p-3.5 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-[#2E1A2B] truncate">{job.title}</h3>
                          <p className="text-xs text-[#5B2A4E]">
                            {job.company} • {job.location}
                          </p>
                        </div>
                        {job.url && (
                          <a href={job.url} target="_blank" rel="noreferrer" className="sk-btn-cream p-1.5">
                            <ExternalLink className="w-3.5 h-3.5 text-[#5B2A4E]" />
                          </a>
                        )}
                      </div>
                      <button
                        disabled={analyzing}
                        onClick={() => runScan(job)}
                        className="sk-btn-matcha self-start px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
                      >
                        {t.analyzeBtn}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runScan({ ...manual, isSimulated: false });
                }}
                className="sk-card p-5 space-y-3"
              >
                <h2 className="font-extrabold text-[#2E1A2B] text-base flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#5B2A4E]" />
                  {t.pasteTitle}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.companyLabel}</label>
                    <input
                      value={manual.company}
                      onChange={(e) => setManual({ ...manual, company: e.target.value })}
                      className="sk-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.roleLabel}</label>
                    <input
                      value={manual.title}
                      onChange={(e) => setManual({ ...manual, title: e.target.value })}
                      className="sk-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.urlLabel}</label>
                    <input
                      value={manual.url}
                      onChange={(e) => setManual({ ...manual, url: e.target.value })}
                      placeholder="https://..."
                      className="sk-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.emailLabel}</label>
                    <input
                      value={manual.contactEmail}
                      onChange={(e) => setManual({ ...manual, contactEmail: e.target.value })}
                      placeholder="careers@company.com"
                      className="sk-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.descLabel}</label>
                  <textarea
                    required
                    rows={5}
                    value={manual.description}
                    onChange={(e) => setManual({ ...manual, description: e.target.value })}
                    placeholder={t.descPlaceholder}
                    className="sk-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={analyzing}
                  className="sk-btn-matcha w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-extrabold cursor-pointer"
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
          <div className="sk-card p-6 max-w-3xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-extrabold text-[#2E1A2B]">{t.profileTitle}</h1>
                <p className="text-xs text-[#5B2A4E] mt-1">{t.profileSub}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sk-btn-matcha inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold cursor-pointer">
                  {uploadingCv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploadingCv ? t.uploadingCv : t.uploadCvBtn}
                  <input type="file" accept=".pdf,.txt,.md" onChange={handleUploadCvFile} className="hidden" />
                </label>
                {sampleCv && (
                  <button
                    onClick={() => handleSaveProfile(sampleCv.text)}
                    className="sk-btn-cream px-3.5 py-2 text-xs font-bold cursor-pointer"
                  >
                    {t.loadSampleCv}
                  </button>
                )}
              </div>
            </div>

            <hr className="sk-groove" />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.targetRole}</label>
                <input
                  value={preferences.targetRole}
                  onChange={(e) => setPreferences({ ...preferences, targetRole: e.target.value })}
                  className="sk-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.prefLocation}</label>
                <input
                  value={preferences.location}
                  onChange={(e) => setPreferences({ ...preferences, location: e.target.value })}
                  className="sk-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5B2A4E] mb-1">{t.minSalary}</label>
                <input
                  value={preferences.minSalary}
                  onChange={(e) => setPreferences({ ...preferences, minSalary: e.target.value })}
                  placeholder="$1,500 / mo"
                  className="sk-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2E1A2B] cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.remoteOnly}
                onChange={(e) => setPreferences({ ...preferences, remoteOnly: e.target.checked })}
                className="accent-[#5B2A4E]"
              />
              <span>{t.remoteOnly}</span>
            </label>

            <div>
              <label className="block text-xs font-bold text-[#2E1A2B] mb-1">{t.cvLabel}</label>
              <textarea
                rows={10}
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                placeholder="Paste your CV skills, experience, and education…"
                className="sk-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="flex items-center gap-3">
              <button onClick={() => handleSaveProfile()} className="sk-btn-plum px-5 py-2.5 text-sm font-bold cursor-pointer">
                {t.saveProfile}
              </button>
              {profileSavedMsg && (
                <span className="text-xs font-bold text-[#2E1A2B] sk-matcha-well px-3 py-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {profileSavedMsg}
                </span>
              )}
            </div>
            <p className="sk-inset text-xs text-[#5B2A4E] p-3.5">{t.privacyNote}</p>
          </div>
        )}

        {/* TAB 3: APPLICATION TRACKER */}
        {tab === 'tracker' && (
          <div className="sk-card p-6 space-y-4">
            <div>
              <h1 className="text-xl font-extrabold text-[#2E1A2B]">{t.trackerTitle}</h1>
              <p className="text-xs text-[#5B2A4E] mt-1">{t.trackerSub}</p>
            </div>
            <hr className="sk-groove" />
            {applications.length === 0 ? (
              <div className="sk-inset p-8 text-center text-sm font-semibold text-[#5B2A4E]">
                {t.emptyTracker}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#CFC4AD] text-xs font-bold text-[#5B2A4E]">
                      {t.trackerCols.map((col) => (
                        <th key={col} className="py-2.5 px-2 text-start">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DFD6C3]">
                    {applications.map((appItem) => (
                      <tr key={appItem.id}>
                        <td className="py-3 px-2">
                          <div className="font-extrabold text-[#2E1A2B]">{appItem.title}</div>
                          <div className="text-xs text-[#5B2A4E]">{appItem.company}</div>
                        </td>
                        <td className="py-3 px-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${RISK_BADGE_MAP[appItem.riskLevel] || RISK_BADGE_MAP.INSUFFICIENT_EVIDENCE}`}>
                            {t.riskLevels[appItem.riskLevel]}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-xs font-bold text-[#2E1A2B]">
                          {appItem.matchScore !== null && appItem.matchScore !== undefined ? `${appItem.matchScore}%` : '—'}
                        </td>
                        <td className="py-3 px-2">
                          <select
                            value={appItem.status}
                            onChange={(e) => handleUpdateStatus(appItem.id, e.target.value)}
                            className="sk-input px-2.5 py-1.5 text-xs font-semibold"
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

        {/* TAB 4: BEHIND THE SCREEN */}
        {tab === 'trace' && (
          <div className="space-y-5">
            <div className="sk-plum-panel p-6">
              <h1 className="text-xl font-extrabold text-[#F3EFE6]">{t.traceTitle}</h1>
              <p className="text-xs text-[#DDE5A0]/90 mt-1">{t.traceSub}</p>

              {metricsData.metrics && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-5">
                  {[
                    [t.metricsLabels.runs, metricsData.metrics.totalRuns],
                    [t.metricsLabels.scams, metricsData.metrics.scamsBlocked],
                    [t.metricsLabels.injections, metricsData.metrics.injectionsCaught],
                    [t.metricsLabels.insufficient, metricsData.metrics.insufficientEvidenceCount],
                    [t.metricsLabels.duplicates, metricsData.metrics.duplicateSubmitsPrevented],
                    [t.metricsLabels.avgMs, `${metricsData.metrics.avgDurationMs} ms`],
                    [t.metricsLabels.avgCost, `$${metricsData.metrics.avgCostUsd.toFixed(4)}`],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-xl bg-[#2E1A2B]/80 border border-[#F3EFE6]/15 p-3 shadow-inner">
                      <div className="text-[11px] text-[#DDE5A0]/80">{lbl}</div>
                      <div dir="ltr" className="text-lg font-extrabold text-[#F3EFE6] mt-0.5 text-start">{val}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sk-card p-6">
              <h2 className="font-extrabold text-[#2E1A2B] text-sm mb-3 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#5B2A4E]" />
                {t.safeguardsTitle}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {t.safeguards.map(([title, desc]) => (
                  <div key={title} className="sk-matcha-well p-3.5">
                    <div className="font-extrabold text-[#2E1A2B] flex items-center gap-1.5">
                      <span className="sk-led sk-led-matcha" />
                      {title}
                    </div>
                    <div className="text-[#2E1A2B]/85 mt-1">{desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sk-card p-6 space-y-4">
              {metricsData.traces.length === 0 ? (
                <p className="sk-inset text-sm font-semibold text-[#5B2A4E] text-center py-6">{t.emptyTrace}</p>
              ) : (
                metricsData.traces.map((tr) => (
                  <div key={tr.runId} className="sk-tile p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${RISK_BADGE_MAP[tr.riskLevel] || RISK_BADGE_MAP.INSUFFICIENT_EVIDENCE}`}>
                          {t.riskLevels[tr.riskLevel]}
                        </span>
                        <span className="font-extrabold text-sm text-[#2E1A2B]">{tr.title}</span>
                        <span className="text-xs text-[#5B2A4E]">— {tr.company}</span>
                      </div>
                      <span dir="ltr" className="text-[11px] font-mono text-[#5B2A4E] font-semibold">
                        Turns: {tr.executionMeta.turnsUsed}/{tr.executionMeta.maxTurns} · {tr.executionMeta.durationMs}ms · {tr.executionMeta.mode}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {tr.trace.map((step) => (
                        <div key={step.turn} className="sk-inset flex items-start gap-2 text-xs p-2.5">
                          <span className="font-mono font-extrabold text-[#5B2A4E] shrink-0">#{step.turn}</span>
                          <code className="font-bold text-[#2E1A2B] shrink-0">{step.tool}</code>
                          <span className="text-[#5B2A4E]">{step.summary}</span>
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

      <footer className="border-t border-[#D4C9B2] bg-[#EFE9DC] py-4 px-4 text-center text-xs font-semibold text-[#5B2A4E]">
        {t.brand} — {t.tagline} · {t.honestBadge}
      </footer>
    </div>
  );
}
