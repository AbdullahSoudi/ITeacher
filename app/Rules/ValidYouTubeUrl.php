<?php

namespace App\Rules;

use App\Support\YouTubeUrl;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class ValidYouTubeUrl implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (YouTubeUrl::videoId($value) === null) {
            $fail('يجب أن يكون الرابط رابط YouTube صحيحاً.');
        }
    }
}
