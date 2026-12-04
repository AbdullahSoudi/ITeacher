// Course summaries contain aggregate counts, not a lessons array.
export function courseProgress(course) {
    const lessonsCount = course.progress?.total ?? course.lessons_count ?? 0;
    const completedCount = course.progress?.completed ?? 0;
    const progress = lessonsCount > 0
        ? Math.max(0, Math.min(100, Math.round(completedCount / lessonsCount * 100)))
        : 0;
    return { lessonsCount, completedCount, progress };
}
