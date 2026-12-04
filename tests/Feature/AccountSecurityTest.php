<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccountSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_disabled_student_with_existing_token_cannot_access_courses(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $token = $student->createToken('test')->plainTextToken;
        $student->update(['is_active' => false]);

        $this->withToken($token)->getJson('/api/student/courses')->assertForbidden();
    }

    public function test_disabled_admin_with_existing_token_cannot_access_dashboard(): void
    {
        $admin = User::factory()->admin()->create(['is_active' => false]);
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)->getJson('/api/admin/dashboard')->assertForbidden();
    }

    public function test_disabled_user_cannot_access_me(): void
    {
        $student = User::factory()->student('STU-0001')->create(['is_active' => false]);
        $token = $student->createToken('test')->plainTextToken;

        $this->withToken($token)->getJson('/api/auth/me')->assertForbidden()
            ->assertJsonPath('code', 'ACCOUNT_INACTIVE');
    }

    public function test_disabled_student_cannot_login(): void
    {
        $student = User::factory()->student('STU-0001')->create(['is_active' => false]);

        $this->postJson('/api/auth/login', [
            'identifier' => $student->student_code,
            'password' => 'password',
        ])->assertForbidden();

        $this->assertSame(0, $student->tokens()->count());
    }

    public function test_deactivation_revokes_all_student_tokens(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $student->createToken('first');
        $student->createToken('second');
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)->putJson("/api/admin/students/{$student->id}", [
            'name' => $student->name,
            'phone' => $student->phone,
            'is_active' => false,
        ])->assertOk()->assertJsonPath('is_active', false);

        $this->assertFalse($student->fresh()->is_active);
        $this->assertSame(0, $student->tokens()->count());
    }

    public function test_password_reset_changes_password_and_revokes_all_student_tokens(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $student->createToken('first');
        $student->createToken('second');
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('test')->plainTextToken;

        $response = $this->withToken($token)
            ->postJson("/api/admin/students/{$student->id}/reset-password")
            ->assertOk()->assertJsonStructure(['generated_password']);

        $this->assertTrue(Hash::check($response->json('generated_password'), $student->fresh()->password));
        $this->assertFalse(Hash::check('password', $student->fresh()->password));
        $this->assertSame(0, $student->tokens()->count());
    }

    public function test_student_deletion_revokes_all_tokens(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $student->createToken('first');
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)->deleteJson("/api/admin/students/{$student->id}")
            ->assertNoContent();

        $this->assertSoftDeleted($student);
        $this->assertSame(0, $student->tokens()->count());
    }

    public function test_expired_token_is_rejected(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $issued = $student->createToken('test');
        $issued->accessToken->forceFill([
            'created_at' => now()->subMinutes(config('sanctum.expiration') + 1),
        ])->save();

        $this->withToken($issued->plainTextToken)->getJson('/api/student/courses')->assertUnauthorized();
    }

    public function test_student_token_cannot_access_admin_dashboard(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $token = $student->createToken('test')->plainTextToken;

        $this->withToken($token)->getJson('/api/admin/dashboard')->assertForbidden();
    }
}
