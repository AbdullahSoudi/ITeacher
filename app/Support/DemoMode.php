<?php

namespace App\Support;

final class DemoMode
{
    public const ADMIN_EMAIL = 'teacher-demo@iteacher.invalid';
    public const STUDENT_EMAIL = 'student-demo@iteacher.invalid';
    public const DATABASE = '/var/www/iteacher-demo/database.sqlite';

    public static function enabled(): bool
    {
        return config('demo.enabled') === true;
    }

    public static function isolated(): bool
    {
        return self::enabled() && config('database.default') === 'sqlite'
            && (app()->environment('testing')
                ? config('database.connections.sqlite.database') === ':memory:'
                : config('database.connections.sqlite.database') === self::DATABASE);
    }
}
