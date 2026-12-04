<?php

namespace App\Http\Requests\Admin;

use App\Rules\ValidYouTubeUrl;
use Illuminate\Foundation\Http\FormRequest;

class UpdateLessonRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'title'       => ['required', 'string', 'max:200'],
            'youtube_url' => ['bail', 'required', 'string', 'max:2048', new ValidYouTubeUrl()],
            'description' => ['nullable', 'string'],
            'order'       => ['required', 'integer', 'min:1', 'max:2147483647'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required'       => 'عنوان الدرس مطلوب.',
            'youtube_url.required' => 'رابط YouTube مطلوب.',
            'order.required'       => 'ترتيب الدرس مطلوب.',
        ];
    }
}
