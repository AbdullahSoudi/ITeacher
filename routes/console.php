<?php

use App\Models\User;
use App\Support\AccountSessions;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('sanctum:prune-expired --hours=24')->daily();

Artisan::command('iteacher:rotate-admin', function () {
    $email = $this->ask('Existing admin email');
    $password = $this->secret('New password (12–72 bytes)');
    $confirmation = $this->secret('Confirm new password');
    if (! is_string($password) || strlen($password) < 12 || strlen($password) > 72 || $password !== $confirmation) {
        $this->error('Password validation failed.');
        return 1;
    }
    if (! $this->confirm('Rotate the password and revoke all admin sessions and API tokens?')) {
        return 1;
    }
    DB::transaction(function () use ($email, $password) {
        $admin = User::where('role', 'admin')->where('email', $email)->lockForUpdate()->firstOrFail();
        $admin->update(['password' => Hash::make($password)]);
        AccountSessions::revoke($admin);
    }, 3);
    $this->info('Admin credentials rotated.');
    return 0;
})->purpose('Rotate existing admin credentials without logging the password');

Artisan::command('iteacher:check-production', function () {
    $url = parse_url((string) config('app.url'));
    $db = config('database.connections.sqlite.database');
    $dbPath = is_string($db) ? realpath($db) : false;
    $publicPath = realpath(public_path());
    $checks = [
        'APP_ENV=production' => app()->environment('production'),
        'APP_DEBUG=false' => config('app.debug') === false,
        'HTTPS APP_URL' => is_array($url) && ($url['scheme'] ?? '') === 'https' && ! empty($url['host']),
        'Application key configured' => is_string(config('app.key')) && strlen(config('app.key')) >= 32,
        'Database session storage' => config('session.driver') === 'database',
        'Secure HttpOnly session cookie' => config('session.secure') === true && config('session.http_only') === true,
        'Host-only SameSite cookie' => empty(config('session.domain')) && in_array(config('session.same_site'), ['lax', 'strict'], true),
        'SQLite database outside public directory' => config('database.default') === 'sqlite' && $dbPath !== false && $publicPath !== false && ! str_starts_with($dbPath, $publicPath.DIRECTORY_SEPARATOR),
        'Stateful SPA domain configured' => is_array($url) && in_array(($url['host'] ?? '').(isset($url['port']) ? ':'.$url['port'] : ''), config('sanctum.stateful', []), true),
        'Production assets built' => is_file(public_path('build/manifest.json')) && ! is_file(public_path('hot')),
    ];
    foreach ($checks as $label => $passed) {
        $passed ? $this->info("PASS: {$label}") : $this->error("FAIL: {$label}");
    }
    return in_array(false, $checks, true) ? 1 : 0;
})->purpose('Check local production configuration before release');
