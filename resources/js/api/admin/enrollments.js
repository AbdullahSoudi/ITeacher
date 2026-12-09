// API for admin enrollment operations
import { apiRequest } from '../client.js';

// Lightweight course options omit aggregate counts and paginate 100 at a time.
export const fetchAvailableCourses = async ({ signal } = {}) => {
    const courses = [];
    let page = 1;
    let lastPage = 1;
    do {
        signal?.throwIfAborted();
        const data = await apiRequest('GET', `/admin/courses/options?page=${page}`, null, { signal });
        signal?.throwIfAborted();
        courses.push(...(data.data || []));
        lastPage = data.last_page ?? 1;
        page += 1;
    } while (page <= lastPage);
    return courses;
};

// Fetch enrollments for a specific student — backend returns course objects
export const fetchStudentEnrollments = async (studentId, { signal } = {}) => {
    return await apiRequest('GET', `/admin/students/${studentId}/enrollments`, null, { signal });
};

// Enroll a student in courses (bulk)
export const enrollStudentInCourses = async (studentId, courseIds) => {
    return await apiRequest('POST', `/admin/students/${studentId}/enroll`, {
        course_ids: courseIds,
    });
};

// Revoke enrollment — backend route: DELETE /api/admin/students/{student}/enroll/{course}
export const revokeEnrollment = async (studentId, courseId) => {
    return await apiRequest('DELETE', `/admin/students/${studentId}/enroll/${courseId}`);
};
