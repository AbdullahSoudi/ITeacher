<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Existing unique indexes are user-first. These support course/lesson-first reads.
        Schema::table('enrollments', function (Blueprint $table): void {
            $table->index(['course_id', 'user_id'], 'enrollments_course_user_idx');
        });
        Schema::table('lesson_progress', function (Blueprint $table): void {
            $table->index(['lesson_id', 'user_id'], 'progress_lesson_user_idx');
        });
        Schema::table('users', function (Blueprint $table): void {
            $table->index(['role', 'deleted_at', 'created_at', 'id'], 'users_role_live_created_idx');
        });
        Schema::table('courses', function (Blueprint $table): void {
            $table->index(['deleted_at', 'created_at', 'id'], 'courses_live_created_idx');
        });
    }

    public function down(): void
    {
        Schema::table('courses', fn (Blueprint $table) => $table->dropIndex('courses_live_created_idx'));
        Schema::table('users', fn (Blueprint $table) => $table->dropIndex('users_role_live_created_idx'));
        Schema::table('lesson_progress', fn (Blueprint $table) => $table->dropIndex('progress_lesson_user_idx'));
        Schema::table('enrollments', fn (Blueprint $table) => $table->dropIndex('enrollments_course_user_idx'));
    }
};
