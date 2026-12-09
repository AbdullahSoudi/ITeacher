import { fetchAvailableCourses, fetchStudentEnrollments } from '../../api/admin/enrollments.js';

// Match StoreEnrollmentRequest; the API remains the authority for validation.
export const MAX_COURSES_PER_ENROLLMENT = 100;

export function canSelectCourse(selectedIds, courseId) {
    return selectedIds.includes(courseId) || selectedIds.length < MAX_COURSES_PER_ENROLLMENT;
}

export function toggleCourseSelection(selectedIds, courseId) {
    if (selectedIds.includes(courseId)) return selectedIds.filter(id => id !== courseId);
    return canSelectCourse(selectedIds, courseId) ? [...selectedIds, courseId] : selectedIds;
}

// Cache only a fully loaded catalog for this open dialog. Enrollment changes do
// not change the catalog; reopening the dialog obtains a fresh snapshot.
export function createEnrollmentLoader() {
    let activeRequest = null;
    let catalog = null;

    return {
        load(studentId) {
            activeRequest?.abort();
            const controller = new AbortController();
            activeRequest = controller;
            const { signal } = controller;
            const isCurrent = () => activeRequest === controller;
            const promise = Promise.all([
                fetchStudentEnrollments(studentId, { signal }),
                catalog === null ? fetchAvailableCourses({ signal }) : Promise.resolve(catalog),
            ]).then(([enrolled, courses]) => {
                signal.throwIfAborted();
                catalog = courses;
                const enrolledIds = new Set(enrolled.map(course => course.id));
                return { enrolled, available: courses.filter(course => !enrolledIds.has(course.id)) };
            }).catch(error => {
                // Stop the sibling read when either endpoint fails. Keep this
                // request current so its real error can still reach the UI.
                controller.abort();
                throw error;
            });

            return { promise, isCurrent };
        },
        cancel() {
            activeRequest?.abort();
            activeRequest = null;
            catalog = null;
        },
    };
}
