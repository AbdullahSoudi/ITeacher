<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreEnrollmentRequest;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class EnrollmentController extends Controller
{
    public function index(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        // Return course objects directly so the frontend can use course.id and course.title
        $courses = $student->courses()->select('courses.id', 'courses.title', 'courses.description', 'courses.is_active')->get();

        return response()->json($courses);
    }

    public function store(StoreEnrollmentRequest $request, User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        $courseIds = array_map('intval', $request->validated('course_ids'));

        $enrolled = DB::transaction(function () use ($student, $courseIds) {
            // Re-check after validation, inside the write transaction. Lock in ID order.
            $lockedStudent = User::students()->whereKey($student->id)->lockForUpdate()->firstOrFail();
            $courses = Course::whereIn('id', $courseIds)->orderBy('id')->lockForUpdate()->get(['id']);

            if ($courses->count() !== count($courseIds)) {
                throw ValidationException::withMessages(['course_ids' => 'إحدى الدورات المختارة غير موجودة.']);
            }

            $result = [];
            foreach ($courseIds as $courseId) {
                $result[] = Enrollment::firstOrCreate([
                    'user_id'   => $lockedStudent->id,
                    'course_id' => $courseId,
                ]);
            }

            return $result;
        }, 3);

        return response()->json(['enrolled' => $enrolled], 201);
    }

    public function destroy(User $student, Course $course): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        Enrollment::where('user_id', $student->id)
                  ->where('course_id', $course->id)
                  ->delete();

        return response()->json(null, 204);
    }
}
