<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Управление пользователями: только Owner; отключённый не входит; себя Owner не отключит и не разжалует
class AdminUserTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role),
            'email' => $email,
            'password' => 'password1',
            'role_id' => Role::where('slug', $role)->value('id'),
        ]);
    }

    private function roleId(string $slug): int
    {
        return Role::where('slug', $slug)->value('id');
    }

    public function test_other_roles_get_403(): void
    {
        $target = $this->user('pm', 'pm@test.local');
        Sanctum::actingAs($this->user('qa', 'qa@test.local'));

        $this->getJson('/api/admin/users')->assertForbidden();
        $this->postJson('/api/admin/users', [])->assertForbidden();
        $this->putJson("/api/admin/users/{$target->id}", ['name' => 'X', 'role_id' => $this->roleId('owner')])->assertForbidden();
        $this->postJson("/api/admin/users/{$target->id}/disable")->assertForbidden();
    }

    public function test_owner_creates_user_who_can_log_in(): void
    {
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->postJson('/api/admin/users', [
            'name' => 'Новый Тестер',
            'email' => 'new@test.local',
            'role_id' => $this->roleId('qa'),
            'password' => 'secret123',
        ])->assertCreated()->assertJsonPath('data.role', 'qa');

        // Пароль в базе — хеш, не открытый текст
        $this->assertNotSame('secret123', User::where('email', 'new@test.local')->value('password'));
        $this->postJson('/api/login', ['email' => 'new@test.local', 'password' => 'secret123'])
            ->assertOk()->assertJsonStructure(['token']);
    }

    public function test_create_rejects_duplicate_email_and_weak_password(): void
    {
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->postJson('/api/admin/users', [
            'name' => 'Дубль',
            'email' => 'owner@test.local',
            'role_id' => $this->roleId('qa'),
            'password' => '123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_owner_changes_name_and_role(): void
    {
        $target = $this->user('pm', 'pm@test.local');
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->putJson("/api/admin/users/{$target->id}", ['name' => 'Мария', 'role_id' => $this->roleId('designer')])
            ->assertOk()->assertJsonPath('data.name', 'Мария')->assertJsonPath('data.role', 'designer');
    }

    public function test_disabled_user_loses_tokens_and_cannot_log_in_until_enabled(): void
    {
        $target = $this->user('pm', 'pm@test.local');
        $target->createToken('web');
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->postJson("/api/admin/users/{$target->id}/disable")->assertOk()->assertJsonPath('data.disabled', true);
        $this->assertSame(0, $target->tokens()->count()); // вышел из системы сразу

        $this->postJson('/api/login', ['email' => 'pm@test.local', 'password' => 'password1'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->postJson("/api/admin/users/{$target->id}/enable")->assertOk()->assertJsonPath('data.disabled', false);
        $this->postJson('/api/login', ['email' => 'pm@test.local', 'password' => 'password1'])->assertOk();
    }

    public function test_owner_cannot_disable_self_or_drop_own_owner_role(): void
    {
        $owner = $this->user('owner', 'owner@test.local');
        Sanctum::actingAs($owner);

        $this->postJson("/api/admin/users/{$owner->id}/disable")->assertUnprocessable();
        $this->putJson("/api/admin/users/{$owner->id}", ['name' => 'Owner', 'role_id' => $this->roleId('qa')])
            ->assertUnprocessable()->assertJsonValidationErrors('role_id');

        $this->assertNull($owner->fresh()->disabled_at);
        $this->assertSame('owner', $owner->fresh()->role->slug);
    }
}
