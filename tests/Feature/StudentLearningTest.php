<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentLearningTest extends TestCase
{
    use RefreshDatabase;

    private function scenario(): array
    {
        $student = User::factory()->student('STU-0001')->create();
        $course = Course::factory()->create(['is_active' => true]);
        $first = Lesson::factory()->create(['course_id' => $course->id, 'order' => 1]);
        $second = Lesson::factory()->create(['course_id' => $course->id, 'order' => 2]);
        $student->courses()->attach($course->id);
        $this->withToken($student->createToken('test')->plainTextToken);

        return [$student, $course, $first, $second];
    }

    public function test_student_course_summary_contains_progress_counts(): void
    {
        [$student, $course, $first] = $this->scenario();
        LessonProgress::create([
            'user_id' => $student->id,
            'lesson_id' => $first->id,
            'is_completed' => true,
            'completed_at' => now(),
        ]);

        $this->getJson('/api/student/courses')->assertOk()
            ->assertJsonPath('0.id', $course->id)
            ->assertJsonPath('0.lessons_count', 2)
            ->assertJsonPath('0.progress.completed', 1)
            ->assertJsonPath('0.progress.total', 2);
    }

    public function test_lesson_navigation_contains_previous_and_next_ids(): void
    {
        [, $course, $first, $second] = $this->scenario();

        $this->getJson("/api/student/lessons/{$second->id}")->assertOk()
            ->assertJsonPath('prev_lesson_id', $first->id)
            ->assertJsonPath('next_lesson_id', null)
            ->assertJsonPath('course_title', $course->title);
    }

    public function test_deleted_course_lessons_are_inaccessible(): void
    {
        [, $course, $first] = $this->scenario();
        $course->delete();

        $this->getJson("/api/student/lessons/{$first->id}")->assertForbidden();
    }

    public function test_deleted_course_lessons_cannot_be_completed(): void
    {
        [, $course, $first] = $this->scenario();
        $course->delete();

        $this->postJson("/api/student/lessons/{$first->id}/complete")->assertForbidden();
    }

    public function test_unenrolled_student_cannot_access_lesson(): void
    {
        [$student, $course, $first] = $this->scenario();
        $student->courses()->detach($course->id);

        $this->getJson("/api/student/lessons/{$first->id}")->assertForbidden();
    }

    public function test_completion_is_idempotent_and_preserves_timestamp(): void
    {
        [$student, , $first] = $this->scenario();

        $this->postJson("/api/student/lessons/{$first->id}/complete")->assertOk()
            ->assertJsonPath('is_completed', true);
        $completed = LessonProgress::where('user_id', $student->id)
            ->where('lesson_id', $first->id)->firstOrFail()->completed_at;

        $this->travel(5)->minutes();
        $this->postJson("/api/student/lessons/{$first->id}/complete")->assertOk();

        $this->assertDatabaseCount('lesson_progress', 1);
        $this->assertTrue($completed->equalTo(LessonProgress::firstOrFail()->completed_at));
    }
}
