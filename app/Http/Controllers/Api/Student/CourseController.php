<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\Student\CourseSummaryResource;
use App\Http\Resources\Student\LessonResource;
use App\Models\Course;
use App\Queries\StudentLearningQueries;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CourseController extends Controller
{
    public function __construct(private StudentLearningQueries $queries) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json(CourseSummaryResource::collection($this->queries->courses($request->user()))->resolve($request));
    }

    public function show(Request $request, Course $course): JsonResponse
    {
        Gate::authorize('view', $course);

        return response()->json([
            'id' => $course->id,
            'title' => $course->title,
            'description' => $course->description,
            'is_active' => $course->is_active,
            'lessons' => LessonResource::collection($this->queries->lessons($request->user(), $course))->resolve($request),
        ]);
    }
}
