<?php

namespace App\Support;

use App\Models\User;

final class AccountSessions
{
    // Must be called while holding the account write lock in a transaction.
    public static function revoke(User $user): void
    {
        $user->increment('auth_version');
        $user->tokens()->delete();
    }
}
