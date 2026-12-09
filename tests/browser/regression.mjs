import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = 'http://127.0.0.1:8000';
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
if (process.env.APP_ENV !== 'testing' || process.env.DB_CONNECTION !== 'sqlite' ||
    !process.env.DB_DATABASE?.endsWith('/iteacher-browser.sqlite') ||
    !adminEmail || !adminPassword) {
    throw new Error('Browser fixture requires the isolated CI test database and admin credentials.');
}

async function api(method, path, body, token) {
    const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const response = await fetch(base + '/api' + path, {
        method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    assert.ok(response.ok, method + ' ' + path + ': HTTP ' + response.status);
    return response.status === 204 ? null : response.json();
}

const { token: adminToken } = await api('POST', '/auth/login', {
    identifier: adminEmail, password: adminPassword,
});
const adminApi = (method, path, body) => api(method, path, body, adminToken);
const { student, generated_password: studentPassword } = await adminApi('POST', '/admin/students', {
    name: 'Browser Student', phone: '0501234568',
});
const course = await adminApi('POST', '/admin/courses', { title: 'Browser Course', is_active: true });
const first = await adminApi('POST', '/admin/courses/' + course.id + '/lessons', {
    title: 'Browser Lesson One', youtube_url: 'https://youtube.com/watch?t=30&v=abcdefghijk', order: 1,
});
const second = await adminApi('POST', '/admin/courses/' + course.id + '/lessons', {
    title: 'Browser Lesson Two', youtube_url: 'https://youtu.be/lmnopqrstuv', order: 2,
});
await adminApi('POST', '/admin/students/' + student.id + '/enroll', { course_ids: [course.id] });
for (let i = 1; i <= 106; i++) {
    await adminApi('POST', '/admin/courses', { title: 'Browser Extra ' + String(i).padStart(2, '0'), is_active: true });
}
const firstPage = await adminApi('GET', '/admin/courses/options?page=1');
const secondPage = await adminApi('GET', '/admin/courses/options?page=2');
const extra = secondPage.data.find(item => item.id !== course.id);
assert.ok(extra, 'A non-enrolled course must exist beyond the first 100 options');
assert.equal(firstPage.data.length, 100);
const { student: fullyEnrolledStudent } = await adminApi('POST', '/admin/students', {
    name: 'Browser Enrolled Page', phone: '0501234569',
});
await adminApi('POST', '/admin/students/' + fullyEnrolledStudent.id + '/enroll', {
    course_ids: firstPage.data.map(item => item.id),
});

const browser = await chromium.launch();
const uncaught = [];
async function newPage() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    // Keep the suite independent of external fonts, analytics and YouTube.
    await context.route('**/*', route => new URL(route.request().url()).origin === base
        ? route.continue() : route.abort());
    const page = await context.newPage();
    page.on('pageerror', error => uncaught.push(error.message));
    page.setDefaultTimeout(15000);
    return page;
}
async function login(page, identifier, password, expectedPath) {
    await page.goto(base + '/login');
    await page.getByLabel('الكود / البريد الإلكتروني').fill(identifier);
    await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'دخول', exact: true }).click();
    await page.waitForURL(base + expectedPath);
}
const visible = locator => locator.waitFor({ state: 'visible' });
// Let post-commit focus effects run before checking that focus stayed put.
const afterPaint = page => page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
}));

try {
    const studentPage = await newPage();
    await login(studentPage, student.student_code, studentPassword, '/student/courses');
    const cookies = await studentPage.context().cookies();
    const sessionCookie = cookies.find(item => item.name !== 'XSRF-TOKEN' && item.httpOnly);
    assert.ok(sessionCookie, 'Authentication must use an HttpOnly cookie');
    assert.equal(await studentPage.evaluate(name => document.cookie.includes(name + '='), sessionCookie.name), false);
    assert.equal(await studentPage.evaluate(() => localStorage.getItem('iteacher_auth')), null);
    const csrfStatus = await studentPage.evaluate(async id => {
        const response = await fetch('/api/student/lessons/' + id + '/complete', {
            method: 'POST', headers: { Accept: 'application/json' }, credentials: 'same-origin',
        });
        return response.status;
    }, first.id);
    assert.equal(csrfStatus, 419, 'Cookie-authenticated mutation must reject missing CSRF token');
    console.log('PASS: HttpOnly browser session and CSRF enforcement');
    await visible(studentPage.getByText(course.title, { exact: true }));
    await visible(studentPage.getByText('0%', { exact: true }));
    await studentPage.getByText(course.title, { exact: true }).click();
    await studentPage.getByText(first.title, { exact: true }).click();
    await visible(studentPage.getByRole('heading', { name: first.title }));
    assert.equal(await studentPage.locator('iframe').getAttribute('src'), 'https://www.youtube.com/embed/abcdefghijk');
    assert.equal(await studentPage.getByRole('button', { name: /الدرس السابق/ }).isDisabled(), true);
    console.log('PASS: real student login, course counts and video iframe contract');

    // Simulate a failed fetch of a different lesson: the old lesson must disappear.
    const secondApi = '**/api/student/lessons/' + second.id;
    await studentPage.route(secondApi, route => route.fulfill({
        status: 503, contentType: 'application/json', body: '{"message":"Unavailable"}',
    }));
    await studentPage.getByRole('button', { name: /الدرس التالي/ }).click();
    await visible(studentPage.getByRole('alert'));
    assert.equal(await studentPage.getByRole('heading', { name: first.title }).count(), 0);
    assert.equal(await studentPage.locator('iframe').count(), 0);
    await studentPage.unroute(secondApi);
    await studentPage.getByRole('button', { name: 'إعادة المحاولة' }).click();
    await visible(studentPage.getByRole('heading', { name: second.title }));
    await studentPage.getByRole('button', { name: /الدرس السابق/ }).click();
    await visible(studentPage.getByRole('heading', { name: first.title }));
    console.log('PASS: failed lesson navigation clears stale data and can retry');

    // Delay only the completion response, then navigate to another lesson.
    let release;
    let requested;
    const hold = new Promise(resolve => { release = resolve; });
    const requestStarted = new Promise(resolve => { requested = resolve; });
    const completeApi = '**/api/student/lessons/' + first.id + '/complete';
    await studentPage.route(completeApi, async route => {
        const response = await route.fetch();
        requested();
        await hold;
        await route.fulfill({ response });
    });
    try {
        await studentPage.getByRole('button', { name: '✓ تم المشاهدة', exact: true }).click();
        await Promise.race([requestStarted, new Promise((_, reject) => {
            const timer = setTimeout(() => reject(new Error('Completion request did not start')), 15000);
            timer.unref();
        })]);
        await studentPage.getByRole('button', { name: /الدرس التالي/ }).click();
        await visible(studentPage.getByRole('heading', { name: second.title }));
        const responseReceived = studentPage.waitForResponse(response =>
            response.url().endsWith('/student/lessons/' + first.id + '/complete'));
        release();
        await responseReceived;
        await visible(studentPage.getByRole('button', { name: '✓ تم المشاهدة', exact: true }));
        assert.equal(await studentPage.getByRole('button', { name: '✓ تم المشاهدة', exact: true }).isEnabled(), true);
    } finally {
        release();
        await studentPage.unroute(completeApi);
    }
    await studentPage.getByRole('button', { name: /الدرس السابق/ }).click();
    await visible(studentPage.getByRole('heading', { name: first.title }));
    await visible(studentPage.getByRole('button', { name: '✓ تمت المشاهدة', exact: true }));
    await studentPage.getByRole('link', { name: 'كورساتي', exact: true }).click();
    await visible(studentPage.getByText('50%', { exact: true }));
    console.log('PASS: late progress response cannot mark a different lesson; aggregate progress is 50%');

    // Backend revocation must invalidate browser auth state on the next request.
    await adminApi('PUT', '/admin/students/' + student.id, {
        name: student.name, phone: student.phone, is_active: false,
    });
    await studentPage.getByText(course.title, { exact: true }).click();
    await studentPage.waitForURL(base + '/login');
    await visible(studentPage.getByRole('alert'));
    assert.equal(await studentPage.evaluate(() => localStorage.getItem('iteacher_auth')), null);
    console.log('PASS: revoked session redirects to login and clears token');

    const adminPage = await newPage();
    await login(adminPage, adminEmail, adminPassword, '/admin/dashboard');
    await adminPage.getByRole('link', { name: 'الطلاب', exact: true }).click();
    const row = adminPage.getByRole('row').filter({ hasText: student.name });
    const catalogRequests = [];
    adminPage.on('request', request => {
        const url = new URL(request.url());
        if (url.pathname === '/api/admin/courses/options') catalogRequests.push(Number(url.searchParams.get('page')));
    });
    await row.getByRole('button', { name: 'تسجيل', exact: true }).click();
    const modal = adminPage.getByRole('dialog', { name: 'تسجيل الكورسات', exact: true });
    await visible(modal.getByText(course.title, { exact: true }));
    await visible(modal.getByRole('status').filter({ hasText: `تم عرض 100 من ${secondPage.total}` }));
    assert.deepEqual(catalogRequests, [1], 'Opening must not traverse later options pages');
    assert.equal(await modal.getByRole('checkbox', { name: extra.title, exact: true }).count(), 0);
    await modal.getByRole('button', { name: 'إلغاء التسجيل', exact: true }).click();
    const confirmation = adminPage.getByRole('dialog', { name: 'إلغاء تسجيل كورس', exact: true });
    await visible(confirmation);
    await adminPage.keyboard.press('Escape');
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await modal.getByRole('button', { name: 'إلغاء التسجيل', exact: true }).evaluate(el => el === document.activeElement), true);
    await modal.getByRole('button', { name: 'إلغاء التسجيل', exact: true }).click();
    // Playwright's actionability check fails if this confirmation is covered.
    await confirmation.getByRole('button', { name: 'تأكيد', exact: true }).click();
    await visible(modal.getByText('الكورسات المسجلة (0)', { exact: true }));
    assert.deepEqual(catalogRequests, [1], 'Revocation should reuse the loaded catalog page');
    const originalChoice = modal.getByRole('checkbox', { name: course.title, exact: true });
    await originalChoice.check();

    // Hold one later-page failure so loading feedback and retained choices are
    // observable, then retry through the real API without refetching page one.
    const nextOptions = '**/api/admin/courses/options?page=2';
    let releaseMore;
    const holdMore = new Promise(resolve => { releaseMore = resolve; });
    let releaseRetry;
    const holdRetry = new Promise(resolve => { releaseRetry = resolve; });
    let attempts = 0;
    await adminPage.route(nextOptions, async route => {
        if (++attempts !== 1) {
            await holdRetry;
            return route.continue();
        }
        await holdMore;
        await route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    });
    try {
        const more = modal.getByRole('button', { name: 'عرض المزيد من الكورسات', exact: true });
        await more.focus();
        const started = adminPage.waitForRequest(request => request.url().endsWith('/admin/courses/options?page=2'));
        await more.press('Enter');
        await started;
        await visible(modal.getByRole('status').filter({ hasText: 'جاري تحميل المزيد من الكورسات...' }));
        assert.equal(await more.isDisabled(), true);
        await adminPage.keyboard.press('Enter');
        assert.deepEqual(catalogRequests, [1, 2], 'A repeated activation while loading must not duplicate the page request');
        assert.equal(await originalChoice.isChecked(), true);
        releaseMore();
        await visible(modal.getByRole('alert'));
        const retry = modal.getByRole('button', { name: 'إعادة تحميل المزيد من الكورسات', exact: true });
        await visible(retry);
        await adminPage.waitForFunction(() => document.activeElement?.textContent?.trim() === 'إعادة تحميل المزيد من الكورسات');
        assert.equal(await originalChoice.isChecked(), true);
        await retry.press('Enter');
        await visible(modal.getByRole('status').filter({ hasText: 'جاري تحميل المزيد من الكورسات...' }));
        await originalChoice.focus();
        releaseRetry();
        await visible(modal.getByRole('checkbox', { name: extra.title, exact: true }));
        await afterPaint(adminPage);
        assert.equal(await originalChoice.evaluate(el => el === document.activeElement), true, 'A delayed page must respect focus moved to another choice');
        assert.equal(await originalChoice.isChecked(), true);
        assert.deepEqual(catalogRequests, [1, 2, 2], 'Retry must request only the failed page');
        assert.equal(await modal.getByRole('button', { name: 'عرض المزيد من الكورسات', exact: true }).count(), 0);
    } finally {
        releaseMore();
        releaseRetry();
        await adminPage.unroute(nextOptions);
    }
    await originalChoice.uncheck();
    await modal.getByRole('checkbox', { name: extra.title, exact: true }).check();
    await modal.getByRole('button', { name: 'تسجيل (1)', exact: true }).click();
    await visible(modal.getByText('الكورسات المسجلة (1)', { exact: true }));
    const enrolled = await adminApi('GET', '/admin/students/' + student.id + '/enrollments');
    assert.deepEqual(enrolled.map(item => item.id), [extra.id]);
    assert.deepEqual(catalogRequests, [1, 2, 2], 'Enrollment should retain completed catalog pages');
    console.log('PASS: one-page opening, keyboard load-more retry, retained selection and enrollment beyond 100 options');

    await modal.getByRole('button', { name: 'إغلاق', exact: true }).click();
    await row.getByRole('button', { name: 'تسجيل', exact: true }).click();
    await visible(modal.getByRole('status').filter({ hasText: `تم عرض 100 من ${secondPage.total}` }));
    assert.deepEqual(catalogRequests, [1, 2, 2, 1], 'Reopening must fetch a fresh first page');
    assert.equal(await modal.getByRole('checkbox', { name: extra.title, exact: true }).count(), 0);

    // A late page must not redirect the focus trap to Cancel while the user
    // is considering a separate revoke confirmation.
    let releaseBehindConfirmation;
    const holdBehindConfirmation = new Promise(resolve => { releaseBehindConfirmation = resolve; });
    await adminPage.route(nextOptions, async route => {
        await holdBehindConfirmation;
        await route.continue();
    });
    try {
        const more = modal.getByRole('button', { name: 'عرض المزيد من الكورسات', exact: true });
        await more.focus();
        await more.press('Enter');
        await visible(modal.getByRole('status').filter({ hasText: 'جاري تحميل المزيد من الكورسات...' }));
        await modal.getByRole('button', { name: 'إلغاء التسجيل', exact: true }).click();
        await visible(confirmation);
        await confirmation.getByRole('button', { name: 'إلغاء', exact: true }).focus();
        await adminPage.keyboard.press('Tab');
        const confirmAction = confirmation.getByRole('button', { name: 'تأكيد', exact: true });
        assert.equal(await confirmAction.evaluate(el => el === document.activeElement), true);
        releaseBehindConfirmation();
        await visible(modal.getByRole('status').filter({ hasText: `تم عرض ${secondPage.total} من ${secondPage.total}` }));
        await afterPaint(adminPage);
        assert.equal(await confirmAction.evaluate(el => el === document.activeElement), true, 'Loading more must not move focus inside or behind a confirmation');
        await adminPage.keyboard.press('Escape');
        await confirmation.waitFor({ state: 'hidden' });
    } finally {
        releaseBehindConfirmation();
        await adminPage.unroute(nextOptions);
    }
    await modal.getByRole('button', { name: 'إغلاق', exact: true }).click();

    // A page with no available choices must still let the user reach the rest.
    // Reloading starts from an unfiltered student list.
    await adminPage.goto(base + '/admin/students');
    await adminPage.getByRole('row').filter({ hasText: fullyEnrolledStudent.name })
        .getByRole('button', { name: 'تسجيل', exact: true }).click();
    await visible(modal.getByText(/لا توجد كورسات جديدة في الجزء المعروض/));
    assert.equal(await modal.getByRole('checkbox').count(), 0);
    const moreForEnrolledPage = modal.getByRole('button', { name: 'عرض المزيد من الكورسات', exact: true });
    await moreForEnrolledPage.focus();
    await moreForEnrolledPage.press('Enter');
    await visible(modal.getByRole('checkbox', { name: extra.title, exact: true }));
    await adminPage.waitForFunction(id => document.activeElement?.dataset.courseId === String(id), extra.id);
    await modal.getByRole('button', { name: 'إغلاق', exact: true }).click();
    console.log('PASS: reopening resets loaded pages; fully enrolled first page still exposes later choices');

    await row.getByRole('link', { name: student.name, exact: true }).click();
    await visible(adminPage.getByRole('heading', { name: student.name, exact: true }));
    await visible(adminPage.getByText(extra.title, { exact: true }));
    console.log('PASS: actual student detail replaces placeholder and keyboard confirmation works');

    const mobilePage = await newPage();
    await mobilePage.setViewportSize({ width: 390, height: 844 });
    await login(mobilePage, adminEmail, adminPassword, '/admin/dashboard');
    const hamburger = mobilePage.getByRole('button', { name: 'فتح القائمة' });
    await visible(hamburger);
    await hamburger.click();
    const menu = mobilePage.getByRole('dialog', { name: 'القائمة الرئيسية' });
    await visible(menu);
    await mobilePage.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await hamburger.click();
    await menu.getByRole('link', { name: 'الطلاب', exact: true }).click();
    await mobilePage.waitForURL(base + '/admin/students');
    await visible(mobilePage.getByRole('row').filter({ hasText: student.name }));
    assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    console.log('PASS: mobile navigation opens, closes with Escape and keeps page width');

    await adminPage.getByRole('button', { name: 'خروج', exact: true }).click();
    await adminPage.waitForURL(base + '/login');
    const loggedOutStatus = await adminPage.evaluate(async () => (await fetch('/api/auth/me', { headers: { Accept: 'application/json' } })).status);
    assert.equal(loggedOutStatus, 401);
    console.log('PASS: server-confirmed browser logout');

    assert.deepEqual(uncaught, [], 'No uncaught React/browser errors');
    console.log('PASS: browser regression suite');
} finally {
    await browser.close();
}
