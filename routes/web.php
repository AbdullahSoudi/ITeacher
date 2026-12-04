<?php

use App\Http\Controllers\Api\Auth\AuthController;
use App\Http\Controllers\Api\Auth\DemoLoginController;
use Illuminate\Support\Facades\Route;

// First-party browser login/logout use the web session and CSRF middleware.
Route::post('/api/auth/session', [AuthController::class, 'sessionLogin'])->middleware('throttle:login');
Route::post('/api/auth/demo', DemoLoginController::class)->middleware('throttle:15,1');
Route::post('/api/auth/session/logout', [AuthController::class, 'sessionLogout']);

Route::get('/', function () {
    return view('app');
});

Route::get('/{any}', function () {
    return view('app');
})->where('any', '^(?!api(?:/|$)|sanctum(?:/|$)).*');
