import { getSessionGeneration, invalidateSession, readCsrfCookie } from './session.js';

const API_BASE = '/api';

export async function apiRequest(method, endpoint, body = null, { notify = true, signal } = {}) {
    signal?.throwIfAborted();
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    const generation = getSessionGeneration();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const csrf = readCsrfCookie();
        if (csrf) headers['X-XSRF-TOKEN'] = csrf;
    }
    const options = { method, headers, credentials: 'same-origin', cache: 'no-store', signal };
    if (body !== null && ['POST', 'PUT', 'PATCH'].includes(method)) options.body = JSON.stringify(body);

    let response;
    try {
        response = await fetch(API_BASE + endpoint, options);
    } catch (error) {
        signal?.throwIfAborted();
        if (error?.name === 'AbortError') throw error;
        throw new Error('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مجدداً.');
    }
    signal?.throwIfAborted();

    if (!response.ok) {
        let data = null;
        try { data = await response.json(); } catch (error) {
            signal?.throwIfAborted();
            if (error?.name === 'AbortError') throw error;
            // Keep HTTP status for non-JSON responses.
        }
        signal?.throwIfAborted();
        const inactive = response.status === 403 && data?.code === 'ACCOUNT_INACTIVE';
        if (notify && (response.status === 401 || response.status === 419 || inactive)) {
            invalidateSession(generation, inactive ? 'inactive' : 'unauthorized');
        }
        const messages = {
            401: 'انتهت الجلسة. سجل الدخول مجدداً.',
            403: 'غير مصرح لك بتنفيذ هذا الإجراء.',
            404: 'العنصر المطلوب غير موجود.',
            419: 'انتهت صلاحية الجلسة. سجل الدخول مجدداً.',
            422: 'تحقق من البيانات المدخلة.',
            429: 'محاولات كثيرة. حاول بعد قليل.',
        };
        const fallback = messages[response.status] || 'تعذر تنفيذ الطلب. حاول مجدداً.';
        const error = new Error(response.status >= 500 ? fallback : (typeof data?.message === 'string' ? data.message : fallback));
        error.status = response.status;
        error.data = response.status >= 500 ? null : data;
        throw error;
    }
    if (response.status === 204) return null;
    const data = await response.json();
    signal?.throwIfAborted();
    return data;
}
