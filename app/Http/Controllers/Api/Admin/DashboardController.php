<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        // Totals represent non-deleted entities, including inactive ones.
        // Progress remains historical when a student is unenrolled, but deleted
        // students, lessons and courses are not included in the live dashboard.
        return response()->json([
            'students' => User::students()->count(),
            'courses' => Course::count(),
            'lessons' => Lesson::whereHas('course')->count(),
            'enrollments' => Enrollment::whereHas('user', fn ($query) => $query->students())
                ->whereHas('course')->count(),
            'completions' => LessonProgress::where('is_completed', true)
                ->whereHas('user', fn ($query) => $query->students())
                ->whereHas('lesson.course')->count(),
        ]);
    }
}
