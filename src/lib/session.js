const STORAGE_KEY = 'jobguard_session_id';

export function getOrCreateSessionId() {
  try {
    let id = window.localStorage.getItem(STORAGE_KEY);
    if (!id || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      id = `sess_${rand}`;
      window.localStorage.setItem(STORAGE_KEY, id);
    }
    return id;
  } catch {
    return 'default';
  }
}

export function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (!headers.has('X-Session-Id')) {
    headers.set('X-Session-Id', getOrCreateSessionId());
  }
  return fetch(url, { ...options, headers });
}
