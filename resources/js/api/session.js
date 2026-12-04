// Browser authentication uses the HttpOnly session cookie; no bearer credential is stored here.
let generation = 0;
const listeners = new Set();

export const getSessionGeneration = () => generation;
export const advanceSession = () => ++generation;

export function clearLegacyStorage() {
    try { localStorage.removeItem('iteacher_auth'); } catch { /* storage may be unavailable */ }
}

export function subscribeToInvalidation(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function invalidateSession(requestGeneration, reason) {
    if (generation !== requestGeneration) return false;
    advanceSession();
    for (const listener of listeners) listener(reason);
    return true;
}

export function readCsrfCookie() {
    if (typeof document === 'undefined') return null;
    const value = document.cookie.split(';').map(item => item.trim()).find(item => item.startsWith('XSRF-TOKEN='));
    try { return value ? decodeURIComponent(value.slice('XSRF-TOKEN='.length)) : null; } catch { return null; }
}
