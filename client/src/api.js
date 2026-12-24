import { useCallback, useEffect, useState } from 'react';

// Customers use a Better Auth session cookie (auth.js). Service and driver logins use these.
export const serviceToken = {
  get: () => sessionStorage.getItem('paani.service'),
  set: (t) => (t ? sessionStorage.setItem('paani.service', t) : sessionStorage.removeItem('paani.service')),
};

export const driverToken = {
  get: () => localStorage.getItem('paani.driver'),
  set: (t) => (t ? localStorage.setItem('paani.driver', t) : localStorage.removeItem('paani.driver')),
};

/** Ends only this side's session, then clears it. */
export const logoutSide = (role, done) => api('/logout', { json: { role } }).catch(() => {}).finally(done);

export async function api(path, { json, form, method } = {}) {
  const body = json ? JSON.stringify(json) : form;
  const headers = json ? { 'Content-Type': 'application/json' } : {};
  if (serviceToken.get()) headers['X-Service-Token'] = serviceToken.get();
  if (driverToken.get()) headers['X-Driver-Token'] = driverToken.get();
  const response = await fetch(`/api${path}`, { method: method ?? (body ? 'POST' : 'GET'), headers, body });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof data?.detail === 'string' ? data.detail : 'Please check what you entered and try again.';
    throw Object.assign(new Error(detail), { status: response.status });
  }
  return data;
}

/** Load a GET endpoint and reload it every few seconds so the other side's changes appear. */
export function useApi(path, every = 5000) {
  const [state, setState] = useState({ path: null, data: null, error: '', status: 0 });
  const reload = useCallback(() => {
    if (!path) return;
    api(path)
      .then((data) => setState({ path, data, error: '', status: 200 }))
      .catch((e) => setState((s) => ({ ...s, path, error: e.message, status: e.status })));
  }, [path]);
  useEffect(() => {
    reload();
    const timer = setInterval(reload, every);
    return () => clearInterval(timer);
  }, [reload, every]);
  const current = state.path === path;
  return { data: current ? state.data : null, error: current ? state.error : '', status: current ? state.status : 0, reload };
}

/** Run a change, then show what happened. */
export function useAction(reload) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  async function run(action, ok) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (ok) setMessage({ ok });
      return true;
    } catch (e) {
      setMessage({ error: e.message });
      return false;
    } finally {
      setBusy(false);
      reload?.();
    }
  }
  return { busy, message, run };
}
