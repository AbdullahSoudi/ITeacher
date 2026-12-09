import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest } from '../../resources/js/api/client.js';
import { getSessionGeneration, advanceSession, clearLegacyStorage, subscribeToInvalidation } from '../../resources/js/api/session.js';
import { login, logout } from '../../resources/js/api/auth.js';
import { fetchCourseOptionsPage } from '../../resources/js/api/admin/enrollments.js';

const realFetch = globalThis.fetch;
beforeEach(() => {
    advanceSession();
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { cookie: 'XSRF-TOKEN=csrf%3Dvalue' } });
});
afterEach(() => {
    globalThis.fetch = realFetch;
    delete globalThis.document;
});
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

for (const [status, data, reason] of [[401, {}, 'unauthorized'], [419, {}, 'unauthorized'], [403, { code: 'ACCOUNT_INACTIVE' }, 'inactive']]) {
    test('invalid session ' + status + ' notifies auth state', async () => {
        const reasons = [];
        const unsubscribe = subscribeToInvalidation(value => reasons.push(value));
        try {
            globalThis.fetch = async () => json(data, status);
            await assert.rejects(apiRequest('GET', '/student/courses'), { status });
            assert.deepEqual(reasons, [reason]);
        } finally { unsubscribe(); }
    });
}
test('normal 403 does not invalidate session', async () => {
    const initial = getSessionGeneration();
    globalThis.fetch = async () => json({}, 403);
    await assert.rejects(apiRequest('GET', '/student/courses/1'), { status: 403 });
    assert.equal(getSessionGeneration(), initial);
});
test('late 401 cannot invalidate newer login', async () => {
    let current;
    globalThis.fetch = async () => { current = advanceSession(); return json({}, 401); };
    await assert.rejects(apiRequest('GET', '/auth/me'), { status: 401 });
    assert.equal(getSessionGeneration(), current);
});
test('network error does not invalidate session', async () => {
    const initial = getSessionGeneration();
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    await assert.rejects(apiRequest('GET', '/auth/me'));
    assert.equal(getSessionGeneration(), initial);
});
test('aborting a read preserves AbortError and does not invalidate the session', async () => {
    const controller = new AbortController();
    const initial = getSessionGeneration();
    globalThis.fetch = async (_url, { signal }) => {
        assert.equal(signal, controller.signal);
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    };
    const pending = apiRequest('GET', '/admin/courses/options?page=1', null, { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
    assert.equal(getSessionGeneration(), initial);
});
test('an aborted read cannot invalidate the session with a late unauthorized response', async () => {
    const controller = new AbortController();
    const initial = getSessionGeneration();
    globalThis.fetch = async () => {
        controller.abort();
        return json({}, 401);
    };
    await assert.rejects(apiRequest('GET', '/admin/students/1/enrollments', null, { signal: controller.signal }), { name: 'AbortError' });
    assert.equal(getSessionGeneration(), initial);
});
test('cancelling while reading an unauthorized response body does not invalidate the session', async () => {
    const controller = new AbortController();
    const initial = getSessionGeneration();
    globalThis.fetch = async () => ({
        ok: false, status: 401,
        async json() { controller.abort(); throw controller.signal.reason; },
    });
    await assert.rejects(apiRequest('GET', '/admin/students/1/enrollments', null, { signal: controller.signal }), { name: 'AbortError' });
    assert.equal(getSessionGeneration(), initial);
});
test('cancelling while reading a successful response body discards its data', async () => {
    const controller = new AbortController();
    globalThis.fetch = async () => ({
        ok: true, status: 200,
        async json() { controller.abort(); return [{ id: 1 }]; },
    });
    await assert.rejects(apiRequest('GET', '/admin/students/1/enrollments', null, { signal: controller.signal }), { name: 'AbortError' });
});
test('server failure hides raw internal error', async () => {
    globalThis.fetch = async () => json({ message: 'internal database error' }, 500);
    await assert.rejects(apiRequest('GET', '/auth/me'), error => error.status === 500 && error.data === null && !error.message.includes('database'));
});
test('login initializes CSRF and uses only same-origin cookies', async () => {
    const urls = [];
    globalThis.fetch = async (url, options) => {
        urls.push(url);
        assert.equal(options.credentials, 'same-origin');
        assert.equal(options.headers.Authorization, undefined);
        if (url === '/sanctum/csrf-cookie') return new Response(null, { status: 204 });
        assert.equal(options.headers['X-XSRF-TOKEN'], 'csrf=value');
        return json({ user: { id: 1 } });
    };
    assert.deepEqual(await login('test', 'password'), { user: { id: 1 } });
    assert.deepEqual(urls, ['/sanctum/csrf-cookie', '/api/auth/session']);
});
test('logout does not claim success if server is unreachable', async () => {
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    await assert.rejects(logout());
});
test('legacy browser token storage is removed without reading it', () => {
    let removed;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { removeItem(key) { removed = key; }, getItem() { throw new Error('must not read legacy token'); } } });
    try { clearLegacyStorage(); assert.equal(removed, 'iteacher_auth'); } finally { delete globalThis.localStorage; }
});
test('course options fetch only the requested page and retain pagination metadata', async () => {
    const requests = [];
    globalThis.fetch = async url => {
        requests.push(url);
        assert.ok(url.startsWith('/api/admin/courses/options?page='));
        const page = Number(new URL(url, 'https://example.test').searchParams.get('page'));
        return json({ data: [{ id: page }], last_page: 3 });
    };
    assert.deepEqual(await fetchCourseOptionsPage(2), { data: [{ id: 2 }], last_page: 3 });
    assert.deepEqual(requests, ['/api/admin/courses/options?page=2']);
});
