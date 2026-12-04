<?php

namespace App\Http\Controllers\Api\Auth;

use App\Models\User;
use App\Support\DemoMode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

final class DemoLoginController
{
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless(DemoMode::isolated(), 404);
        $role = $request->validate(['role' => 'required|in:admin,student'])['role'];
        $user = User::where('role', $role)->where('email', $role === 'admin' ? DemoMode::ADMIN_EMAIL : DemoMode::STUDENT_EMAIL)
            ->where('is_active', true)->firstOrFail();

        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $request->session()->put([
            'auth_version' => (int) $user->auth_version,
            'auth_expires_at' => now()->addMinutes(30)->timestamp,
        ]);

        return response()->json(['user' => [
            'id' => $user->id, 'name' => $user->name,
            'role' => $user->role, 'student_code' => $user->student_code,
        ]])->header('Cache-Control', 'no-store, private');
    }
}
