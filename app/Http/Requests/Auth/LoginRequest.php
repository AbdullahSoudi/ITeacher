<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'identifier' => ['required', 'string', 'max:150'],
            'password'   => ['required', 'string', 'max:256'],
        ];
    }

    public function messages(): array
    {
        return [
            'identifier.required' => 'يجب إدخال اسم المستخدم أو رمز الطالب.',
            'password.required'   => 'يجب إدخال كلمة المرور.',
        ];
    }
}
