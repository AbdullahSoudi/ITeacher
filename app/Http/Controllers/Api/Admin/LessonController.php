<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreLessonRequest;
use App\Http\Requests\Admin\UpdateLessonRequest;
use App\Models\Course;
use App\Models\Lesson;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LessonController extends Controller
{
    public function index(Course $course): JsonResponse
    {
        return response()->json($course->lessons);
    }

    public function store(StoreLessonRequest $request, Course $course): JsonResponse
    {
        $lesson = DB::transaction(function () use ($request, $course) {
            $lockedCourse = Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            $order = $request->validated('order');

            if ($order === null) {
                $maxOrder = $lockedCourse->lessons()->max('order') ?? 0;
                if ($maxOrder >= 2147483647) {
                    throw ValidationException::withMessages(['order' => 'تم الوصول إلى الحد الأقصى لترتيب الدروس.']);
                }
                $order = $maxOrder + 1;
            }

            return $lockedCourse->lessons()->create([
                'title'       => $request->validated('title'),
                'youtube_url' => $request->validated('youtube_url'),
                'description' => $request->validated('description'),
                'order'       => $order,
            ]);
        }, 3);

        return response()->json($lesson, 201);
    }

    public function update(UpdateLessonRequest $request, Lesson $lesson): JsonResponse
    {
        $updated = DB::transaction(function () use ($request, $lesson) {
            Course::whereKey($lesson->course_id)->lockForUpdate()->firstOrFail();
            $current = Lesson::whereKey($lesson->id)->lockForUpdate()->firstOrFail();
            $current->update($request->validated());

            return $current;
        }, 3);

        return response()->json($updated);
    }

    public function destroy(Lesson $lesson): JsonResponse
    {
        DB::transaction(function () use ($lesson) {
            Course::whereKey($lesson->course_id)->lockForUpdate()->firstOrFail();
            Lesson::whereKey($lesson->id)->lockForUpdate()->firstOrFail()->delete();
        }, 3);

        return response()->json(null, 204);
    }
}
