import test from 'node:test';
import assert from 'node:assert/strict';
import { readFormFailure } from '../../resources/js/utils/formFeedback.js';

test('field validation keeps all messages beside known fields without hiding other errors', () => {
    const result = readFormFailure({ status: 422, data: { errors: {
        phone: ['رقم الهاتف مستخدم بالفعل.', 'اختر رقماً آخر.'],
        permission: ['لا يمكن تعديل هذا السجل.'],
    } } }, ['name', 'phone']);

    assert.deepEqual(result, {
        errors: { phone: 'رقم الهاتف مستخدم بالفعل. اختر رقماً آخر.' },
        formError: 'لا يمكن تعديل هذا السجل.',
    });
});

test('known field errors do not replace the form with a generic HTTP message', () => {
    assert.deepEqual(readFormFailure({ status: 422, message: 'The given data was invalid.', data: {
        errors: { title: 'العنوان مطلوب.' },
    } }, ['title']), { errors: { title: 'العنوان مطلوب.' }, formError: '' });
});

test('network and server failures retain the safe API client message', () => {
    for (const error of [new Error('تعذر الاتصال بالخادم.'), { status: 500, message: 'تعذر تنفيذ الطلب. حاول مجدداً.' }]) {
        assert.deepEqual(readFormFailure(error, ['title']), { errors: {}, formError: error.message });
    }
});

test('malformed validation responses fall back without rendering objects or losing retry guidance', () => {
    for (const errors of [null, [], { title: [{ message: 'not a string' }, null, false, ''] }]) {
        assert.deepEqual(readFormFailure({ status: 422, data: { errors } }, ['title']), {
            errors: {}, formError: 'تعذر حفظ التغييرات. حاول مجدداً.',
        });
    }
});

test('errors for a field absent from the current form stay visible in its summary', () => {
    assert.deepEqual(readFormFailure({ status: 422, data: { errors: {
        order: ['تعذر ترتيب الدرس.'],
    } } }, ['title', 'youtube_url']), { errors: {}, formError: 'تعذر ترتيب الدرس.' });
});
