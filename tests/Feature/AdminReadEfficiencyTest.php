<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminReadEfficiencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_course_options_are_bounded_and_do_not_load_counts(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        Course::factory()->count(105)->create();
        Course::factory()->create()->delete();

        $this->getJson('/api/admin/courses/options')->assertOk()
            ->assertJsonCount(100, 'data')->assertJsonPath('total', 105)
            ->assertJsonPath('last_page', 2)
            ->assertJsonMissingPath('data.0.enrollments_count')
            ->assertJsonMissingPath('data.0.lessons_count');
        $this->getJson('/api/admin/courses/options?page=2')->assertOk()
            ->assertJsonCount(5, 'data');
    }

    public function test_admin_counts_match_live_relationships(): void
    {
        $admin = User::factory()->admin()->create();
        $student = User::factory()->student('STU-0001')->create();
        $deletedStudent = User::factory()->student('STU-0002')->create();
        $course = Course::factory()->create();
        $deletedCourse = Course::factory()->create();
        $student->courses()->attach([$course->id, $deletedCourse->id]);
        $deletedStudent->courses()->attach($course);
        $deletedStudent->delete();
        $deletedCourse->delete();
        Sanctum::actingAs($admin);

        $this->getJson('/api/admin/courses')->assertOk()
            ->assertJsonPath('data.0.enrollments_count', 1);
        $this->getJson('/api/admin/students')->assertOk()
            ->assertJsonPath('data.0.enrollments_count', 1);
        $this->getJson("/api/admin/students/{$student->id}")->assertOk()
            ->assertJsonPath('enrollments_count', 1)->assertJsonCount(1, 'enrollments');
    }

    public function test_lookup_indexes_are_created_and_reversible(): void
    {
        $migration = require database_path('migrations/2026_12_04_000002_add_learning_lookup_indexes.php');
        $names = fn ($table) => array_column(DB::select("PRAGMA index_list({$table})"), 'name');
        $this->assertContains('enrollments_course_user_idx', $names('enrollments'));
        $this->assertContains('progress_lesson_user_idx', $names('lesson_progress'));
        $migration->down();
        $this->assertNotContains('enrollments_course_user_idx', $names('enrollments'));
        $this->assertNotContains('progress_lesson_user_idx', $names('lesson_progress'));
        $migration->up();
        $this->assertContains('progress_lesson_user_idx', $names('lesson_progress'));
    }
}
