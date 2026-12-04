<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LessonOrderingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $admin = User::factory()->admin()->create();
        $this->withToken($admin->createToken('test')->plainTextToken);
    }

    private function data(array $overrides = []): array
    {
        return array_merge(['title' => 'Lesson', 'youtube_url' => 'https://youtu.be/abcdefghijk'], $overrides);
    }

    public function test_automatic_order_follows_highest_live_order(): void
    {
        $course = Course::factory()->create();
        Lesson::factory()->create(['course_id' => $course->id, 'order' => 4]);
        Lesson::factory()->create(['course_id' => $course->id, 'order' => 9])->delete();

        $this->postJson("/api/admin/courses/{$course->id}/lessons", $this->data())
            ->assertCreated()->assertJsonPath('order', 5);
    }

    public function test_explicit_equal_order_remains_allowed(): void
    {
        $course = Course::factory()->create();
        Lesson::factory()->create(['course_id' => $course->id, 'order' => 2]);

        $this->postJson("/api/admin/courses/{$course->id}/lessons", $this->data(['order' => 2]))
            ->assertCreated()->assertJsonPath('order', 2);

        $this->assertSame(2, $course->lessons()->where('order', 2)->count());
    }

    public function test_automatic_order_rejects_overflow(): void
    {
        $course = Course::factory()->create();
        Lesson::factory()->create(['course_id' => $course->id, 'order' => 2147483647]);

        $this->postJson("/api/admin/courses/{$course->id}/lessons", $this->data())
            ->assertUnprocessable()->assertJsonValidationErrors('order');
    }

    public function test_explicit_order_rejects_overflow(): void
    {
        $course = Course::factory()->create();
        $this->postJson("/api/admin/courses/{$course->id}/lessons", $this->data(['order' => 2147483648]))
            ->assertUnprocessable()->assertJsonValidationErrors('order');
    }

    public function test_lesson_of_deleted_course_cannot_be_mutated(): void
    {
        $course = Course::factory()->create();
        $lesson = Lesson::factory()->create(['course_id' => $course->id]);
        $course->delete();

        $this->putJson("/api/admin/lessons/{$lesson->id}", $this->data(['order' => 2]))->assertNotFound();
        $this->deleteJson("/api/admin/lessons/{$lesson->id}")->assertNotFound();
        $this->assertSame(1, $lesson->fresh()->order);
    }
}
