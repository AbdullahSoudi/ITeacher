import { fetchCourseOptionsPage, fetchStudentEnrollments } from '../../api/admin/enrollments.js';

// Match StoreEnrollmentRequest; the API remains the authority for validation.
export const MAX_COURSES_PER_ENROLLMENT = 100;

export function canSelectCourse(selectedIds, courseId) {
    return selectedIds.includes(courseId) || selectedIds.length < MAX_COURSES_PER_ENROLLMENT;
}

export function toggleCourseSelection(selectedIds, courseId) {
    if (selectedIds.includes(courseId)) return selectedIds.filter(id => id !== courseId);
    return canSelectCourse(selectedIds, courseId) ? [...selectedIds, courseId] : selectedIds;
}

export function retainAvailableSelections(selectedIds, availableCourses) {
    const availableIds = new Set(availableCourses.map(course => course.id));
    return selectedIds.filter(id => availableIds.has(id));
}

function appendCatalogPage(data, page, previous = []) {
    if (!Array.isArray(data.data)) throw new Error('تعذر تحميل قائمة الكورسات. حاول مجدداً.');
    const courses = [...new Map([...previous, ...data.data].map(course => [course.id, course])).values()];
    return { courses, page, lastPage: data.last_page ?? page, total: data.total ?? null };
}

// Cache completed pages only for this open dialog. Opening fetches page one;
// enrollment changes reuse loaded pages, and reopening starts a fresh catalog.
export function createEnrollmentLoader() {
    let activeRequest = null;
    let activeMore = null;
    let catalog = null;
    let enrolled = [];

    const cancelMore = () => {
        activeMore?.controller.abort();
        activeMore = null;
    };
    const snapshot = () => {
        const enrolledIds = new Set(enrolled.map(course => course.id));
        return {
            enrolled,
            available: catalog.courses.filter(course => !enrolledIds.has(course.id)),
            catalog: { loaded: catalog.courses.length, total: catalog.total, hasMore: catalog.page < catalog.lastPage },
        };
    };

    return {
        load(studentId) {
            activeRequest?.controller.abort();
            cancelMore();
            const controller = new AbortController();
            const operation = { controller, pending: true };
            activeRequest = operation;
            const { signal } = controller;
            const isCurrent = () => activeRequest === operation;
            const promise = Promise.all([
                fetchStudentEnrollments(studentId, { signal }),
                catalog === null ? fetchCourseOptionsPage(1, { signal }).then(data => appendCatalogPage(data, 1)) : Promise.resolve(catalog),
            ]).then(([nextEnrolled, nextCatalog]) => {
                signal.throwIfAborted();
                enrolled = nextEnrolled;
                catalog = nextCatalog;
                return snapshot();
            }).catch(error => {
                // Stop the sibling read when either endpoint fails. Keep this
                // request current so its real error can still reach the UI.
                controller.abort();
                throw error;
            }).finally(() => { operation.pending = false; });

            return { promise, isCurrent };
        },
        loadMore() {
            if (!catalog || activeRequest?.pending) return null;
            if (activeMore?.pending) return activeMore.request;
            if (catalog.page >= catalog.lastPage) return null;

            const controller = new AbortController();
            const operation = { controller, pending: true };
            activeMore = operation;
            const { signal } = controller;
            const page = catalog.page + 1;
            const promise = fetchCourseOptionsPage(page, { signal }).then(data => {
                signal.throwIfAborted();
                catalog = appendCatalogPage(data, page, catalog.courses);
                return snapshot();
            }).catch(error => {
                controller.abort();
                throw error;
            }).finally(() => { operation.pending = false; });

            operation.request = { promise, isCurrent: () => activeMore === operation };
            return operation.request;
        },
        cancel() {
            activeRequest?.controller.abort();
            activeRequest = null;
            cancelMore();
            catalog = null;
            enrolled = [];
        },
    };
}
