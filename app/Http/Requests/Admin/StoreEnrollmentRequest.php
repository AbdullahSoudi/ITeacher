<?php

namespace App\Http\Requests\Admin;

use App\Models\Course;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreEnrollmentRequest extends FormRequest
{
    public function authorize(): bool { return true; }

    public function rules(): array
    {
        return [
            'course_ids'   => ['required', 'array', 'list', 'min:1', 'max:100'],
            'course_ids.*' => ['bail', 'required', 'integer', 'min:1', 'distinct'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $ids = $this->input('course_ids');
            $existingIds = Course::whereIn('id', $ids)->pluck('id')->flip();
            foreach ($ids as $index => $id) {
                if (! $existingIds->has((int) $id)) {
                    $validator->errors()->add("course_ids.{$index}", 'إحدى الدورات المختارة غير موجودة.');
                }
            }
        }];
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
        ];
    }
}
