<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

// Профиль: своё имя и пароль
class ProfileTest extends TestCase
{
    use RefreshDatabase;

    private function user(): User
    {
        return User::create([
            'name' => 'Старое имя',
            'email' => 'me@test.local',
            'password' => 'oldpass123',
            'role_id' => Role::where('slug', 'qa')->value('id'),
        ]);
    }

    // Настоящий токен (как после входа) — чтобы проверить, что другие входы закрываются, а текущий нет
    private function token(User $user): string
    {
        return $user->createToken('web')->plainTextToken;
    }

    public function test_user_changes_own_name(): void
    {
        $user = $this->user();
        $this->withToken($this->token($user))
            ->putJson('/api/profile', ['name' => '  Новое имя  '])
            ->assertOk()->assertJsonPath('data.name', 'Новое имя');

        $this->withToken($this->token($user))->putJson('/api/profile', ['name' => ''])
            ->assertUnprocessable()->assertJsonPath('errors.name.0', 'Укажи имя.');
    }

    public function test_password_change_needs_current_password_and_closes_other_sessions(): void
    {
        $user = $this->user();
        $current = $this->token($user);
        $this->token($user); // второй вход, например с другого компьютера

        $this->withToken($current)->putJson('/api/profile/password', [
            'current_password' => 'wrong',
            'password' => 'newpass123',
            'password_confirmation' => 'newpass123',
        ])->assertUnprocessable()->assertJsonPath('errors.current_password.0', 'Текущий пароль неверный.');

        $this->withToken($current)->putJson('/api/profile/password', [
            'current_password' => 'oldpass123',
            'password' => 'newpass123',
            'password_confirmation' => 'newpass123',
        ])->assertNoContent();

        $this->assertSame(1, $user->tokens()->count()); // остался только текущий вход
        $this->postJson('/api/login', ['email' => 'me@test.local', 'password' => 'oldpass123'])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'me@test.local', 'password' => 'newpass123'])->assertOk();
    }

    public function test_new_password_rules(): void
    {
        $user = $this->user();
        $token = $this->token($user);
        $send = fn (array $data) => $this->withToken($token)->putJson('/api/profile/password', $data + ['current_password' => 'oldpass123']);

        $send(['password' => 'short1', 'password_confirmation' => 'short1'])->assertJsonPath('errors.password.0', 'Пароль — от 8 символов.');
        $send(['password' => 'newpass123', 'password_confirmation' => 'other123'])->assertJsonPath('errors.password.0', 'Новый пароль и повтор не совпадают.');
        $send(['password' => 'oldpass123', 'password_confirmation' => 'oldpass123'])->assertJsonPath('errors.password.0', 'Новый пароль должен отличаться от текущего.');
    }

    public function test_guest_cannot_change_profile(): void
    {
        $this->putJson('/api/profile', ['name' => 'X'])->assertUnauthorized();
        $this->putJson('/api/profile/password', [])->assertUnauthorized();
    }
}
