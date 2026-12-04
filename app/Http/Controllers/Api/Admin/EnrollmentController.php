<?php

namespace App\Http\Controllers\Api\Admin;

use App\Actions\Admin\ManageEnrollment;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreEnrollmentRequest;
use App\Models\Course;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class EnrollmentController extends Controller
{
    public function __construct(private ManageEnrollment $enrollment) {}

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
        $ids = array_map('intval', $request->validated('course_ids'));
        return response()->json(['enrolled' => $this->enrollment->enroll($student, $ids)], 201);
    }

    public function destroy(User $student, Course $course): JsonResponse
    {
        abort_if($student->role !== 'student', 404);
        $this->enrollment->revoke($student, $course);
        return response()->json(null, 204);
    }
}
