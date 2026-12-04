<?php

namespace Tests\Feature;

use App\Actions\Admin\StudentAccounts;
use App\Models\User;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SessionSecurityTest extends TestCase
{
    use RefreshDatabase;

    public function test_browser_login_has_no_bearer_token_and_sets_session_version(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $this->postJson('/api/auth/session', ['identifier' => $student->student_code, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.id', $student->id)
            ->assertJsonMissingPath('token')->assertSessionHas('auth_version', 1)
            ->assertSessionHas('auth_expires_at');
        $this->assertAuthenticatedAs($student, 'web');
        $this->assertSame(0, $student->tokens()->count());
    }

    public function test_deactivation_and_reactivation_invalidates_old_session_version(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $accounts = app(StudentAccounts::class);
        $accounts->update($student, ['name' => $student->name, 'phone' => $student->phone, 'is_active' => false]);
        $accounts->update($student, ['name' => $student->name, 'phone' => $student->phone, 'is_active' => true]);
        $student->refresh();
        $this->assertSame(2, $student->auth_version);
        $this->actingAs($student, 'web')->withSession(['auth_version' => 1, 'auth_expires_at' => now()->addHour()->timestamp])
            ->withHeader('Referer', 'http://localhost')->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_password_reset_revokes_session_version_and_bearer_tokens(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $student->createToken('old');
        app(StudentAccounts::class)->resetPassword($student);
        $this->assertSame(2, $student->fresh()->auth_version);
        $this->assertSame(0, $student->tokens()->count());
    }

    public function test_absolute_session_expiry_rejects_request(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $this->actingAs($student, 'web')->withSession(['auth_version' => 1, 'auth_expires_at' => now()->subSecond()->timestamp])
            ->withHeader('Referer', 'http://localhost')->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_browser_session_logout_removes_authentication(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $this->actingAs($student, 'web')->withSession(['auth_version' => 1, 'auth_expires_at' => now()->addHour()->timestamp])
            ->postJson('/api/auth/session/logout')->assertNoContent();
        $this->assertGuest('web');
    }

    public function test_existing_admin_is_not_reset_by_seeder(): void
    {
        $admin = User::factory()->admin()->create(['email' => env('ADMIN_EMAIL') ?: 'seed-test@example.test']);
        $password = $admin->password;
        $this->seed(AdminSeeder::class);
        $this->assertSame($password, $admin->fresh()->password);
        $this->assertSame(1, $admin->fresh()->auth_version);
    }

    public function test_protected_api_responses_are_not_cacheable(): void
    {
        $student = User::factory()->student('STU-0001')->create();
        $this->withToken($student->createToken('test')->plainTextToken)->getJson('/api/auth/me')
            ->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_login_rate_limit_is_shared_between_api_and_session_endpoints(): void
    {
        $data = ['identifier' => 'NOT-AN-ACCOUNT', 'password' => 'wrong'];
        for ($i = 0; $i < 5; $i++) {
            $this->postJson($i % 2 ? '/api/auth/session' : '/api/auth/login', $data)->assertUnprocessable();
        }
        $this->postJson('/api/auth/session', $data)->assertStatus(429);
    }

    public function test_unknown_api_path_does_not_render_spa(): void
    {
        $this->getJson('/api/unknown')->assertNotFound()->assertHeader('Content-Type', 'application/json');
    }
}
