import { apiRequest } from './client.js';
import { isDemoMode } from '../utils/demo.js';

async function csrf() {
    const response = await fetch('/sanctum/csrf-cookie', {
        credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('تعذر بدء الجلسة الآمنة. حاول مجدداً.');
}

export async function login(identifier, password) {
    await csrf();
    if (isDemoMode() && ['admin', 'student'].includes(identifier)) {
        return apiRequest('POST', '/auth/demo', { role: identifier }, { notify: false });
    }
    return apiRequest('POST', '/auth/session', { identifier, password }, { notify: false });
}

export async function logout() {
    await csrf();
    return apiRequest('POST', '/auth/session/logout', null, { notify: false });
}

export async function fetchMe() {
    return apiRequest('GET', '/auth/me', null, { notify: false });
}
