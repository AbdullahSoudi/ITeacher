<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LessonVideoTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_add_a_valid_url_with_query_parameters_and_null_order(): void
    {
        $admin = User::factory()->admin()->create();
        $course = Course::factory()->create();
        $this->withToken($admin->createToken('test')->plainTextToken);

        $this->postJson("/api/admin/courses/{$course->id}/lessons", [
            'title' => 'Lesson',
            'youtube_url' => 'https://www.youtube.com/watch?t=30&v=abcdefghijk',
            'order' => null,
        ])->assertCreated()->assertJsonPath('order', 1);
    }

    public function test_admin_cannot_create_a_lesson_with_an_invalid_video_id(): void
    {
        $admin = User::factory()->admin()->create();
        $course = Course::factory()->create();
        $this->withToken($admin->createToken('test')->plainTextToken);

        $this->postJson("/api/admin/courses/{$course->id}/lessons", [
            'title' => 'Lesson',
            'youtube_url' => 'https://youtube.com/watch?v=short',
        ])->assertUnprocessable()->assertJsonValidationErrors('youtube_url');
    }

    public function test_student_lesson_response_exposes_the_validated_video_id(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $course = Course::factory()->create(['is_active' => true]);
        $lesson = Lesson::factory()->create([
            'course_id' => $course->id,
            'youtube_url' => 'https://www.youtube.com/watch?t=30&v=abcdefghijk',
        ]);
        $student->courses()->attach($course->id);
        $this->withToken($student->createToken('test')->plainTextToken);

        $this->getJson("/api/student/lessons/{$lesson->id}")
            ->assertOk()->assertJsonPath('youtube_video_id', 'abcdefghijk');
    }
}
