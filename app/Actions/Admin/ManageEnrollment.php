<?php

namespace App\Actions\Admin;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ManageEnrollment
{
    public function enroll(User $student, array $courseIds): array
    {
        return DB::transaction(function () use ($student, $courseIds) {
            $lockedStudent = User::students()->whereKey($student->id)->lockForUpdate()->firstOrFail();
            $courses = Course::whereIn('id', $courseIds)->orderBy('id')->lockForUpdate()->get(['id']);
            if ($courses->count() !== count($courseIds)) {
                throw ValidationException::withMessages(['course_ids' => 'إحدى الدورات المختارة غير موجودة.']);
            }

            $result = [];
            foreach ($courseIds as $courseId) {
                $result[] = Enrollment::firstOrCreate(['user_id' => $lockedStudent->id, 'course_id' => $courseId]);
            }

            return $result;
        }, 3);
    }

    public function revoke(User $student, Course $course): void
    {
        DB::transaction(function () use ($student, $course) {
            User::students()->whereKey($student->id)->lockForUpdate()->firstOrFail();
            Course::whereKey($course->id)->lockForUpdate()->firstOrFail();
            Enrollment::where('user_id', $student->id)->where('course_id', $course->id)->delete();
        }, 3);
    }
}
