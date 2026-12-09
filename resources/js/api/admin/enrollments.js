// API for admin enrollment operations
import { apiRequest } from '../client.js';

// Fetch one lightweight page (up to 100 courses). The dialog requests later
// pages only when the user chooses to display more options.
export const fetchCourseOptionsPage = (page = 1, { signal } = {}) =>
    apiRequest('GET', `/admin/courses/options?page=${page}`, null, { signal });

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
