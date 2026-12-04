import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

// This smoke suite is intentionally restricted to the synthetic portfolio deployment.
const base = 'https://iteacher-demo-demo.up.railway.app';
const output = 'demo-screenshots';
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const errors = [];
async function newPage(viewport) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    page.on('pageerror', error => errors.push(error.message));
    return page;
}
async function api(page, path, method = 'GET', body) {
    return page.evaluate(async ({ path, method, body }) => {
        const csrf = document.cookie.split(';').map(s => s.trim()).find(s => s.startsWith('XSRF-TOKEN='));
        const headers = { Accept: 'application/json' };
        if (body !== undefined) headers['Content-Type'] = 'application/json';
        if (csrf && method !== 'GET') headers['X-XSRF-TOKEN'] = decodeURIComponent(csrf.slice('XSRF-TOKEN='.length));
        const res = await fetch(path, { method, headers, credentials: 'same-origin', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
        return { status: res.status, data: await res.json().catch(() => null) };
    }, { path, method, body });
}
async function shot(page, name) {
    await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(resolve => setTimeout(resolve, 3500))]));
    await page.screenshot({ path: output + '/' + name + '.jpg', type: 'jpeg', quality: 78, animations: 'disabled' });
}
async function enter(page, role) {
    await page.getByRole('button', { name: role === 'admin' ? /Admin Demo/ : /Student Demo/ }).click();
    await page.waitForURL(base + (role === 'admin' ? '/admin/dashboard' : '/student/courses'));
}
try {
    const page = await newPage({ width: 1440, height: 1000 });
    const health = await page.request.get(base + '/up', { timeout: 90000 });
    assert.equal(health.status(), 200);
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.getByRole('heading', { name: 'التعليم المنظم، في مكان واحد.' }).waitFor();
    assert.equal((await api(page, '/api/auth/me')).status, 401);
    await page.getByRole('button', { name: /Admin Demo/ }).waitFor();
    await shot(page, '01-welcome');

    // A passwordless demo endpoint still requires a valid web CSRF session.
    const missingCsrf = await page.evaluate(async () => (await fetch('/api/auth/demo', {
        method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'admin' }),
    })).status);
    assert.equal(missingCsrf, 419);
    await enter(page, 'admin');
    await page.getByRole('heading', { name: 'لوحة التحكم' }).waitFor();
    await page.locator('[aria-busy="false"]').waitFor();
    const cookies = await page.context().cookies();
    assert.ok(cookies.some(c => c.httpOnly && c.secure && c.sameSite === 'Lax'));
    assert.equal(await page.evaluate(() => localStorage.getItem('iteacher_auth')), null);
    const admin = await api(page, '/api/auth/me');
    assert.equal(admin.status, 200);
    assert.equal(admin.data.role, 'admin');
    const metrics = await api(page, '/api/admin/dashboard');
    assert.equal(metrics.status, 200);
    assert.deepEqual(metrics.data, { students: 4, courses: 4, lessons: 9, enrollments: 8, completions: 2 });
    assert.equal((await api(page, '/api/student/courses')).status, 403);
    await shot(page, '02-teacher-dashboard');
    await page.getByRole('link', { name: 'عرض الطلاب', exact: true }).click();
    await page.getByRole('heading', { name: 'إدارة الطلاب' }).waitFor();
    const students = await api(page, '/api/admin/students');
    assert.equal(students.status, 200);
    assert.equal(students.data.data.length, 4);
    await page.getByText(students.data.data[0].name, { exact: true }).waitFor();
    await shot(page, '03-student-management');
    await page.getByRole('button', { name: /إضافة طالب جديد/ }).click();
    const form = page.getByRole('dialog');
    await form.waitFor();
    assert.equal(await form.locator('button[type="submit"]').isDisabled(), true);
    await shot(page, '04-student-form');
    await page.keyboard.press('Escape');
    const blocked = await api(page, '/api/admin/students', 'POST', { name: 'Synthetic write-protection probe' });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.data.code, 'DEMO_READ_ONLY');
    console.log('PASS: public teacher login, secure session, metrics, role guard and read-only forms/API');

    await page.getByRole('button', { name: 'تغيير وضع العرض' }).click();
    await page.waitForURL(base + '/login');
    assert.equal((await api(page, '/api/auth/me')).status, 401);
    await enter(page, 'student');
    const profile = await api(page, '/api/auth/me');
    assert.equal(profile.data.role, 'student');
    assert.equal((await api(page, '/api/admin/dashboard')).status, 403);
    const courses = await api(page, '/api/student/courses');
    assert.equal(courses.status, 200);
    assert.equal(courses.data.length, 3);
    await page.getByRole('heading', { name: courses.data[0].title, exact: true }).waitFor();
    await shot(page, '05-student-courses');
    await page.getByText(courses.data[0].title, { exact: true }).click();
    const course = await api(page, '/api/student/courses/' + courses.data[0].id);
    assert.equal(course.status, 200);
    assert.equal(course.data.lessons.length, 3);
    await page.getByRole('heading', { name: course.data.title, exact: true }).waitFor();
    await page.getByText(course.data.lessons[1].title, { exact: true }).waitFor();
    await shot(page, '06-course-lessons');
    await page.getByText(course.data.lessons[1].title, { exact: true }).click();
    await page.getByRole('heading', { name: course.data.lessons[1].title, exact: true }).waitFor();
    assert.match(await page.locator('iframe').getAttribute('src'), /^https:\/\/www\.youtube\.com\/embed\/[A-Za-z0-9_-]{11}$/);
    const progress = await api(page, '/api/student/lessons/' + course.data.lessons[1].id + '/complete', 'POST', {});
    assert.equal(progress.status, 403);
    assert.equal(progress.data.code, 'DEMO_READ_ONLY');
    console.log('PASS: public student login, course and lesson navigation, embed contract and protected progress');

    const mobile = await newPage({ width: 390, height: 844 });
    await mobile.goto(base, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await mobile.getByRole('button', { name: /Student Demo/ }).waitFor();
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await shot(mobile, '07-mobile-welcome');
    await enter(mobile, 'student');
    await mobile.getByRole('heading', { name: 'دوراتي' }).waitFor();
    const menu = mobile.getByRole('button', { name: 'فتح القائمة' });
    await menu.click();
    await mobile.getByRole('dialog', { name: 'القائمة الرئيسية' }).waitFor();
    await mobile.keyboard.press('Escape');
    await mobile.getByRole('dialog', { name: 'القائمة الرئيسية' }).waitFor({ state: 'hidden' });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    console.log('PASS: mobile menu and viewport, no uncaught page errors');
} finally {
    await browser.close();
}
