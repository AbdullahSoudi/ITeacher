<?php

namespace App\Queries;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

class StudentLearningQueries
{
    public function courses(User $student): Collection
    {
        return Course::active()
            ->whereHas('enrollments', fn ($query) => $query->where('user_id', $student->id))
            ->withCount(['lessons', 'lessonProgress as completed_lessons_count' => fn ($query) =>
                $query->where('lesson_progress.user_id', $student->id)->where('is_completed', true)])
            ->orderBy('id')->get();
    }

    public function lessons(User $student, Course $course): Collection
    {
        return $course->lessons()->withExists(['progress as is_completed' => fn ($query) =>
            $query->where('user_id', $student->id)->where('is_completed', true)])->get();
    }

    public function lesson(User $student, Lesson $lesson): Lesson
    {
        $lesson->loadExists(['progress as is_completed' => fn ($query) =>
            $query->where('user_id', $student->id)->where('is_completed', true)]);

        $lesson->prev_lesson_id = $this->neighbor($lesson, '<', 'desc');
        $lesson->next_lesson_id = $this->neighbor($lesson, '>', 'asc');

        return $lesson;
    }

    private function neighbor(Lesson $lesson, string $operator, string $direction): ?int
    {
        return Lesson::where('course_id', $lesson->course_id)
            ->where(fn ($query) => $query->where('order', $operator, $lesson->order)
                ->orWhere(fn ($same) => $same->where('order', $lesson->order)
                    ->where('id', $operator, $lesson->id)))
            ->orderBy('order', $direction)->orderBy('id', $direction)->value('id');
    }
}
