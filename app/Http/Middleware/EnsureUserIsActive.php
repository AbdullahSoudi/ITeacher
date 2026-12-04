<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\TransientToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || ! $user->is_active) {
            return response()->json(['code' => 'ACCOUNT_INACTIVE', 'message' => 'الحساب غير نشط. تواصل مع المعلم.'], 403);
        }

        if ($user->currentAccessToken() instanceof TransientToken) {
            if (! $request->hasSession()) {
                return response()->json(['code' => 'SESSION_INVALID', 'message' => 'انتهت الجلسة.'], 401);
            }
            if ((int) $request->session()->get('auth_version', 0) !== (int) $user->auth_version
                || (int) $request->session()->get('auth_expires_at', 0) <= now()->timestamp) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
                return response()->json(['code' => 'SESSION_INVALID', 'message' => 'انتهت الجلسة.'], 401);
            }
        }

        return $next($request);
    }
}
