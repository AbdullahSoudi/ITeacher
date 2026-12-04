import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractYouTubeVideoId } from '../../resources/js/utils/youtube.js';
import { validateYouTubeUrl } from '../../resources/js/api/admin/lessons.js';
import { courseProgress } from '../../resources/js/utils/progress.js';

const cases = JSON.parse(readFileSync(new URL('../fixtures/youtube-urls.json', import.meta.url), 'utf8'));
for (const [url, expected] of cases) {
    test('YouTube contract: ' + url, () => {
        assert.equal(extractYouTubeVideoId(url), expected);
        assert.equal(validateYouTubeUrl(url), expected !== null);
    });
}
test('course summary uses API counts without a lessons array', () => {
    assert.deepEqual(courseProgress({ lessons_count: 10, progress: { total: 10, completed: 7 } }),
        { lessonsCount: 10, completedCount: 7, progress: 70 });
});
test('course with no lessons has zero progress', () => {
    assert.deepEqual(courseProgress({ progress: { total: 0, completed: 0 } }),
        { lessonsCount: 0, completedCount: 0, progress: 0 });
});
test('course summary falls back to lessons_count', () => {
    assert.deepEqual(courseProgress({ lessons_count: 4 }),
        { lessonsCount: 4, completedCount: 0, progress: 0 });
});
