<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\DemoMode;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicDemoTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_login_is_disabled_by_default(): void
    {
        $this->postJson('/api/auth/demo', ['role' => 'admin'])->assertNotFound();
    }

    public function test_demo_accounts_are_isolated_and_read_only(): void
    {
        config(['demo.enabled' => true]);
        $this->seed(DemoSeeder::class);
        $this->seed(DemoSeeder::class);
        $admin = User::where('email', DemoMode::ADMIN_EMAIL)->firstOrFail();
        $this->postJson('/api/auth/demo', ['role' => 'admin'])->assertOk()
            ->assertJsonPath('user.role', 'admin')->assertJsonMissingPath('token');
        $this->assertAuthenticatedAs($admin, 'web');
        $this->withHeader('Referer', 'http://localhost')->getJson('/api/admin/dashboard')->assertOk();
        $this->postJson('/api/admin/students', ['name' => 'Blocked'])->assertForbidden()->assertJsonPath('code', 'DEMO_READ_ONLY');
        $this->deleteJson('/api/admin/students/2')->assertForbidden();
        $this->postJson('/api/auth/login', ['identifier' => DemoMode::ADMIN_EMAIL, 'password' => 'anything'])->assertForbidden();
        $this->postJson('/api/auth/session/logout')->assertNoContent();
    }

    public function test_student_can_read_but_cannot_write_demo_progress(): void
    {
        config(['demo.enabled' => true]);
        $this->seed(DemoSeeder::class);
        $this->postJson('/api/auth/demo', ['role' => 'student'])->assertOk()->assertJsonPath('user.role', 'student');
        $this->withHeader('Referer', 'http://localhost')->getJson('/api/student/courses')->assertOk();
        $this->postJson('/api/student/lessons/1/complete')->assertForbidden();
        $this->getJson('/api/admin/dashboard')->assertForbidden();
    }

    public function test_demo_fails_closed_on_unexpected_database(): void
    {
        config(['demo.enabled' => true, 'database.connections.sqlite.database' => '/not-the-demo.sqlite']);
        $this->postJson('/api/auth/demo', ['role' => 'admin'])->assertStatus(503);
    }
}
