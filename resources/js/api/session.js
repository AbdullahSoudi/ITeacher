// Single source of truth for browser bearer-token storage.
const STORAGE_KEY = 'iteacher_auth';
const listeners = new Set();

export function getStoredToken() {
    try {
        const token = JSON.parse(localStorage.getItem(STORAGE_KEY))?.token;
        return typeof token === 'string' && token ? token : null;
    } catch {
        return null;
    }
}

export function storeToken(token) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token }));
}

export function removeStoredToken() {
    localStorage.removeItem(STORAGE_KEY);
}

export function subscribeToInvalidation(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function invalidateSession(requestToken, reason) {
    // A late response from an old session must not erase a newer login.
    if (!requestToken || getStoredToken() !== requestToken) return false;
    removeStoredToken();
    for (const listener of listeners) listener(reason);
    return true;
}
