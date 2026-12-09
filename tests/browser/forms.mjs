import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const visible = locator => locator.waitFor({ state: 'visible' });

async function focusedFieldError(page, field, text) {
    const id = await field.getAttribute('id');
    await page.waitForFunction(({ id, text }) => {
        const input = document.getElementById(id);
        const message = document.getElementById(input?.getAttribute('aria-describedby'));
        return input === document.activeElement && input?.getAttribute('aria-invalid') === 'true'
            && message?.textContent.includes(text);
    }, { id, text });
}

export async function exerciseAdminForms({ page, base, student, course, adminApi }) {
    await mkdir('demo-screenshots', { recursive: true });
    await page.goto(base + '/admin/dashboard');
    await visible(page.getByRole('heading', { name: 'لوحة التحكم', exact: true }));
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'الانتقال إلى المحتوى الرئيسي', exact: true });
    assert.equal(await skip.evaluate(node => node === document.activeElement), true);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'main-content');

    await page.goto(base + '/admin/students');
    await visible(page.getByRole('row').filter({ hasText: student.name }));
    const addStudent = page.getByRole('button', { name: '+ إضافة طالب جديد', exact: true });
    await addStudent.click();
    const studentForm = page.getByRole('dialog', { name: 'إضافة طالب جديد', exact: true });
    const name = studentForm.getByLabel('الاسم', { exact: true });
    const phone = studentForm.getByLabel('رقم الهاتف', { exact: true });
    await name.press('Enter');
    await focusedFieldError(page, name, 'الاسم مطلوب');
    await name.fill('Keyboard Saved Student');
    await phone.fill(student.phone);
    await phone.press('Enter');
    await focusedFieldError(page, phone, 'رقم الهاتف مستخدم بالفعل.');
    assert.equal(await name.inputValue(), 'Keyboard Saved Student');
    await page.screenshot({ path: 'demo-screenshots/admin-student-validation-desktop.png', fullPage: true });

    // Editing a different field must not steal focus back to the invalid phone.
    await phone.press('Shift+Tab');
    await name.fill('Keyboard Saved Student Revised');
    assert.equal(await name.evaluate(node => node === document.activeElement), true);
    assert.equal(await phone.getAttribute('aria-invalid'), 'true', 'Editing the name must keep the phone error.');
    await phone.fill('0501234569');
    await phone.press('Enter');
    const credentials = page.getByRole('dialog', { name: 'بيانات الدخول', exact: true });
    await visible(credentials);
    assert.match(await credentials.getByLabel('كود الطالب (Student Code)', { exact: true }).inputValue(), /^STU-/);
    assert.ok((await credentials.getByLabel('كلمة المرور (Password)', { exact: true }).inputValue()).length > 0);
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: { writeText: async () => { throw new Error('Fixture clipboard denial'); } },
    }));
    await credentials.getByRole('button', { name: 'نسخ كود الطالب', exact: true }).click();
    await visible(credentials.getByRole('alert').filter({ hasText: 'يمكنك تحديد النص ونسخه يدوياً' }));
    await credentials.getByRole('button', { name: 'فهمت', exact: true }).click();
    await credentials.waitFor({ state: 'hidden' });
    console.log('PASS: skip link, Arabic field validation, duplicate-phone recovery and accessible credential fallback');

    await page.setViewportSize({ width: 390, height: 844 });
    const courseUrl = base + '/api/admin/courses/' + course.id;
    let releaseRead;
    const pendingRead = new Promise(resolve => { releaseRead = resolve; });
    const delayRead = async route => {
        if (route.request().method() === 'GET') await pendingRead;
        await route.continue();
    };
    await page.route(courseUrl, delayRead);
    await page.goto(base + '/admin/courses/' + course.id);
    try {
        await visible(page.getByRole('status').filter({ hasText: 'جاري التحميل...' }));
    } finally {
        releaseRead();
    }
    await visible(page.getByRole('heading', { name: course.title, exact: true }));
    await page.unroute(courseUrl, delayRead);
    await page.getByRole('button', { name: 'تعديل الكورس', exact: true }).click();
    const courseForm = page.getByRole('dialog', { name: 'تعديل كورس', exact: true });
    const courseTitle = courseForm.getByLabel('اسم الكورس', { exact: true });
    const recoveredTitle = 'Browser Course - recovered';
    await courseTitle.fill(recoveredTitle);
    let releaseSave;
    const pendingSave = new Promise(resolve => { releaseSave = resolve; });
    const failSave = async route => {
        if (route.request().method() !== 'PUT') return route.continue();
        await pendingSave;
        await route.fulfill({ status: 503, json: { message: 'Fixture internal diagnostic' } });
    };
    await page.route(courseUrl, failSave);
    await courseTitle.press('Enter');
    try {
        await visible(courseForm.getByRole('status').filter({ hasText: 'جاري حفظ التغييرات...' }));
        await page.keyboard.press('Escape');
        assert.equal(await courseForm.isVisible(), true, 'A pending save must keep the dialog open.');
    } finally {
        releaseSave();
    }
    await visible(courseForm.getByRole('alert').filter({ hasText: 'تعذر تنفيذ الطلب. حاول مجدداً.' }));
    await page.waitForFunction(() => document.activeElement?.hasAttribute('data-form-feedback'));
    assert.equal(await courseTitle.inputValue(), recoveredTitle);
    assert.equal(await page.getByText('Fixture internal diagnostic', { exact: true }).count(), 0);
    assert.equal(await courseForm.evaluate(node => getComputedStyle(node).direction), 'rtl');
    const bounds = await courseForm.boundingBox();
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390, 'The mobile dialog must stay inside the viewport.');
    await page.screenshot({ path: 'demo-screenshots/admin-course-retry-mobile.png', fullPage: true });
    await page.unroute(courseUrl, failSave);
    await page.keyboard.press('Tab');
    assert.equal(await courseTitle.evaluate(node => node === document.activeElement), true);
    await courseTitle.press('Enter');
    await courseForm.waitFor({ state: 'hidden' });
    await visible(page.getByRole('heading', { name: recoveredTitle, exact: true }));
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1');
    assert.equal((await adminApi('GET', '/admin/courses/' + course.id)).title, recoveredTitle);
    console.log('PASS: announced loading, mobile pending-save protection and persistent failure recovery');

    await page.getByRole('button', { name: '+ إضافة درس', exact: true }).click();
    const lessonForm = page.getByRole('dialog', { name: 'إضافة درس جديد', exact: true });
    const lessonTitle = lessonForm.getByLabel('عنوان الدرس', { exact: true });
    const youtube = lessonForm.getByLabel('رابط YouTube', { exact: true });
    await lessonTitle.fill('Keyboard Lesson Recovery');
    await youtube.fill('invalid-video');
    await youtube.press('Enter');
    await focusedFieldError(page, youtube, 'رابط YouTube غير صحيح');
    assert.equal(await lessonForm.getByText('رابط YouTube غير صحيح', { exact: true }).count(), 1);
    await youtube.fill('https://youtu.be/abcdefghijk');
    const lessonUrl = base + '/api/admin/courses/' + course.id + '/lessons';
    const rejectVideo = route => route.request().method() === 'POST'
        ? route.fulfill({ status: 422, json: { errors: { youtube_url: ['تعذر استخدام هذا الفيديو. اختر رابطاً آخر.'] } } })
        : route.continue();
    await page.route(lessonUrl, rejectVideo);
    await youtube.press('Enter');
    await focusedFieldError(page, youtube, 'تعذر استخدام هذا الفيديو. اختر رابطاً آخر.');
    assert.equal(await lessonTitle.inputValue(), 'Keyboard Lesson Recovery');
    await page.screenshot({ path: 'demo-screenshots/admin-lesson-validation-mobile.png', fullPage: true });
    await page.unroute(lessonUrl, rejectVideo);
    await youtube.fill('https://youtu.be/lmnopqrstuv');
    await youtube.press('Enter');
    await lessonForm.waitFor({ state: 'hidden' });
    await visible(page.getByRole('heading', { name: 'Keyboard Lesson Recovery', exact: true }));
    await page.waitForFunction(() => document.activeElement?.tagName === 'H1');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log('PASS: lesson local/server validation retains fields and saves successfully after correction');
}
