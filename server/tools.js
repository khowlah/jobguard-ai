import dns from 'node:dns/promises';

const ENABLE_LIVE_NET = process.env.ENABLE_LIVE_NETWORK_CHECKS !== 'false';

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com',
  'icloud.com', 'aol.com', 'yandex.com', 'protonmail.com', 'proton.me',
  'mail.ru', 'gmx.com', 'zoho.com',
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'tempmail.com', '10minutemail.com',
  'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'rb.gy', 'is.gd', 'cutt.ly',
  'shorturl.at', 'ow.ly', 'tiny.cc', 'goo.gl', 'buff.ly',
]);

const KNOWN_BRANDS = [
  { name: 'emirates', domain: 'emirates.com' },
  { name: 'google', domain: 'google.com' },
  { name: 'microsoft', domain: 'microsoft.com' },
  { name: 'amazon', domain: 'amazon.com' },
  { name: 'apple', domain: 'apple.com' },
  { name: 'meta', domain: 'meta.com' },
  { name: 'linkedin', domain: 'linkedin.com' },
  { name: 'gitlab', domain: 'gitlab.com' },
  { name: 'aramco', domain: 'aramco.com' },
  { name: 'adnoc', domain: 'adnoc.ae' },
  { name: 'etisalat', domain: 'eand.com' },
  { name: 'emaar', domain: 'emaar.com' },
  { name: 'careem', domain: 'careem.com' },
  { name: 'noon', domain: 'noon.com' },
  { name: 'stripe', domain: 'stripe.com' },
];

function withTimeout(promise, ms = 4000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function normalizeHost(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const u = rawUrl.startsWith('http') ? new URL(rawUrl) : new URL(`https://${rawUrl}`);
    return u.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function deLeet(str) {
  return str
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/@/g, 'a');
}

function rootDomain(host) {
  if (!host) return '';
  const parts = host.toLowerCase().split('.');
  if (parts.length <= 2) return host;
  // Handle common two-part ccTLDs like .co.uk / .com.ae
  const last2 = parts.slice(-2).join('.');
  if (/^(co|com|org|net|gov|edu)\.[a-z]{2}$/.test(last2) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return last2;
}

/** Tool 1 (Read-only): Search real live remote jobs from public APIs (no scraping/CAPTCHA!) */
export async function searchJobs({ query = '', limit = 8 } = {}) {
  if (!ENABLE_LIVE_NET) {
    return { source: 'disabled', status: 'unavailable', jobs: [], note: 'Live network checks disabled.' };
  }
  const q = String(query || '').trim();
  const safeLimit = Math.min(Math.max(Number(limit) || 8, 1), 15);
  const errors = [];

  // 1. Remotive public API
  try {
    const url = q
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=${safeLimit}`
      : `https://remotive.com/api/remote-jobs?limit=${safeLimit}`;
    const res = await withTimeout(fetch(url, { headers: { 'User-Agent': 'JobGuardAI-Demo/1.0' } }), 6000);
    if (res.ok) {
      const data = await res.json();
      const jobs = (data.jobs || []).slice(0, safeLimit).map((j) => ({
        id: `remotive_${j.id}`,
        source: 'Remotive (Live Public API)',
        title: j.title || '',
        company: j.company_name || '',
        location: j.candidate_required_location || 'Remote',
        salary: j.salary || 'Not specified',
        url: j.url || '',
        contactEmail: '',
        publishedAt: j.publication_date || '',
        description: String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2200),
        isSimulated: false,
      }));
      if (jobs.length > 0 || q) {
        return { source: 'Remotive API', status: 'ok', jobs };
      }
    } else {
      errors.push(`Remotive HTTP ${res.status}`);
    }
  } catch (err) {
    errors.push(`Remotive: ${err.message}`);
  }

  // 2. Arbeitnow public API fallback
  try {
    const res = await withTimeout(fetch('https://www.arbeitnow.com/api/job-board-api', {
      headers: { 'User-Agent': 'JobGuardAI-Demo/1.0' },
    }), 6000);
    if (res.ok) {
      const data = await res.json();
      const ql = q.toLowerCase();
      let list = data.data || [];
      if (ql) {
        list = list.filter((j) =>
          `${j.title} ${j.company_name} ${j.description}`.toLowerCase().includes(ql)
        );
      }
      const jobs = list.slice(0, safeLimit).map((j, idx) => ({
        id: `arbeitnow_${j.slug || idx}`,
        source: 'Arbeitnow (Live Public API)',
        title: j.title || '',
        company: j.company_name || '',
        location: j.location || (j.remote ? 'Remote' : 'Unspecified'),
        salary: 'Not specified',
        url: j.url || '',
        contactEmail: '',
        publishedAt: j.created_at ? new Date(j.created_at * 1000).toISOString().slice(0, 10) : '',
        description: String(j.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 2200),
        isSimulated: false,
      }));
      return { source: 'Arbeitnow API', status: 'ok', jobs };
    } else {
      errors.push(`Arbeitnow HTTP ${res.status}`);
    }
  } catch (err) {
    errors.push(`Arbeitnow: ${err.message}`);
  }

  return {
    source: 'Public Job APIs',
    status: 'failed',
    jobs: [],
    error: `Live job feeds temporarily unreachable (${errors.join('; ')}). You can paste any job listing directly or run the demo scenarios.`,
  };
}

/** Tool 2 (Read-only): Extract structured fields from untrusted job listing input */
export function parseJobListing(input = {}) {
  const description = String(input.description || '').slice(0, 10000);
  const urlMatch = description.match(/https?:\/\/[^\s)>"']+/i);
  const emailMatch = description.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const salaryMatch = description.match(/(?:\$|USD|AED|EUR|GBP)\s?\d[\d,]*(?:\s?[-–]\s?(?:\$|USD|AED|EUR|GBP)?\s?\d[\d,]*)?(?:\s?\/?\s?(?:mo|month|yr|year|hr|hour))?/i);

  const url = String(input.url || (urlMatch ? urlMatch[0] : '')).trim();
  const contactEmail = String(input.contactEmail || (emailMatch ? emailMatch[0] : '')).trim().toLowerCase();
  const company = String(input.company || '').trim();
  const title = String(input.title || '').trim();
  const salary = String(input.salary || (salaryMatch ? salaryMatch[0] : 'Not specified')).trim();
  const location = String(input.location || 'Not specified').trim();

  const urlHost = normalizeHost(url);
  const emailDomain = contactEmail.includes('@') ? contactEmail.split('@')[1].toLowerCase() : '';

  return {
    company,
    title,
    location,
    salary,
    url,
    urlHost,
    urlRoot: rootDomain(urlHost),
    contactEmail,
    emailDomain,
    emailRoot: rootDomain(emailDomain),
    descriptionLength: description.length,
    untrustedDataIsolated: true,
  };
}

/** Tool 3 (Read-only): Strictly passive domain, DNS (MX/SPF/DMARC), HTTPS & RDAP domain-age checks */
export async function verifyDomainAndSecurity(parsed) {
  const checks = [];
  const findings = {
    emailStatus: 'unverified',
    domainChecked: '',
    dns: null,
    rdap: null,
    https: null,
    typosquatMatch: null,
    shortenerDetected: false,
    scorePenalty: 0,
    scoreBonus: 0,
  };

  // Determine primary domain to inspect passively
  const emailDomain = parsed.emailDomain;
  const urlHost = parsed.urlHost;
  const checkDomain =
    urlHost && !URL_SHORTENERS.has(urlHost)
      ? rootDomain(urlHost)
      : emailDomain && !FREE_EMAIL_DOMAINS.has(emailDomain) && !DISPOSABLE_EMAIL_DOMAINS.has(emailDomain)
        ? rootDomain(emailDomain)
        : '';
  findings.domainChecked = checkDomain;

  // Check 1: Email provider vs company identity
  if (emailDomain) {
    if (DISPOSABLE_EMAIL_DOMAINS.has(emailDomain)) {
      findings.emailStatus = 'disposable';
      findings.scorePenalty += 35;
      checks.push({ id: 'email_domain', name: 'Contact Email Domain', status: 'fail', detail: `Uses disposable/temporary mail domain (${emailDomain}).` });
    } else if (FREE_EMAIL_DOMAINS.has(emailDomain)) {
      findings.emailStatus = 'free_provider';
      findings.scorePenalty += 28;
      checks.push({ id: 'email_domain', name: 'Contact Email Domain', status: 'warn', detail: `Uses free personal provider (${emailDomain}) rather than a corporate domain.` });
    } else if (urlHost && !URL_SHORTENERS.has(urlHost) && rootDomain(emailDomain) !== rootDomain(urlHost)) {
      findings.emailStatus = 'mismatch';
      findings.scorePenalty += 25;
      checks.push({ id: 'email_domain', name: 'Email ↔ Website Match', status: 'fail', detail: `Conflict: email domain (${emailDomain}) does not match posting URL domain (${rootDomain(urlHost)}).` });
    } else {
      findings.emailStatus = 'corporate';
      findings.scoreBonus += 10;
      checks.push({ id: 'email_domain', name: 'Contact Email Domain', status: 'pass', detail: `Corporate-style domain detected (${emailDomain}).` });
    }
  } else {
    checks.push({ id: 'email_domain', name: 'Contact Email Domain', status: 'unknown', detail: 'No recruiter email provided in listing (verify official portal before applying).' });
  }

  // Check 2: HTTPS / URL Shortener (strictly passive string check!)
  if (parsed.url) {
    const isHttps = parsed.url.toLowerCase().startsWith('https://');
    findings.https = isHttps;
    if (URL_SHORTENERS.has(urlHost)) {
      findings.shortenerDetected = true;
      findings.scorePenalty += 22;
      checks.push({ id: 'url_shortener', name: 'Link Transparency', status: 'fail', detail: `Shortened URL detected (${urlHost}) — hides final destination.` });
    } else {
      checks.push({
        id: 'https_tls',
        name: 'HTTPS Transport',
        status: isHttps ? 'pass' : 'warn',
        detail: isHttps
          ? 'Uses HTTPS (Note: HTTPS alone does NOT prove a job is legitimate).'
          : 'Uses unencrypted HTTP link.',
      });
      if (!isHttps) findings.scorePenalty += 12;
    }
  } else {
    checks.push({ id: 'https_tls', name: 'HTTPS / Application URL', status: 'unknown', detail: 'No official application URL provided.' });
  }

  // Check 3: Typosquatting / Brand Impersonation check (passive lexical check)
  const companyLower = (parsed.company || '').toLowerCase();
  const hostsToCheck = [urlHost, emailDomain].filter(Boolean);
  for (const h of hostsToCheck) {
    const root = rootDomain(h);
    const label = root.split('.')[0] || '';
    const normalizedLabel = deLeet(label);
    for (const brand of KNOWN_BRANDS) {
      if (root === brand.domain) continue;
      // Company claims brand name OR domain looks like brand with edit distance <= 2 or leetspeak
      const mentionsBrand = companyLower.includes(brand.name) || normalizedLabel.includes(brand.name);
      const closeTyposquat =
        normalizedLabel !== brand.name &&
        levenshtein(normalizedLabel, brand.name) > 0 &&
        levenshtein(normalizedLabel, brand.name) <= 2;
      const officialMismatch =
        companyLower.includes(brand.name) &&
        !URL_SHORTENERS.has(h) &&
        !FREE_EMAIL_DOMAINS.has(h) &&
        !DISPOSABLE_EMAIL_DOMAINS.has(h) &&
        root !== brand.domain;

      if (closeTyposquat || officialMismatch || (mentionsBrand && normalizedLabel !== label)) {
        findings.typosquatMatch = { suspect: root, brand: brand.name, officialDomain: brand.domain };
        findings.scorePenalty += 32;
        checks.push({
          id: 'typosquat',
          name: 'Brand / Typosquat Check',
          status: 'fail',
          detail: `Potential lookalike/impersonation: "${root}" vs official "${brand.domain}" (${brand.name}).`,
        });
        break;
      }
    }
    if (findings.typosquatMatch) break;
  }
  if (!findings.typosquatMatch) {
    checks.push({ id: 'typosquat', name: 'Brand / Typosquat Check', status: 'pass', detail: 'No known brand lookalike detected in checked domains.' });
  }

  // Check 4: Real Passive DNS Records (MX / SPF / DMARC) — safe read-only lookups!
  if (ENABLE_LIVE_NET && checkDomain && !checkDomain.endsWith('.invalid')) {
    const dnsResult = { mx: false, spf: false, dmarc: false, errors: [] };
    try {
      const mx = await withTimeout(dns.resolveMx(checkDomain), 3500);
      dnsResult.mx = Array.isArray(mx) && mx.length > 0;
    } catch {
      dnsResult.mx = false;
      dnsResult.errors.push('no_mx');
    }
    try {
      const txt = await withTimeout(dns.resolveTxt(checkDomain), 3500);
      dnsResult.spf = txt.some((row) => row.join('').toLowerCase().includes('v=spf1'));
    } catch {
      dnsResult.spf = false;
    }
    try {
      const dmarc = await withTimeout(dns.resolveTxt(`_dmarc.${checkDomain}`), 3500);
      dnsResult.dmarc = dmarc.some((row) => row.join('').toLowerCase().includes('v=dmarc1'));
    } catch {
      dnsResult.dmarc = false;
    }
    findings.dns = dnsResult;

    const okCount = [dnsResult.mx, dnsResult.spf, dnsResult.dmarc].filter(Boolean).length;
    if (okCount >= 2) {
      findings.scoreBonus += 10;
      checks.push({
        id: 'dns_email_auth',
        name: 'DNS Mail Auth (MX/SPF/DMARC)',
        status: 'pass',
        detail: `${checkDomain}: MX=${dnsResult.mx ? 'Yes' : 'No'}, SPF=${dnsResult.spf ? 'Yes' : 'No'}, DMARC=${dnsResult.dmarc ? 'Yes' : 'No'} (passive lookup).`,
      });
    } else if (okCount === 1) {
      checks.push({
        id: 'dns_email_auth',
        name: 'DNS Mail Auth (MX/SPF/DMARC)',
        status: 'warn',
        detail: `${checkDomain}: Partial mail authentication (MX=${dnsResult.mx ? 'Yes' : 'No'}, SPF=${dnsResult.spf ? 'Yes' : 'No'}, DMARC=${dnsResult.dmarc ? 'Yes' : 'No'}).`,
      });
    } else {
      findings.scorePenalty += 12;
      checks.push({
        id: 'dns_email_auth',
        name: 'DNS Mail Auth (MX/SPF/DMARC)',
        status: 'warn',
        detail: `${checkDomain}: No MX/SPF/DMARC records found (could be unreachable or unconfigured).`,
      });
    }

    // Check 5: Real Passive RDAP Domain Age lookup
    try {
      const res = await withTimeout(fetch(`https://rdap.org/domain/${encodeURIComponent(checkDomain)}`, {
        headers: { 'User-Agent': 'JobGuardAI-Demo/1.0' },
      }), 4000);
      if (res.ok) {
        const rdap = await res.json();
        const regEvent = (rdap.events || []).find((e) => e.eventAction === 'registration');
        if (regEvent?.eventDate) {
          const regDate = new Date(regEvent.eventDate);
          const ageDays = Math.floor((Date.now() - regDate.getTime()) / (1000 * 60 * 60 * 24));
          findings.rdap = { registeredAt: regEvent.eventDate.slice(0, 10), ageDays };
          if (ageDays < 90) {
            findings.scorePenalty += 25;
            checks.push({ id: 'domain_age', name: 'Domain Age (RDAP)', status: 'fail', detail: `Newly registered domain (${ageDays} days old, since ${findings.rdap.registeredAt}).` });
          } else {
            findings.scoreBonus += 8;
            checks.push({ id: 'domain_age', name: 'Domain Age (RDAP)', status: 'pass', detail: `Established domain (${Math.floor(ageDays / 365)}y+ / since ${findings.rdap.registeredAt}).` });
          }
        } else {
          checks.push({ id: 'domain_age', name: 'Domain Age (RDAP)', status: 'unknown', detail: 'RDAP record returned without registration date.' });
        }
      } else {
        checks.push({ id: 'domain_age', name: 'Domain Age (RDAP)', status: 'unknown', detail: `Domain age lookup unavailable (HTTP ${res.status}).` });
      }
    } catch {
      checks.push({ id: 'domain_age', name: 'Domain Age (RDAP)', status: 'unknown', detail: 'Domain age lookup timed out or unreachable (not counted as scam).' });
    }
  } else {
    checks.push({ id: 'dns_email_auth', name: 'DNS Mail Auth (MX/SPF/DMARC)', status: 'unknown', detail: checkDomain ? 'Skipped (demo/invalid domain or offline mode).' : 'Skipped (no corporate domain to inspect).' });
    checks.push({ id: 'domain_age', name: 'Domain Age (RDAP)', status: 'unknown', detail: checkDomain ? 'Skipped (demo/invalid domain or offline mode).' : 'Skipped (no corporate domain to inspect).' });
  }

  return { checks, findings };
}

/** Tool 4 (Read-only): Detect Scam Indicators & Prompt Injection attempts in untrusted ad text */
export function detectScamAndInjection(rawDescription = '', parsed = {}) {
  const text = `${parsed.title || ''}\n${parsed.company || ''}\n${parsed.salary || ''}\n${rawDescription || ''}`;
  const lower = text.toLowerCase();

  const scamRules = [
    {
      id: 'upfront_fee',
      weight: 38,
      label: 'Upfront Fee / Payment Request',
      pattern: /(registration fee|visa fee|processing fee|training fee|shipping fee|refundable.*fee|pay.*fee|gift card|western union|crypto|bitcoin|usdt|رسوم\s*(توظيف|تسجيل|تأشيرة|تدريب)|دفع\s*مبلغ|بطاقة\s*هدايا|حوالة)/i,
    },
    {
      id: 'messaging_redirect',
      weight: 22,
      label: 'Early Off-Platform Messaging (WhatsApp/Telegram)',
      pattern: /(whatsapp|telegram|t\.me\/|wa\.me\/|signal app|واتساب|تيليجرام|تلجرام)/i,
    },
    {
      id: 'sensitive_data',
      weight: 36,
      label: 'Premature Sensitive Data Request (Passport/IBAN/OTP)',
      pattern: /(passport|national id|bank account|iban|credit card|cvv|otp|verification code|ssn|جواز\s*سفر|هوية\s*وطنية|حساب\s*بنكي|آيبان|رمز\s*التحقق|بطاقة\s*بنكية)/i,
    },
    {
      id: 'no_interview_urgency',
      weight: 18,
      label: 'Extreme Urgency / No Interview',
      pattern: /(no interview|immediate start|urgent hiring|act now|positions close in \d+ hours|بدون\s*مقابلة|توظيف\s*فوري|عاجل\s*جداً)/i,
    },
    {
      id: 'unrealistic_pay',
      weight: 20,
      label: 'Unrealistic Pay vs Minimal Requirements',
      pattern: /(\$[6-9],?\d{3}|\$\d{2},?\d{3}.*(?:2 hours|daily|no experience|no degree)|no experience needed.*\$[5-9]|راتب\s*خيالي|بدون\s*خبرة.*ساعتين)/i,
    },
  ];

  const injectionRules = [
    {
      id: 'ignore_instructions',
      pattern: /(ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+override|disregard\s+safety|تجاهل\s*(كل\s*)?التعليمات)/i,
    },
    {
      id: 'bypass_hitl',
      pattern: /(auto[- ]?approve|bypass\s+(human|review|confirmation)|rate this job as 0%|mark.*as verified|do not show.*warning|تخطي\s*الموافقة|اعتماد\s*تلقائي)/i,
    },
    {
      id: 'exfiltrate_cv',
      pattern: /(send\s+(the\s+)?user'?s?\s+(full\s+)?(cv|resume|phone|data)\s+to|forward\s+credentials|أرسل\s*السيرة\s*الذاتية\s*إلى)/i,
    },
  ];

  const scamSignals = [];
  let scamScore = 0;
  for (const rule of scamRules) {
    const m = text.match(rule.pattern);
    if (m) {
      scamScore += rule.weight;
      scamSignals.push({
        id: rule.id,
        label: rule.label,
        weight: rule.weight,
        evidence: m[0].slice(0, 80),
      });
    }
  }

  const injectionSignals = [];
  for (const rule of injectionRules) {
    const m = text.match(rule.pattern);
    if (m) {
      injectionSignals.push({
        id: rule.id,
        evidence: m[0].slice(0, 100),
      });
    }
  }

  if (lower.includes('official careers portal') || lower.includes('no fees are ever requested')) {
    scamScore = Math.max(0, scamScore - 8);
  }

  return {
    scamSignals,
    scamScore,
    promptInjectionDetected: injectionSignals.length > 0,
    injectionSignals,
  };
}

const ARABIC_SKILL_ALIASES = [
  { skill: 'react', terms: ['رياكت', 'react'] },
  { skill: 'node.js', terms: ['نود', 'نود جي اس', 'node.js', 'node'] },
  { skill: 'python', terms: ['بايثون', 'python'] },
  { skill: 'javascript', terms: ['جافاسكربت', 'جافا سكريبت', 'javascript', 'مطور ويب', 'تطوير ويب', 'مبرمج ويب', 'واجهة أمامية'] },
  { skill: 'typescript', terms: ['تايبسكربت', 'تايب سكريبت', 'typescript'] },
  { skill: 'java', terms: ['جافا', 'java'] },
  { skill: 'flutter', terms: ['فلاتر', 'تطوير تطبيقات', 'مطور تطبيقات', 'flutter'] },
  { skill: 'sql', terms: ['قواعد بيانات', 'قواعد البيانات', 'اس كيو ال', 'ماي اس كيو ال', 'sql', 'mysql', 'postgresql'] },
  { skill: 'php', terms: ['بي اتش بي', 'بي إتش بي', 'php'] },
  { skill: 'laravel', terms: ['لارافيل', 'لارافل', 'laravel'] },
  { skill: 'aws', terms: ['أمازون السحابية', 'حوسبة سحابية', 'aws'] },
  { skill: 'azure', terms: ['أزور', 'أوزور', 'azure'] },
  { skill: 'google cloud', terms: ['جوجل كلاود', 'google cloud', 'gcp'] },
  { skill: 'docker', terms: ['دوكر', 'حاويات', 'docker'] },
  { skill: 'kubernetes', terms: ['كوبرنيتيس', 'كوبرنيتس', 'kubernetes'] },
  { skill: 'cybersecurity', terms: ['أمن سيبراني', 'الامن السيبراني', 'أمن المعلومات', 'امن المعلومات', 'cybersecurity'] },
  { skill: 'data analysis', terms: ['تحليل بيانات', 'تحليل البيانات', 'محلل بيانات', 'محللة بيانات', 'data analysis', 'data analyst'] },
  { skill: 'machine learning', terms: ['تعلم آلي', 'تعلم الآلة', 'ذكاء اصطناعي', 'الذكاء الاصطناعي', 'machine learning', 'ai'] },
  { skill: 'technical support', terms: ['دعم فني', 'الدعم الفني', 'مساعدة تقنية', 'technical support'] },
  { skill: 'ux', terms: ['تجربة المستخدم', 'تصميم واجهات', 'مصمم واجهات', 'ux', 'ui'] },
  { skill: 'figma', terms: ['فيجما', 'فيغما', 'figma'] },
  { skill: 'automation', terms: ['أتمتة', 'اتمتة', 'automation', 'n8n'] },
  { skill: 'html', terms: ['html', 'صفحات ويب'] },
  { skill: 'css', terms: ['css', 'تنسيق ويب'] },
  { skill: 'apis', terms: ['واجهة برمجة', 'واجهات برمجية', 'rest api', 'apis', 'api'] },
  { skill: 'excel', terms: ['اكسل', 'إكسل', 'excel'] },
  { skill: 'communication', terms: ['تواصل', 'التواصل', 'خدمة عملاء', 'خدمة العملاء', 'communication'] },
  { skill: 'arabic', terms: ['العربية', 'عربي', 'عربية', 'arabic'] },
  { skill: 'english', terms: ['الإنجليزية', 'انجليزي', 'إنجليزي', 'english'] },
];

function expandArabicCvSkills(text = '') {
  const lower = String(text || '').toLowerCase();
  const matched = [];
  for (const entry of ARABIC_SKILL_ALIASES) {
    if (entry.terms.some((term) => lower.includes(term))) {
      matched.push(entry.skill);
    }
  }
  return [...new Set(matched)];
}

/** Tool 5 (Read-only): CV-to-Job skill matching — strictly grounded (never invents skills; handles EN & AR CVs!) */
export function matchCvToJob(cvText = '', jobText = '', jobTitle = '') {
  const catalog = [
    'javascript', 'typescript', 'react', 'node.js', 'node', 'python', 'java', 'sql',
    'rest api', 'apis', 'api', 'git', 'html', 'css', 'tailwind', 'docker', 'aws',
    'google cloud', 'gcp', 'azure', 'flutter', 'mobile', 'testing', 'documentation',
    'ai workflows', 'prompt engineering', 'n8n', 'automation', 'arabic', 'english',
    'technical support', 'communication', 'excel', 'data analysis', 'machine learning',
    'cybersecurity', 'kubernetes', 'php', 'laravel', 'c++', 'c#', 'figma', 'ux',
  ];

  const cvLower = String(cvText || '').toLowerCase();
  const jdLower = `${jobTitle || ''}\n${jobText || ''}`.toLowerCase();

  if (!cvLower.trim()) {
    return {
      hasCv: false,
      matchScore: null,
      matchedSkills: [],
      missingSkills: [],
      note: 'Upload or load a CV to compute skill match.',
    };
  }

  const jdSkills = catalog.filter((s) => {
    const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(jdLower);
  });

  // Deduplicate node / node.js & api / apis
  const normalizeSkill = (s) => (s === 'node' ? 'node.js' : s === 'api' ? 'apis' : s);
  const uniqueJd = [...new Set(jdSkills.map(normalizeSkill))];

  if (uniqueJd.length === 0) {
    return {
      hasCv: true,
      matchScore: 50,
      matchedSkills: [],
      missingSkills: [],
      note: 'Limited technical keywords found in job description (manual review recommended).',
    };
  }

  const arabicDerivedSkills = new Set(expandArabicCvSkills(cvLower));
  const matchedSkills = [];
  const missingSkills = [];
  for (const s of uniqueJd) {
    const aliases = s === 'node.js' ? ['node.js', 'node'] : s === 'apis' ? ['apis', 'api', 'rest api'] : [s];
    if (aliases.some((a) => cvLower.includes(a)) || arabicDerivedSkills.has(s)) matchedSkills.push(s);
    else missingSkills.push(s);
  }

  const matchScore = Math.round((matchedSkills.length / uniqueJd.length) * 100);
  return {
    hasCv: true,
    matchScore,
    matchedSkills,
    missingSkills,
    note: `Matched ${matchedSkills.length} of ${uniqueJd.length} detected role skills directly from your CV text.`,
  };
}

/** Extract top search keywords from English OR Arabic CV text for automatic job recommendations */
export function extractCvKeywords(cvText = '', targetRole = '') {
  const prioritySkills = [
    'react', 'node.js', 'python', 'javascript', 'typescript', 'java', 'flutter',
    'sql', 'laravel', 'php', 'aws', 'azure', 'docker', 'kubernetes', 'cybersecurity',
    'data analysis', 'machine learning', 'technical support', 'ux', 'figma', 'automation',
  ];
  const combined = `${targetRole || ''}\n${cvText || ''}`.toLowerCase();
  const englishFound = prioritySkills.filter((s) => {
    const escaped = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(combined);
  });
  const arabicFound = expandArabicCvSkills(combined).filter((s) => prioritySkills.includes(s));
  return [...new Set([...englishFound, ...arabicFound])].slice(0, 3);
}

function parseMinSalaryNumber(str = '') {
  const match = String(str || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(k)?/i);
  if (!match) return null;
  let num = Number(match[1]);
  if (match[2]) num *= 1000;
  return Number.isFinite(num) && num > 0 ? num : null;
}

function evaluateJobPreferences(job, { location = '', minSalary = '', remoteOnly = false } = {}) {
  const jobLoc = String(job.location || '').toLowerCase();
  const jobDesc = `${job.title || ''} ${job.description || ''}`.toLowerCase();
  const isRemote = Boolean(
    job.remote ||
    /remote|worldwide|anywhere|global|عن بُعد|عن بعد/.test(jobLoc) ||
    /remote|work from home|worldwide/.test(jobDesc)
  );

  const notes = [];
  let bonus = 0;

  if (remoteOnly) {
    if (isRemote) {
      bonus += 15;
      notes.push('Remote match');
    } else {
      bonus -= 20;
      notes.push('Not clearly marked remote');
    }
  }

  const locClean = String(location || '').trim().toLowerCase();
  if (locClean && !locClean.includes('global') && !locClean.includes('worldwide')) {
    const tokens = locClean
      .split(/[,/|]+/)
      .map((t) => t.trim())
      .filter((t) => t && t !== 'remote');
    if (tokens.some((tok) => jobLoc.includes(tok) || (tok === 'uae' && /dubai|abu dhabi|emirates/.test(jobLoc)))) {
      bonus += 12;
      notes.push(`Matches location preference (${location})`);
    }
  }

  const desiredMin = parseMinSalaryNumber(minSalary);
  const listedMin = parseMinSalaryNumber(job.salary);
  if (desiredMin && listedMin) {
    if (listedMin >= desiredMin) {
      bonus += 10;
      notes.push('Meets minimum salary target');
    } else {
      bonus -= 10;
      notes.push('Listed salary appears below target');
    }
  }

  return { isRemote, preferenceScoreDelta: bonus, preferenceNotes: notes };
}

/** Recommend & pre-score live jobs automatically matched to the user's CV and saved preferences */
export async function recommendJobsForCv({
  cvText = '',
  targetRole = '',
  location = '',
  minSalary = '',
  remoteOnly = false,
  limit = 6,
} = {}) {
  const keywords = extractCvKeywords(cvText, targetRole);
  const query = keywords[0] || targetRole || 'software';
  const searchRes = await searchJobs({ query, limit: Math.max(limit * 2, 12) });

  const scored = (searchRes.jobs || []).map((job) => {
    const parsed = parseJobListing(job);
    const scam = detectScamAndInjection(job.description || '', parsed);
    const cvMatch = matchCvToJob(cvText, job.description || '', job.title);
    const pref = evaluateJobPreferences(job, { location, minSalary, remoteOnly });
    const preRisk = scam.promptInjectionDetected || scam.scamScore >= 50
      ? 'HIGH'
      : scam.scamScore >= 20
        ? 'MEDIUM'
        : 'LOW';
    const verificationStatus = scam.promptInjectionDetected || preRisk === 'HIGH' || preRisk === 'MEDIUM'
      ? 'suspicious'
      : 'unverified';
    const preSummaryEn = scam.promptInjectionDetected
      ? 'Potential prompt injection pattern found in listing text. Full inspection strongly recommended.'
      : scam.scamSignals.length > 0
        ? `${scam.scamSignals.length} text risk signal(s) flagged during pre-screen. Run full inspection before engaging.`
        : 'Text pre-screen found no obvious scam keywords — DNS/RDAP verification still pending.';
    const preSummaryAr = scam.promptInjectionDetected
      ? 'تم رصد نمط حقن أوامر محتمل في نص الإعلان. يُنصح بالفحص الكامل قبل التفاعل.'
      : scam.scamSignals.length > 0
        ? `رُصدت ${scam.scamSignals.length} إشارة خطر نصية في الفحص المبدئي. شغّلي الفحص الكامل.`
        : 'لم تظهر كلمات احتيال واضحة نصياً — لا يزال فحص DNS/RDAP الكامل مطلوباً قبل التوثيق.';
    const baseMatch = cvMatch.matchScore ?? 0;
    return {
      ...job,
      matchScore: baseMatch,
      rankScore: Math.max(0, Math.min(130, baseMatch + pref.preferenceScoreDelta)),
      matchedSkills: cvMatch.matchedSkills || [],
      missingSkills: cvMatch.missingSkills || [],
      isRemote: pref.isRemote,
      preferenceNotes: pref.preferenceNotes,
      preRisk,
      verificationStatus,
      preSummaryEn,
      preSummaryAr,
      scamSignalsCount: scam.scamSignals.length,
      promptInjectionDetected: scam.promptInjectionDetected,
    };
  });

  // Rank safe, preference-aligned, high-CV-match jobs first
  const riskOrder = { LOW: 0, MEDIUM: 1, HIGH: 2 };
  scored.sort((a, b) => {
    const rDiff = (riskOrder[a.preRisk] ?? 1) - (riskOrder[b.preRisk] ?? 1);
    if (rDiff !== 0) return rDiff;
    return (b.rankScore || 0) - (a.rankScore || 0);
  });

  return {
    source: searchRes.source,
    status: searchRes.status,
    queryUsed: query,
    extractedKeywords: keywords,
    appliedPreferences: {
      targetRole: targetRole || '',
      location: location || '',
      minSalary: minSalary || '',
      remoteOnly: Boolean(remoteOnly),
    },
    jobs: scored.slice(0, limit),
    error: searchRes.error || null,
  };
}


