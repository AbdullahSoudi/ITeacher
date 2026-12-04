<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use LogicException;
use RuntimeException;

final class StudentCodeSequence
{
    // The counter write is the first statement inside the creation transaction.
    // This serializes allocation across concurrent SQLite writers, without a count+1 race.
    public static function next(): string
    {
        if (DB::transactionLevel() === 0) {
            throw new LogicException('Student code allocation requires a transaction.');
        }

        do {
            $updated = DB::table('student_code_sequence')->where('id', 1)
                ->where('last_value', '<', PHP_INT_MAX)->increment('last_value');

            if ($updated !== 1) {
                throw new RuntimeException('Student code sequence is missing or exhausted.');
            }

            $value = DB::table('student_code_sequence')->where('id', 1)->value('last_value');
            $code = 'STU-'.str_pad((string) $value, 4, '0', STR_PAD_LEFT);

            // Protect against codes explicitly inserted outside the allocation service.
        } while (User::withTrashed()->where('student_code', $code)->exists());

        return $code;
    }
}
