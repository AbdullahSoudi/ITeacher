// API for student lesson operations
import { apiRequest } from '../client.js';

// Fetch specific lesson (with is_completed, prev/next ids, course info)
export const fetchLesson = async (lessonId) => {
    return await apiRequest('GET', `/student/lessons/${lessonId}`);
};

// Compatibility export for any callers that still need local URL validation.
export { extractYouTubeVideoId } from '../../utils/youtube.js';
