<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreStudentRequest;
use App\Http\Requests\Admin\UpdateStudentRequest;
use App\Models\User;
use App\Support\StudentCodeSequence;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StudentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::students()
            ->withCount('enrollments')
            ->latest();

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('student_code', 'like', "%{$search}%");
            });
        }

        return response()->json($query->paginate(15));
    }

    public function store(StoreStudentRequest $request): JsonResponse
    {
        $plainPassword = Str::random(10);
        $passwordHash = Hash::make($plainPassword);
        $data = $request->validated();

        try {
            $student = DB::transaction(fn () => User::create([
                'name'         => $data['name'],
                'phone'        => $data['phone'],
                'role'         => 'student',
                'student_code' => StudentCodeSequence::next(),
                'password'     => $passwordHash,
                'is_active'    => true,
            ]), 3);
        } catch (UniqueConstraintViolationException $exception) {
            if (User::where('phone', $data['phone'])->exists()) {
                throw ValidationException::withMessages(['phone' => 'رقم الهاتف مستخدم بالفعل.']);
            }
            throw $exception;
        }

        return response()->json([
            'student'            => $student,
            'generated_password' => $plainPassword,
        ], 201)->header('Cache-Control', 'no-store, private');
    }

    public function show(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        $student->loadCount('enrollments');
        $student->load('enrollments.course:id,title,is_active');

        return response()->json($student);
    }

    public function update(UpdateStudentRequest $request, User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        try {
            DB::transaction(function () use ($student, $request) {
                $student->update($request->validated());

                if (! $student->is_active) {
                    $student->tokens()->delete();
                }
            }, 3);
        } catch (UniqueConstraintViolationException $exception) {
            if (User::where('phone', $request->validated('phone'))
                ->whereKeyNot($student->id)->exists()) {
                throw ValidationException::withMessages(['phone' => 'رقم الهاتف مستخدم بالفعل.']);
            }
            throw $exception;
        }

        return response()->json($student);
    }

    public function destroy(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        DB::transaction(function () use ($student) {
            $student->tokens()->delete();
            $student->delete();
        });

        return response()->json(null, 204);
    }

    public function resetPassword(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        $plainPassword = Str::random(10);
        DB::transaction(function () use ($student, $plainPassword) {
            $student->update(['password' => Hash::make($plainPassword)]);
            $student->tokens()->delete();
        });

        return response()->json(['generated_password' => $plainPassword])
            ->header('Cache-Control', 'no-store, private');
    }
}
