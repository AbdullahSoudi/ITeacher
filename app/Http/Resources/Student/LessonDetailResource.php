<?php

namespace App\Http\Resources\Student;

use App\Support\YouTubeUrl;
use Illuminate\Http\Request;

class LessonDetailResource extends LessonResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'course_title' => $this->course->title,
            'youtube_video_id' => YouTubeUrl::videoId($this->youtube_url),
            'prev_lesson_id' => $this->prev_lesson_id,
            'next_lesson_id' => $this->next_lesson_id,
            'course' => $this->course->only(['id', 'title', 'description', 'is_active', 'created_at', 'updated_at', 'deleted_at']),
        ];
    }
}
