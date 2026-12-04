<?php

namespace App\Http\Controllers\Api\Admin;

use App\Actions\Admin\StudentAccounts;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreStudentRequest;
use App\Http\Requests\Admin\UpdateStudentRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StudentController extends Controller
{
    public function __construct(private StudentAccounts $accounts) {}

    public function index(Request $request): JsonResponse
    {
        $query = User::students()
            ->withCount(['enrollments' => fn ($query) => $query->whereHas('course')])
            ->latest()->orderByDesc('id');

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
        return response()->json($this->accounts->create($request->validated()), 201)
            ->header('Cache-Control', 'no-store, private');
    }

    public function show(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);

        $student->loadCount(['enrollments' => fn ($query) => $query->whereHas('course')]);
        $student->load(['enrollments' => fn ($query) => $query->whereHas('course')->with('course:id,title,is_active')]);

        return response()->json($student);
    }

    public function update(UpdateStudentRequest $request, User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);
        return response()->json($this->accounts->update($student, $request->validated()));
    }

    public function destroy(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);
        $this->accounts->delete($student);
        return response()->json(null, 204);
    }

    public function resetPassword(User $student): JsonResponse
    {
        abort_if($student->role !== 'student', 404);
        return response()->json(['generated_password' => $this->accounts->resetPassword($student)])
            ->header('Cache-Control', 'no-store, private');
    }
}
