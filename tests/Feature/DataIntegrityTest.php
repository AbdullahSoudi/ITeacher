<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DataIntegrityTest extends TestCase
{
    use RefreshDatabase;

    private function loginAdmin(): void
    {
        $admin = User::factory()->admin()->create();
        $this->withToken($admin->createToken('test')->plainTextToken);
    }

    public function test_student_codes_are_allocated_and_never_reused_after_deletion(): void
    {
        $this->loginAdmin();

        $first = $this->postJson('/api/admin/students', ['name' => 'First', 'phone' => '0501000001'])
            ->assertCreated()->assertJsonPath('student.student_code', 'STU-0001')->json('student');
        $this->deleteJson('/api/admin/students/'.$first['id'])->assertNoContent();
        $this->postJson('/api/admin/students', ['name' => 'Second', 'phone' => '0501000001'])
            ->assertCreated()->assertJsonPath('student.student_code', 'STU-0002');
    }

    public function test_sequence_skips_a_code_imported_outside_allocator(): void
    {
        $this->loginAdmin();
        User::factory()->student('STU-0001')->create();

        $this->postJson('/api/admin/students', ['name' => 'New', 'phone' => '0501000002'])
            ->assertCreated()->assertJsonPath('student.student_code', 'STU-0002');
    }

    public function test_database_enforces_phone_uniqueness_without_http_validation(): void
    {
        User::factory()->student('STU-0001')->create(['phone' => '0501000001']);
        $this->expectException(UniqueConstraintViolationException::class);
        User::factory()->student('STU-0002')->create(['phone' => '0501000001']);
    }

    public function test_database_enforces_live_email_uniqueness(): void
    {
        User::factory()->admin()->create();
        $this->expectException(UniqueConstraintViolationException::class);
        User::factory()->admin()->create(['phone' => '0501000002']);
    }

    public function test_student_phone_can_be_reused_after_soft_delete_but_not_deactivation(): void
    {
        $this->loginAdmin();
        $old = User::factory()->student('STU-0010')->create(['phone' => '0501000001', 'is_active' => false]);

        $this->postJson('/api/admin/students', ['name' => 'New', 'phone' => $old->phone])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');

        $old->delete();
        $this->postJson('/api/admin/students', ['name' => 'New', 'phone' => $old->phone])->assertCreated();
    }

    public function test_bulk_enrollment_is_idempotent_across_requests(): void
    {
        $this->loginAdmin();
        $student = User::factory()->student('STU-0001')->create();
        $courses = Course::factory()->count(2)->create();
        $path = "/api/admin/students/{$student->id}/enroll";
        $data = ['course_ids' => $courses->modelKeys()];

        $this->postJson($path, $data)->assertCreated();
        $this->postJson($path, $data)->assertCreated();
        $this->assertDatabaseCount('enrollments', 2);
    }

    public function test_bulk_enrollment_rejects_deleted_courses_without_partial_writes(): void
    {
        $this->loginAdmin();
        $student = User::factory()->student('STU-0001')->create();
        $courses = Course::factory()->count(2)->create();
        $courses[1]->delete();

        $this->postJson("/api/admin/students/{$student->id}/enroll", ['course_ids' => $courses->modelKeys()])
            ->assertUnprocessable()->assertJsonValidationErrors('course_ids.1');
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_bulk_enrollment_rejects_duplicate_ids(): void
    {
        $this->loginAdmin();
        $student = User::factory()->student('STU-0001')->create();
        $course = Course::factory()->create();

        $this->postJson("/api/admin/students/{$student->id}/enroll", ['course_ids' => [$course->id, (string) $course->id]])
            ->assertUnprocessable()->assertJsonValidationErrors('course_ids.1');
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_bulk_enrollment_rolls_back_if_the_second_insert_fails(): void
    {
        $this->loginAdmin();
        $student = User::factory()->student('STU-0001')->create();
        $courses = Course::factory()->count(2)->create();
        $secondId = (int) $courses[1]->id;

        DB::unprepared("CREATE TRIGGER test_abort_enrollment BEFORE INSERT ON enrollments
            WHEN NEW.course_id = {$secondId} BEGIN SELECT RAISE(ABORT, 'test rollback'); END");

        try {
            $this->postJson("/api/admin/students/{$student->id}/enroll", ['course_ids' => $courses->modelKeys()])
                ->assertStatus(500);
            $this->assertDatabaseCount('enrollments', 0);
        } finally {
            DB::unprepared('DROP TRIGGER IF EXISTS test_abort_enrollment');
        }
    }

    public function test_duplicate_lesson_order_has_a_deterministic_tie_break(): void
    {
        $course = Course::factory()->create();
        $first = Lesson::factory()->create(['course_id' => $course->id, 'order' => 1]);
        $second = Lesson::factory()->create(['course_id' => $course->id, 'order' => 1]);

        $this->assertSame([$first->id, $second->id], $course->lessons()->pluck('id')->all());
    }

    public function test_upgrade_seeds_sequence_from_existing_deleted_and_live_codes(): void
    {
        $migration = require database_path('migrations/2026_12_04_000001_enforce_live_user_uniqueness_and_student_code_sequence.php');
        $migration->down();
        $this->loginAdmin();
        $deleted = User::factory()->student('STU-0042')->create();
        $deleted->delete();
        User::factory()->student('STU-0010')->create();

        $migration->up();

        $this->postJson('/api/admin/students', ['name' => 'New', 'phone' => '0501000001'])
            ->assertCreated()->assertJsonPath('student.student_code', 'STU-0043');
        $this->assertSoftDeleted($deleted);
    }

    public function test_upgrade_refuses_duplicate_live_phone_data_without_deleting_records(): void
    {
        $migration = require database_path('migrations/2026_12_04_000001_enforce_live_user_uniqueness_and_student_code_sequence.php');
        $migration->down();
        User::factory()->student('STU-0001')->create(['phone' => '0501000001']);
        User::factory()->student('STU-0002')->create(['phone' => '0501000001']);

        try {
            $migration->up();
            $this->fail('Migration must refuse duplicate data');
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString('Duplicate live user phone', $exception->getMessage());
            $this->assertDatabaseCount('users', 2);
        }
    }
}
