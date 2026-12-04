<?php

namespace App\Http\Controllers\Api\Student;

use App\Actions\Learning\CompleteLesson;
use App\Http\Controllers\Controller;
use App\Models\Lesson;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProgressController extends Controller
{
    public function complete(Request $request, Lesson $lesson, CompleteLesson $action): JsonResponse
    {
        $progress = $action->execute($request->user(), $lesson);

        return response()->json([
            'message' => 'تم تسجيل الدرس كمكتمل.',
            'is_completed' => true,
            'completed_at' => $progress->completed_at,
        ]);
    }
}
