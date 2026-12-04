import { getStoredToken, invalidateSession } from './session.js';

const API_BASE = '/api';

export async function apiRequest(method, endpoint, body = null) {
    const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    };

    // Logging in never depends on a previous session.
    const token = endpoint === '/auth/login' ? null : getStoredToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const options = { method, headers };
    if (body !== null && ['POST', 'PUT', 'PATCH'].includes(method)) {
        options.body = JSON.stringify(body);
    }

    let response;
    try {
        response = await fetch(`${API_BASE}${endpoint}`, options);
    } catch {
        throw new Error('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مجدداً.');
    }

    if (!response.ok) {
        let data = null;
        try {
            data = await response.json();
        } catch {
            // Non-JSON failures still retain their HTTP status.
        }

        const inactive = response.status === 403 && data?.code === 'ACCOUNT_INACTIVE';
        if (response.status === 401 || inactive) {
            invalidateSession(token, inactive ? 'inactive' : 'unauthorized');
        }

        const messages = {
            401: 'انتهت الجلسة. سجل الدخول مجدداً.',
            403: 'غير مصرح لك بتنفيذ هذا الإجراء.',
            404: 'العنصر المطلوب غير موجود.',
            422: 'تحقق من البيانات المدخلة.',
            429: 'محاولات كثيرة. حاول بعد قليل.',
        };
        const fallback = messages[response.status] || 'تعذر تنفيذ الطلب. حاول مجدداً.';
        const error = new Error(response.status >= 500 ? fallback : (typeof data?.message === 'string' ? data.message : fallback));
        error.status = response.status;
        error.data = response.status >= 500 ? null : data;
        throw error;
    }

    return response.status === 204 ? null : response.json();
}
