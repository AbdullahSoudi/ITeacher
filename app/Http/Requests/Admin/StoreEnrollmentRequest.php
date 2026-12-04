<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEnrollmentRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'course_ids'   => ['required', 'array', 'list', 'min:1', 'max:100'],
            'course_ids.*' => ['bail', 'required', 'integer', 'min:1', 'distinct', Rule::exists('courses', 'id')->whereNull('deleted_at')],
        ];
    }

    public function messages(): array
    {
        return [
            'course_ids.required' => 'يجب اختيار دورة واحدة على الأقل.',
            'course_ids.array'    => 'يجب أن تكون الدورات مصفوفة.',
            'course_ids.list'     => 'يجب إرسال قائمة دورات.',
            'course_ids.max'      => 'يمكن تسجيل 100 دورة كحد أقصى في الطلب الواحد.',
            'course_ids.*.distinct' => 'لا يمكن تكرار الدورة في الطلب نفسه.',
            'course_ids.*.integer' => 'معرّفات الدورات يجب أن تكون أرقاماً.',
            'course_ids.*.exists'  => 'إحدى الدورات المختارة غير موجودة.',
        ];
    }
}
