<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardMetricsTest extends TestCase
{
    use RefreshDatabase;

    public function test_metrics_count_live_entities_and_retain_live_historical_completions(): void
    {
        $admin = User::factory()->admin()->create();
        $student = User::factory()->student('STU-0001')->create(['is_active' => false]);
        $removedStudent = User::factory()->student('STU-0002')->create();
        $course = Course::factory()->create(['is_active' => false]);
        $removedCourse = Course::factory()->create();
        $lesson = Lesson::factory()->create(['course_id' => $course->id]);
        $removedLesson = Lesson::factory()->create(['course_id' => $course->id]);
        $orphanedLesson = Lesson::factory()->create(['course_id' => $removedCourse->id]);

        $student->courses()->attach([$course->id, $removedCourse->id]);
        $removedStudent->courses()->attach($course->id);
        foreach ([[$student, $lesson], [$student, $removedLesson], [$student, $orphanedLesson], [$removedStudent, $lesson]] as [$user, $item]) {
            LessonProgress::create([
                'user_id' => $user->id,
                'lesson_id' => $item->id,
                'is_completed' => true,
                'completed_at' => now(),
            ]);
        }
        $removedStudent->delete();
        $removedCourse->delete();
        $removedLesson->delete();

        $this->withToken($admin->createToken('test')->plainTextToken)
            ->getJson('/api/admin/dashboard')->assertOk()->assertExactJson([
                'students' => 1, 'courses' => 1, 'lessons' => 1,
                'enrollments' => 1, 'completions' => 1,
            ]);

        $student->courses()->detach($course->id);
        $this->getJson('/api/admin/dashboard')->assertOk()->assertExactJson([
            'students' => 1, 'courses' => 1, 'lessons' => 1,
            'enrollments' => 0, 'completions' => 1,
        ]);
    }
}
