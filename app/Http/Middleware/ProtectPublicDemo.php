<?php

namespace App\Http\Middleware;

use App\Support\DemoMode;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ProtectPublicDemo
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! DemoMode::enabled()) {
            return $next($request);
        }
        abort_unless(DemoMode::isolated(), 503);

        // The public demo is a read-only showcase. Authentication is the only permitted write.
        if (! $request->isMethodSafe() && ! ($request->isMethod('POST')
            && $request->is('api/auth/demo', 'api/auth/session/logout'))) {
            return response()->json([
                'code' => 'DEMO_READ_ONLY',
                'message' => 'هذه نسخة عرض ببيانات وهمية؛ حفظ التعديلات غير متاح.',
            ], 403)->header('Cache-Control', 'no-store, private');
        }

        $response = $next($request);
        $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
        return $response;
    }
}
