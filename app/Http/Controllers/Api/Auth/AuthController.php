<?php

namespace App\Http\Controllers\Api\Auth;

use App\Actions\Auth\AuthenticateUser;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\TransientToken;
use Symfony\Component\HttpFoundation\Response;

class AuthController extends Controller
{
    public function login(LoginRequest $request, AuthenticateUser $auth): JsonResponse
    {
        $result = $auth->issueBearer($request->validated('identifier'), $request->validated('password'));

        return response()->json(['token' => $result['token'], 'user' => $this->profile($result['user'])])
            ->header('Cache-Control', 'no-store, private');
    }

    public function sessionLogin(LoginRequest $request, AuthenticateUser $auth): JsonResponse
    {
        $user = $auth->forSession($request->validated('identifier'), $request->validated('password'));
        Auth::guard('web')->login($user);
        $request->session()->regenerate();
        $request->session()->put([
            'auth_version' => (int) $user->auth_version,
            'auth_expires_at' => now()->addHours(12)->timestamp,
        ]);

        return response()->json(['user' => $this->profile($user)])
            ->header('Cache-Control', 'no-store, private');
    }

    public function sessionLogout(Request $request): Response
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    public function logout(Request $request): Response
    {
        $token = $request->user()->currentAccessToken();
        if ($token instanceof TransientToken) {
            abort_unless($request->hasSession(), 401);
            return $this->sessionLogout($request);
        }
        $token?->delete();

        return response()->noContent();
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json($this->profile($user) + [
            'phone' => $user->phone, 'is_active' => $user->is_active,
        ])->header('Cache-Control', 'no-store, private');
    }

    private function profile(User $user): array
    {
        return [
            'id' => $user->id, 'name' => $user->name,
            'role' => $user->role, 'student_code' => $user->student_code,
        ];
    }
}
