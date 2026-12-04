<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->assertSupportedDriver();

        DB::transaction(function (): void {
            // Preserve the existing policy: soft-deleted identifiers may be reused.
            // Refuse to silently delete or merge existing records.
            foreach (['phone', 'email'] as $column) {
                $duplicate = DB::table('users')->whereNull('deleted_at')
                    ->whereNotNull($column)->groupBy($column)
                    ->havingRaw('COUNT(*) > 1')->exists();

                if ($duplicate) {
                    throw new RuntimeException("Duplicate live user {$column} values exist. Resolve them before migrating.");
                }
            }

            $max = 0;
            foreach (DB::table('users')->whereNotNull('student_code')->select('student_code')->cursor() as $user) {
                if (! preg_match('/\ASTU-(\d+)\z/', $user->student_code, $match)) {
                    continue;
                }

                $digits = ltrim($match[1], '0') ?: '0';
                $limit = (string) (PHP_INT_MAX - 1);
                if (strlen($digits) > strlen($limit) || (strlen($digits) === strlen($limit) && strcmp($digits, $limit) > 0)) {
                    throw new RuntimeException('Existing student code exceeds the supported sequence range.');
                }

                $max = max($max, (int) $digits);
            }

            DB::statement('CREATE UNIQUE INDEX users_live_phone_unique ON users (phone) WHERE deleted_at IS NULL AND phone IS NOT NULL');
            DB::statement('CREATE UNIQUE INDEX users_live_email_unique ON users (email) WHERE deleted_at IS NULL AND email IS NOT NULL');

            Schema::create('student_code_sequence', function (Blueprint $table): void {
                $table->unsignedInteger('id')->primary();
                $table->unsignedBigInteger('last_value');
            });

            DB::table('student_code_sequence')->insert(['id' => 1, 'last_value' => $max]);
        });
    }

    public function down(): void
    {
        $this->assertSupportedDriver();

        DB::transaction(function (): void {
            Schema::dropIfExists('student_code_sequence');
            DB::statement('DROP INDEX IF EXISTS users_live_phone_unique');
            DB::statement('DROP INDEX IF EXISTS users_live_email_unique');
        });
    }

    private function assertSupportedDriver(): void
    {
        if (! in_array(DB::connection()->getDriverName(), ['sqlite', 'pgsql'], true)) {
            throw new RuntimeException('This migration requires SQLite or PostgreSQL partial unique indexes. Other engines need an explicit equivalent migration.');
        }
    }
};
