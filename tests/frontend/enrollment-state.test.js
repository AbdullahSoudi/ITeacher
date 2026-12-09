import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createEnrollmentLoader, MAX_COURSES_PER_ENROLLMENT, canSelectCourse, toggleCourseSelection } from '../../resources/js/components/admin/enrollmentState.js';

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
    assert.deepEqual(await currentRequest.promise, { enrolled: [], available: [{ id: 2 }] });
    oldPage.resolve(json({ data: [{ id: 1 }], last_page: 99 }));
    await rejected;
    assert.equal(oldRequest.isCurrent(), false);
    assert.equal(currentRequest.isCurrent(), true);
    assert.deepEqual((await loader.load(1).promise).available, [{ id: 2 }]);
    assert.equal(catalogReads, 2);
});

test('enrollment-only refreshes reuse the complete catalog and reflect enrollment and revocation', async () => {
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
    assert.deepEqual((await loader.load(1).promise).available.map(item => item.id), [1, 2, 3]);
    enrolled = [{ id: 2 }];
    assert.deepEqual(await loader.load(1).promise, { enrolled: [{ id: 2 }], available: [{ id: 1 }, { id: 3 }] });
    enrolled = [];
    assert.deepEqual((await loader.load(1).promise).available.map(item => item.id), [1, 2, 3]);
    assert.deepEqual(catalogPages, [1, 2, 3]);
    assert.equal(enrollmentReads, 3);
});

test('reopening a dialog fetches a fresh catalog snapshot', async () => {
    let catalogReads = 0;
    globalThis.fetch = async url => url.includes('/courses/options')
        ? json({ data: [{ id: ++catalogReads }], last_page: 1 })
        : json([]);
    const loader = createEnrollmentLoader();
    await loader.load(1).promise;
    loader.cancel();
    assert.deepEqual((await loader.load(1).promise).available, [{ id: 2 }]);
    assert.equal(catalogReads, 2);
});

test('a failed catalog page is not cached and retry starts from page one', async () => {
    const pages = [];
    let fail = true;
    globalThis.fetch = async url => {
        if (!url.includes('/courses/options')) return json([]);
        const page = optionsPage(url);
        pages.push(page);
        return fail && page === 2 ? json({}, 503) : json({ data: [{ id: page }], last_page: 2 });
    };
    const loader = createEnrollmentLoader();
    const request = loader.load(1);
    await assert.rejects(request.promise, { status: 503 });
    assert.equal(request.isCurrent(), true, 'The UI must still display the current load error');
    fail = false;
    assert.deepEqual((await loader.load(1).promise).available, [{ id: 1 }, { id: 2 }]);
    assert.deepEqual(pages, [1, 2, 1, 2]);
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

test('selection stops at the API limit and still allows deselection and replacement', () => {
    assert.equal(MAX_COURSES_PER_ENROLLMENT, 100);
    const original = Array.from({ length: 99 }, (_, index) => index + 1);
    const selected = toggleCourseSelection(original, 100);
    assert.equal(original.length, 99, 'Selection updates must not mutate React state');
    assert.equal(selected.length, 100);
    assert.equal(canSelectCourse(selected, 101), false);
    assert.deepEqual(toggleCourseSelection(selected, 101), selected);
    assert.equal(canSelectCourse(selected, 1), true, 'Selected checkboxes remain enabled at the limit');
    const reduced = toggleCourseSelection(selected, 1);
    assert.equal(reduced.length, 99);
    assert.equal(canSelectCourse(reduced, 101), true);
    assert.deepEqual(toggleCourseSelection(reduced, 101), [...selected.slice(1), 101]);
});
