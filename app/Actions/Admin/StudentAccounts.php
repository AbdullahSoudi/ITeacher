<?php

namespace App\Actions\Admin;

use App\Models\User;
use App\Support\StudentCodeSequence;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StudentAccounts
{
    public function create(array $data): array
    {
        $plainPassword = Str::random(10);
        $passwordHash = Hash::make($plainPassword);
        

        try {
            $student = DB::transaction(fn () => User::create([
                'name'         => $data['name'],
                'phone'        => $data['phone'],
                'role'         => 'student',
                'student_code' => StudentCodeSequence::next(),
                'password'     => $passwordHash,
                'is_active'    => true,
            ]), 3);
        } catch (UniqueConstraintViolationException $exception) {
            if (User::where('phone', $data['phone'])->exists()) {
                throw ValidationException::withMessages(['phone' => 'رقم الهاتف مستخدم بالفعل.']);
            }
            throw $exception;
        }

        return [
            'student'            => $student,
            'generated_password' => $plainPassword,
        ];
    }

    public function update(User $student, array $data): User
    {
        try {
            DB::transaction(function () use ($student, $data) {
                $student = User::students()->whereKey($student->id)->lockForUpdate()->firstOrFail();
                $student->update($data);

                if (! $student->is_active) {
                    $student->tokens()->delete();
                }
            }, 3);
        } catch (UniqueConstraintViolationException $exception) {
            if (User::where('phone', $data['phone'])
                ->whereKeyNot($student->id)->exists()) {
                throw ValidationException::withMessages(['phone' => 'رقم الهاتف مستخدم بالفعل.']);
            }
            throw $exception;
        }

        return $student->refresh();
    }

    public function delete(User $student): void
    {
        DB::transaction(function () use ($student) {
            $student = User::students()->whereKey($student->id)->lockForUpdate()->firstOrFail();
            $student->tokens()->delete();
            $student->delete();
        });
    }

    public function resetPassword(User $student): string
    {
        $plainPassword = Str::random(10);
        DB::transaction(function () use ($student, $plainPassword) {
            $student = User::students()->whereKey($student->id)->lockForUpdate()->firstOrFail();
            $student->update(['password' => Hash::make($plainPassword)]);
            $student->tokens()->delete();
        });

        return $plainPassword;
    }
}
