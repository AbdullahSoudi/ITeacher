<?php

namespace App\Actions\Auth;

use App\Models\User;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthenticateUser
{
    public function forSession(string $identifier, string $password): User
    {
        return DB::transaction(fn () => $this->verifiedUser($identifier, $password), 3);
    }

    public function issueBearer(string $identifier, string $password): array
    {
        return DB::transaction(function () use ($identifier, $password) {
            $user = $this->verifiedUser($identifier, $password);
            return ['user' => $user, 'token' => $user->createToken('api-token')->plainTextToken];
        }, 3);
    }

    private function verifiedUser(string $identifier, string $password): User
    {
        $user = User::students()->where('student_code', $identifier)->lockForUpdate()->first()
            ?? User::where('role', 'admin')->where('email', $identifier)->lockForUpdate()->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            throw new HttpResponseException(response()->json(['message' => 'بيانات تسجيل الدخول غير صحيحة.'], 422));
        }
        if (! $user->is_active) {
            throw new HttpResponseException(response()->json(['code' => 'ACCOUNT_INACTIVE', 'message' => 'الحساب غير نشط. تواصل مع المعلم.'], 403));
        }

        return $user;
    }
}
