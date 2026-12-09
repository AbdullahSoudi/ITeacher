<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EnrollmentBatchEfficiencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_enrolling_and_replaying_one_hundred_courses_uses_bounded_queries(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $singleStudent = User::factory()->student('STU-0001')->create();
        $batchStudent = User::factory()->student('STU-0002')->create();
        $courseIds = Course::factory()->count(100)->create()->modelKeys();
        $singleIds = [$courseIds[0]];
        $batchIds = array_reverse($courseIds);

        $singleQueries = $this->enrollAndCountQueries($singleStudent, $singleIds);
        $batchQueries = $this->enrollAndCountQueries($batchStudent, $batchIds);
        $this->assertLessThanOrEqual($singleQueries + 1, $batchQueries, 'Batch creation queries must not grow per course.');

        $singleReplayQueries = $this->enrollAndCountQueries($singleStudent, $singleIds);
        $batchReplayQueries = $this->enrollAndCountQueries($batchStudent, $batchIds);
        $this->assertLessThanOrEqual($singleReplayQueries + 1, $batchReplayQueries, 'Replay queries must not grow per course.');
        $this->assertDatabaseCount('enrollments', 101);
    }

    public function test_mixed_batch_preserves_existing_rows_request_order_and_replay_timestamps(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $student = User::factory()->student('STU-0001')->create();
        $courses = Course::factory()->count(3)->create();
        $path = "/api/admin/students/{$student->id}/enroll";
        $existing = $this->postJson($path, ['course_ids' => [$courses[0]->id]])
            ->assertCreated()->json('enrolled.0');
        $courseIds = [$courses[2]->id, (string) $courses[0]->id, $courses[1]->id];

        try {
            $this->travel(1)->day();
            $batch = $this->postJson($path, ['course_ids' => $courseIds])
                ->assertCreated()->assertJsonCount(3, 'enrolled')->json('enrolled');
            $this->assertSame(array_map('intval', $courseIds), array_column($batch, 'course_id'));
            $this->assertSame($existing, $batch[1], 'An existing enrollment must keep its ID and timestamps.');

            $this->travel(1)->day();
            $replay = $this->postJson($path, ['course_ids' => $courseIds])
                ->assertCreated()->json('enrolled');
            $this->assertSame($batch, $replay, 'A replay must not update timestamps or replace enrollment IDs.');
            $this->assertDatabaseCount('enrollments', 3);
        } finally {
            $this->travelBack();
        }
    }

    public function test_missing_and_deleted_courses_keep_indexed_errors_without_partial_writes(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $student = User::factory()->student('STU-0001')->create();
        $courses = Course::factory()->count(2)->create();
        $courses[1]->delete();

        $this->postJson("/api/admin/students/{$student->id}/enroll", [
            'course_ids' => [$courses[0]->id, $courses[1]->id, $courses[1]->id + 1],
        ])->assertUnprocessable()->assertJsonValidationErrors(['course_ids.1', 'course_ids.2'])
            ->assertJsonMissingValidationErrors('course_ids.0');
        $this->assertDatabaseCount('enrollments', 0);
    }

    public function test_more_than_one_hundred_courses_is_rejected_without_partial_writes(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $student = User::factory()->student('STU-0001')->create();
        $courseIds = Course::factory()->count(101)->create()->modelKeys();

        $this->postJson("/api/admin/students/{$student->id}/enroll", ['course_ids' => $courseIds])
            ->assertUnprocessable()->assertJsonValidationErrors('course_ids');
        $this->assertDatabaseCount('enrollments', 0);
    }

    private function enrollAndCountQueries(User $student, array $courseIds): int
    {
        DB::enableQueryLog();
        DB::flushQueryLog();
        try {
            $response = $this->postJson("/api/admin/students/{$student->id}/enroll", ['course_ids' => $courseIds])
                ->assertCreated()->assertJsonCount(count($courseIds), 'enrolled');
            $queries = count(DB::getQueryLog());
            $this->assertSame($courseIds, array_column($response->json('enrolled'), 'course_id'));

            return $queries;
        } finally {
            DB::disableQueryLog();
            DB::flushQueryLog();
        }
    }
}
