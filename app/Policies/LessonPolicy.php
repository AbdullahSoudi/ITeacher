<?php

namespace App\Policies;

use App\Models\Lesson;
use App\Models\User;

class LessonPolicy
{
    public function __construct(private CoursePolicy $courses) {}

    public function view(User $user, Lesson $lesson): bool
    {
        return ! $lesson->trashed() && $lesson->course !== null
            && $this->courses->view($user, $lesson->course);
    }

    public function complete(User $user, Lesson $lesson): bool
    {
        return $this->view($user, $lesson);
    }
}
