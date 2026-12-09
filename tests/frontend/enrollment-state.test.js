import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createEnrollmentLoader, MAX_COURSES_PER_ENROLLMENT, canSelectCourse, toggleCourseSelection, retainAvailableSelections } from '../../resources/js/components/admin/enrollmentState.js';
import { getSessionGeneration } from '../../resources/js/api/session.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json' },
});
const optionsPage = url => Number(new URL(url, 'https://example.test').searchParams.get('page'));
const deferred = () => {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
};

test('opening a 1200-course catalog reads one page; an explicit request appends one more', async () => {
    const requests = [];
    globalThis.fetch = async url => {
        requests.push(url);
        if (!url.includes('/courses/options')) return json([{ id: 1 }, { id: 101 }]);
        const page = optionsPage(url);
        return json({ data: Array.from({ length: 100 }, (_, index) => ({ id: (page - 1) * 100 + index + 1 })), total: 1200, last_page: 12 });
    };
    const loader = createEnrollmentLoader();
    const first = await loader.load(1).promise;
    assert.deepEqual(requests, ['/api/admin/students/1/enrollments', '/api/admin/courses/options?page=1']);
    assert.deepEqual(first.catalog, { loaded: 100, total: 1200, hasMore: true });
    assert.equal(first.available.length, 99);
    assert.equal(first.available.some(course => course.id === 1), false);
    const next = await loader.loadMore().promise;
    assert.equal(requests.length, 3);
    assert.equal(requests.at(-1), '/api/admin/courses/options?page=2');
    assert.deepEqual(next.catalog, { loaded: 200, total: 1200, hasMore: true });
    assert.equal(next.available.length, 198);
    assert.equal(next.available.some(course => course.id === 101), false);
});

test('a failed later page retries that page without losing existing choices or advancing', async () => {
    const pages = [];
    let fail = true;
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json([]);
        const page = optionsPage(url);
        pages.push(page);
        return fail && page === 2 ? json({}, 503) : json({ data: [{ id: page }], total: 2, last_page: 2 });
    };
    const loader = createEnrollmentLoader();
    const initial = await loader.load(1).promise;
    const selected = toggleCourseSelection([], initial.available[0].id);
    const failed = loader.loadMore();
    await assert.rejects(failed.promise, { status: 503 });
    assert.equal(failed.isCurrent(), true);
    fail = false;
    const retried = await loader.loadMore().promise;
    assert.deepEqual(retried.available, [{ id: 1 }, { id: 2 }]);
    assert.deepEqual(retainAvailableSelections(selected, retried.available), [1]);
    assert.deepEqual(retried.catalog, { loaded: 2, total: 2, hasMore: false });
    assert.deepEqual(pages, [1, 2, 2]);
});

test('repeated load-more actions share the pending page request', async () => {
    const nextPage = deferred();
    const pages = [];
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json([]);
        const page = optionsPage(url);
        pages.push(page);
        return page === 2 ? nextPage.promise : json({ data: [{ id: 1 }], last_page: 2 });
    };
    const loader = createEnrollmentLoader();
    await loader.load(1).promise;
    const first = loader.loadMore();
    assert.equal(loader.loadMore(), first);
    nextPage.resolve(json({ data: [{ id: 2 }], last_page: 2 }));
    assert.deepEqual((await first.promise).available, [{ id: 1 }, { id: 2 }]);
    assert.deepEqual(pages, [1, 2]);
});

test('closing during load-more rejects a late 401 without invalidating the session', async () => {
    const nextPage = deferred();
    let moreSignal;
    globalThis.fetch = async (url, { signal }) => {
        if (!url.includes('/courses/options')) return json([]);
        if (optionsPage(url) === 1) return json({ data: [{ id: 1 }], last_page: 2 });
        moreSignal = signal;
        return nextPage.promise;
    };
    const loader = createEnrollmentLoader();
    await loader.load(1).promise;
    const generation = getSessionGeneration();
    const request = loader.loadMore();
    const rejected = assert.rejects(request.promise, { name: 'AbortError' });
    loader.cancel();
    nextPage.resolve(json({}, 401));
    await rejected;
    assert.equal(moreSignal.aborted, true);
    assert.equal(request.isCurrent(), false);
    assert.equal(getSessionGeneration(), generation);
    assert.equal(loader.loadMore(), null);
});

test('an enrollment refresh supersedes an in-flight page without accepting its stale result', async () => {
    const obsoletePage = deferred();
    let enrolled = [];
    let moreReads = 0;
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json(enrolled);
        if (optionsPage(url) === 1) return json({ data: [{ id: 1 }], last_page: 2 });
        return ++moreReads === 1 ? obsoletePage.promise : json({ data: [{ id: 3 }], last_page: 2 });
    };
    const loader = createEnrollmentLoader();
    await loader.load(1).promise;
    const old = loader.loadMore();
    const rejected = assert.rejects(old.promise, { name: 'AbortError' });
    enrolled = [{ id: 1 }];
    assert.deepEqual((await loader.load(1).promise).available, []);
    obsoletePage.resolve(json({ data: [{ id: 2 }], last_page: 99 }));
    await rejected;
    assert.equal(old.isCurrent(), false);
    const current = await loader.loadMore().promise;
    assert.deepEqual(current.available, [{ id: 3 }]);
    assert.deepEqual(current.catalog, { loaded: 2, total: null, hasMore: false });
    assert.equal(moreReads, 2);
});

test('a fully enrolled first page still exposes remaining catalog pages', async () => {
    globalThis.fetch = async url => url.includes('/courses/options')
        ? json({ data: [{ id: optionsPage(url) }], total: 2, last_page: 2 })
        : json([{ id: 1 }]);
    const loader = createEnrollmentLoader();
    const initial = await loader.load(1).promise;
    assert.deepEqual(initial.available, []);
    assert.equal(initial.catalog.hasMore, true);
    assert.deepEqual((await loader.loadMore().promise).available, [{ id: 2 }]);
});

test('closing the dialog cancels an in-flight catalog and stops later pages', async () => {
    const page = deferred();
    const requests = [];
    let catalogSignal;
    globalThis.fetch = async (url, { signal }) => {
        requests.push(url);
        if (url.includes('/courses/options')) {
            catalogSignal = signal;
            // A late response may arrive despite cancellation; it must not
            // start another page or update the dialog.
            return page.promise;
        }
        return json([]);
    };
    const loader = createEnrollmentLoader();
    const request = loader.load(1);
    const rejected = assert.rejects(request.promise, { name: 'AbortError' });
    loader.cancel();
    page.resolve(json({ data: [{ id: 1 }], last_page: 3 }));
    await rejected;
    assert.equal(catalogSignal.aborted, true);
    assert.equal(request.isCurrent(), false);
    assert.equal(loader.loadMore(), null);
    assert.deepEqual(requests, ['/api/admin/students/1/enrollments', '/api/admin/courses/options?page=1']);
});

test('a superseded response cannot replace the current dialog data or cached catalog', async () => {
    const oldPage = deferred();
    let catalogReads = 0;
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json([]);
        catalogReads += 1;
        return catalogReads === 1 ? oldPage.promise : json({ data: [{ id: 2 }], last_page: 1 });
    };
    const loader = createEnrollmentLoader();
    const oldRequest = loader.load(1);
    const rejected = assert.rejects(oldRequest.promise, { name: 'AbortError' });
    const currentRequest = loader.load(1);
    assert.deepEqual((await currentRequest.promise).available, [{ id: 2 }]);
    oldPage.resolve(json({ data: [{ id: 1 }], last_page: 99 }));
    await rejected;
    assert.equal(oldRequest.isCurrent(), false);
    assert.equal(currentRequest.isCurrent(), true);
    assert.deepEqual((await loader.load(1).promise).available, [{ id: 2 }]);
    assert.equal(loader.loadMore(), null);
    assert.equal(catalogReads, 2);
});

test('enrollment refreshes reuse loaded pages and retain unrelated selected courses', async () => {
    let enrolled = [];
    let enrollmentReads = 0;
    const catalogPages = [];
    globalThis.fetch = async url => {
        if (url.includes('/courses/options')) {
            const page = optionsPage(url);
            catalogPages.push(page);
            return json({ data: [{ id: page }], last_page: 3 });
        }
        enrollmentReads += 1;
        return json(enrolled);
    };
    const loader = createEnrollmentLoader();
    const initial = await loader.load(1).promise;
    const selected = toggleCourseSelection([], initial.available[0].id);
    const next = await loader.loadMore().promise;
    assert.deepEqual(retainAvailableSelections(selected, next.available), [1]);
    enrolled = [{ id: 2 }];
    const refreshed = await loader.load(1).promise;
    assert.deepEqual(refreshed.enrolled, [{ id: 2 }]);
    assert.deepEqual(refreshed.available, [{ id: 1 }]);
    assert.deepEqual(retainAvailableSelections([1, 2], refreshed.available), [1]);
    enrolled = [];
    assert.deepEqual((await loader.load(1).promise).available.map(item => item.id), [1, 2]);
    assert.deepEqual(catalogPages, [1, 2]);
    assert.equal(enrollmentReads, 3);
    assert.deepEqual((await loader.loadMore().promise).available.map(item => item.id), [1, 2, 3]);
    assert.equal(loader.loadMore(), null);
});

test('reopening drops previous pages and fetches a fresh first page', async () => {
    let revision = 1;
    const pages = [];
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json([]);
        const page = optionsPage(url);
        pages.push(page);
        return json({ data: [{ id: revision * 10 + page }], last_page: 3 });
    };
    const loader = createEnrollmentLoader();
    await loader.load(1).promise;
    await loader.loadMore().promise;
    loader.cancel();
    revision = 2;
    assert.deepEqual((await loader.load(1).promise).available, [{ id: 21 }]);
    assert.deepEqual(pages, [1, 2, 1]);
});

test('a failed catalog page is not cached and retry starts from page one', async () => {
    const pages = [];
    let fail = true;
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json([]);
        const page = optionsPage(url);
        pages.push(page);
        return fail ? json({}, 503) : json({ data: [{ id: page }], last_page: 2 });
    };
    const loader = createEnrollmentLoader();
    const request = loader.load(1);
    await assert.rejects(request.promise, { status: 503 });
    assert.equal(request.isCurrent(), true, 'The UI must still display the current load error');
    assert.equal(loader.loadMore(), null);
    fail = false;
    assert.deepEqual((await loader.load(1).promise).available, [{ id: 1 }]);
    assert.deepEqual(pages, [1, 1]);
});

test('an enrollment read failure aborts the sibling catalog request without hiding the real error', async () => {
    let catalogSignal;
    globalThis.fetch = async (url, { signal }) => {
        if (!url.includes('/courses/options')) return json({}, 503);
        catalogSignal = signal;
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    };
    const loader = createEnrollmentLoader();
    const request = loader.load(1);
    await assert.rejects(request.promise, { status: 503 });
    assert.equal(catalogSignal.aborted, true);
    assert.equal(request.isCurrent(), true);
});

test('the 100-course cap survives appended pages and permits deselection and replacement', () => {
    assert.equal(MAX_COURSES_PER_ENROLLMENT, 100);
    const original = Array.from({ length: 99 }, (_, index) => index + 1);
    const selected = toggleCourseSelection(original, 100);
    assert.equal(original.length, 99, 'Selection updates must not mutate React state');
    assert.equal(selected.length, 100);
    assert.equal(canSelectCourse(selected, 101), false);
    assert.deepEqual(toggleCourseSelection(selected, 101), selected);
    assert.equal(canSelectCourse(selected, 1), true, 'Selected checkboxes remain enabled at the limit');
    assert.deepEqual(retainAvailableSelections(selected, Array.from({ length: 200 }, (_, index) => ({ id: index + 1 }))), selected);
    const reduced = toggleCourseSelection(selected, 1);
    assert.equal(reduced.length, 99);
    assert.equal(canSelectCourse(reduced, 101), true);
    assert.deepEqual(toggleCourseSelection(reduced, 101), [...selected.slice(1), 101]);
});
