<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\Student\LessonDetailResource;
use App\Models\Lesson;
use App\Queries\StudentLearningQueries;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class LessonController extends Controller
{
    public function show(Request $request, Lesson $lesson, StudentLearningQueries $queries): JsonResponse
    {
        Gate::authorize('view', $lesson);

        return response()->json((new LessonDetailResource($queries->lesson($request->user(), $lesson)))->resolve($request));
    }
}
