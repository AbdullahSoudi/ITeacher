<?php

namespace Database\Seeders;

use App\Models\Course;
use App\Models\LessonProgress;
use App\Models\User;
use App\Support\DemoMode;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

final class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! DemoMode::isolated()) {
            throw new RuntimeException('Demo seeding requires the dedicated isolated demo database.');
        }

        DB::transaction(function (): void {
            if (User::withTrashed()->exists() || Course::withTrashed()->exists()) {
                if (User::where('email', DemoMode::ADMIN_EMAIL)->exists()
                    && User::where('email', DemoMode::STUDENT_EMAIL)->exists()) {
                    return; // Existing synthetic fixture, do not overwrite.
                }
                throw new RuntimeException('Refusing to seed a non-empty database.');
            }
            User::create(['role' => 'admin', 'name' => 'المعلم التجريبي', 'email' => DemoMode::ADMIN_EMAIL,
                'password' => Str::random(48), 'is_active' => true]);
            $students = collect([
                ['name' => 'طالب تجريبي ١', 'email' => DemoMode::STUDENT_EMAIL, 'student_code' => 'STU-0001', 'is_active' => true],
                ['name' => 'طالب تجريبي ٢', 'student_code' => 'STU-0002', 'is_active' => true],
                ['name' => 'طالب تجريبي ٣', 'student_code' => 'STU-0003', 'is_active' => true],
                ['name' => 'طالب تجريبي ٤', 'student_code' => 'STU-0004', 'is_active' => false],
            ])->map(fn ($data) => User::create($data + ['role' => 'student', 'password' => Str::random(48)]));
            $catalog = [
                ['أساسيات البرمجة', 'مقدمة في التفكير البرمجي ومفاهيم تطوير البرمجيات.', ['مقدمة في البرمجة', 'المتغيرات والأنواع', 'التحكم والتكرار'], '8mAITcNt710', true],
                ['تطوير الويب', 'مفاهيم تطوير صفحات الويب باستخدام JavaScript.', ['مقدمة JavaScript', 'الدوال', 'التعامل مع البيانات'], 'PkZNo7MFNFg', true],
                ['Git و GitHub', 'التعرف على إدارة الإصدارات والعمل الجماعي.', ['مقدمة Git', 'الفروع والدمج'], 'RGOj5yH7evk', true],
                ['مفاهيم متقدمة', 'مثال على كورس غير نشط في لوحة التحكم.', ['درس تجريبي'], 'M7lc1UVf-VE', false],
            ];
            foreach ($catalog as $index => [$title, $description, $titles, $video, $active]) {
                $course = Course::create(['title' => $title, 'description' => $description, 'is_active' => $active]);
                $lessons = collect($titles)->map(fn ($name, $order) => $course->lessons()->create([
                    'title' => $name, 'description' => 'محتوى توضيحي للواجهة. الفيديو مورد تعليمي عام للعرض.',
                    'youtube_url' => 'https://www.youtube.com/watch?v='.$video, 'order' => $order + 1,
                ]));
                if ($active) {
                    $course->students()->attach($students->take($index === 2 ? 2 : 3)->pluck('id')->all());
                    if ($index < 2) {
                        LessonProgress::create(['user_id' => $students[0]->id, 'lesson_id' => $lessons[0]->id,
                            'is_completed' => true, 'completed_at' => now()->subDays(2)]);
                    }
                }
            }
        });
    }
}
