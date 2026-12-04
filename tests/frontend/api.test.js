import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest } from '../../resources/js/api/client.js';
import { getStoredToken, storeToken, subscribeToInvalidation } from '../../resources/js/api/session.js';
import { logout } from '../../resources/js/api/auth.js';
import { fetchAvailableCourses } from '../../resources/js/api/admin/enrollments.js';

const realFetch = globalThis.fetch;
let values;
beforeEach(() => {
    values = new Map();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
        removeItem: key => values.delete(key),
    }});
    storeToken('old-token');
});
afterEach(() => {
    globalThis.fetch = realFetch;
    delete globalThis.localStorage;
});
const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
});

test('401 removes token and notifies the auth provider', async () => {
    const reasons = [];
    const unsubscribe = subscribeToInvalidation(reason => reasons.push(reason));
    try {
        globalThis.fetch = async () => json({ message: 'Unauthenticated' }, 401);
        await assert.rejects(apiRequest('GET', '/student/courses'), { status: 401 });
        assert.equal(getStoredToken(), null);
        assert.deepEqual(reasons, ['unauthorized']);
    } finally {
        unsubscribe();
    }
});
test('inactive account invalidates session', async () => {
    const reasons = [];
    const unsubscribe = subscribeToInvalidation(reason => reasons.push(reason));
    try {
        globalThis.fetch = async () => json({ code: 'ACCOUNT_INACTIVE' }, 403);
        await assert.rejects(apiRequest('GET', '/auth/me'), { status: 403 });
        assert.equal(getStoredToken(), null);
        assert.deepEqual(reasons, ['inactive']);
    } finally {
        unsubscribe();
    }
});
test('normal 403 leaves session intact', async () => {
    globalThis.fetch = async () => json({ message: 'Forbidden' }, 403);
    await assert.rejects(apiRequest('GET', '/student/courses/1'), { status: 403 });
    assert.equal(getStoredToken(), 'old-token');
});
test('late 401 cannot invalidate newer login', async () => {
    globalThis.fetch = async () => {
        storeToken('new-token');
        return json({}, 401);
    };
    await assert.rejects(apiRequest('GET', '/auth/me'), { status: 401 });
    assert.equal(getStoredToken(), 'new-token');
});
test('network error does not erase token', async () => {
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    await assert.rejects(apiRequest('GET', '/auth/me'));
    assert.equal(getStoredToken(), 'old-token');
});
test('server failure retains token and hides raw internal error', async () => {
    globalThis.fetch = async () => json({ message: 'internal database error' }, 500);
    await assert.rejects(apiRequest('GET', '/auth/me'), err =>
        err.status === 500 && err.data === null && !err.message.includes('database'));
    assert.equal(getStoredToken(), 'old-token');
});
test('login does not attach old bearer token', async () => {
    globalThis.fetch = async (url, options) => {
        assert.equal(options.headers.Authorization, undefined);
        return json({ token: 'new-token' });
    };
    await apiRequest('POST', '/auth/login', { identifier: 'test', password: 'test' });
});
test('logout removes local token even if server is unreachable', async () => {
    globalThis.fetch = async () => { throw new TypeError('offline'); };
    await assert.rejects(logout());
    assert.equal(getStoredToken(), null);
});
test('course selector follows every page', async () => {
    const requests = [];
    globalThis.fetch = async url => {
        requests.push(url);
        assert.ok(url.startsWith('/api/admin/courses/options?page='));
        const page = Number(new URL(url, 'https://example.test').searchParams.get('page'));
        return json({ data: [{ id: page }], last_page: 3 });
    };
    assert.deepEqual(await fetchAvailableCourses(), [{ id: 1 }, { id: 2 }, { id: 3 }]);
    assert.equal(requests.length, 3);
});
