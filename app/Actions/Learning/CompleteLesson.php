<?php

namespace App\Actions\Learning;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class CompleteLesson
{
    public function execute(User $student, Lesson $lesson): LessonProgress
    {
        return DB::transaction(function () use ($student, $lesson) {
            // Match enrollment lock order. Recheck permissions against fresh rows.
            $currentUser = User::whereKey($student->id)->lockForUpdate()->first();
            $course = Course::whereKey($lesson->course_id)->lockForUpdate()->first();
            $current = Lesson::whereKey($lesson->id)->lockForUpdate()->first();
            abort_unless($currentUser && $course && $current, 403);
            $current->setRelation('course', $course);
            Gate::forUser($currentUser)->authorize('complete', $current);

            $progress = LessonProgress::firstOrCreate(
                ['user_id' => $currentUser->id, 'lesson_id' => $current->id],
                ['is_completed' => true, 'completed_at' => now()]
            );
            LessonProgress::whereKey($progress->id)->where('is_completed', false)
                ->update(['is_completed' => true, 'completed_at' => now()]);

            return $progress->refresh();
        }, 3);
    }
}
