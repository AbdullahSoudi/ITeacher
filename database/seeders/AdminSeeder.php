<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $existing = User::where('role', 'admin')->lockForUpdate()->first();
            $email = env('ADMIN_EMAIL');
            if ($existing) {
                if ($email && $email !== $existing->email) {
                    throw new RuntimeException('An admin already exists. Change credentials through an explicit maintenance operation.');
                }
                $this->command?->info('Admin already exists; credentials unchanged.');
                return;
            }

            $password = env('ADMIN_PASSWORD');
            if (! is_string($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL)
                || ! is_string($password) || strlen($password) < 12 || strlen($password) > 72) {
                throw new RuntimeException('Set a valid ADMIN_EMAIL and 12–72 byte ADMIN_PASSWORD before first seeding.');
            }

            User::create([
                'name' => 'المعلم', 'email' => $email, 'role' => 'admin',
                'password' => Hash::make($password), 'is_active' => true,
            ]);
            $this->command?->info('Admin account created.');
        }, 3);
    }
}
