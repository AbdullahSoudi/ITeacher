<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentReadContractTest extends TestCase
{
    use RefreshDatabase;

    public function test_course_summary_query_count_does_not_grow_with_course_count(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        Sanctum::actingAs($student);
        $student->courses()->attach(Course::factory()->create(['is_active' => true]));
        DB::enableQueryLog();
        try {
            $this->getJson('/api/student/courses')->assertOk()->assertJsonCount(1);
            $baseline = count(DB::getQueryLog());
            DB::disableQueryLog();
            $student->courses()->attach(Course::factory()->count(20)->create(['is_active' => true])->modelKeys());
            DB::enableQueryLog();
            DB::flushQueryLog();
            $this->getJson('/api/student/courses')->assertOk()->assertJsonCount(21);
            $this->assertLessThanOrEqual($baseline + 1, count(DB::getQueryLog()));
        } finally {
            DB::disableQueryLog();
            DB::flushQueryLog();
        }
    }

    public function test_progress_excludes_deleted_lessons_and_other_users(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $other = User::factory()->student('STU-0002')->create();
        $course = Course::factory()->create(['is_active' => true]);
        $student->courses()->attach($course);
        $lessons = Lesson::factory()->count(3)->create(['course_id' => $course->id]);
        foreach ([[$student, $lessons[0]], [$student, $lessons[1]], [$other, $lessons[2]]] as [$user, $lesson]) {
            LessonProgress::create(['user_id' => $user->id, 'lesson_id' => $lesson->id, 'is_completed' => true, 'completed_at' => now()]);
        }
        $lessons[1]->delete();
        Sanctum::actingAs($student);

        $this->getJson('/api/student/courses')->assertOk()
            ->assertJsonPath('0.progress', ['completed' => 1, 'total' => 2])
            ->assertJsonMissingPath('0.completed_lessons_count');
        $this->getJson("/api/student/courses/{$course->id}")->assertOk()
            ->assertJsonCount(2, 'lessons')->assertJsonPath('lessons.0.is_completed', true)
            ->assertJsonPath('lessons.1.is_completed', false);
    }

    public function test_neighbor_uses_order_and_id_and_does_not_serialize_sibling_records(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $course = Course::factory()->create(['is_active' => true]);
        $student->courses()->attach($course);
        $first = Lesson::factory()->create(['course_id' => $course->id, 'order' => 2]);
        $middle = Lesson::factory()->create(['course_id' => $course->id, 'order' => 2]);
        Lesson::factory()->create(['course_id' => $course->id, 'order' => 3])->delete();
        $last = Lesson::factory()->create(['course_id' => $course->id, 'order' => 4]);
        Sanctum::actingAs($student);

        $this->getJson("/api/student/lessons/{$middle->id}")->assertOk()
            ->assertJsonPath('prev_lesson_id', $first->id)
            ->assertJsonPath('next_lesson_id', $last->id)
            ->assertJsonPath('course_title', $course->title)
            ->assertJsonMissingPath('course.lessons');
    }

    public function test_policies_reject_inactive_students_and_admins_even_outside_route_middleware(): void
    {
        $student = User::factory()->student('STU-0001')->create(['is_active' => false]);
        $admin = User::factory()->admin()->create();
        $course = Course::factory()->create(['is_active' => true]);
        $lesson = Lesson::factory()->create(['course_id' => $course->id]);
        $student->courses()->attach($course);
        $admin->courses()->attach($course);

        $this->assertFalse(Gate::forUser($student)->allows('view', $course));
        $this->assertFalse(Gate::forUser($student)->allows('complete', $lesson));
        $this->assertFalse(Gate::forUser($admin)->allows('view', $lesson));
    }
}
