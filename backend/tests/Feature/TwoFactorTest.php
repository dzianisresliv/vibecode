<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use App\Services\TwoFactor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

// 2FA: включение с резервными кодами, вход по резервному коду, новые коды, сброс через Owner
class TwoFactorTest extends TestCase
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

    // Включить 2FA напрямую (без шагов в профиле); вернуть резервные коды
    private function enableTwoFactor(User $user): array
    {
        $service = app(TwoFactor::class);
        $user->forceFill(['two_factor_secret' => $service->newSecret(), 'two_factor_confirmed_at' => now()])->save();

        return $service->newRecoveryCodes($user);
    }

    // Код, который сейчас показал бы Google Authenticator
    private function currentCode(User $user): string
    {
        return app(Google2FA::class)->getCurrentOtp($user->fresh()->two_factor_secret);
    }

    // Первый шаг входа (email + пароль) → пропуск на второй шаг
    private function challenge(string $email): string
    {
        return $this->postJson('/api/login', ['email' => $email, 'password' => 'password1'])
            ->assertOk()->assertJsonPath('two_factor', true)->json('challenge');
    }

    public function test_enabling_two_factor_returns_eight_recovery_codes_once(): void
    {
        $user = $this->user('qa', 'qa@test.local');
        Sanctum::actingAs($user);

        $this->postJson('/api/2fa/setup')->assertOk();
        $codes = $this->postJson('/api/2fa/confirm', ['code' => $this->currentCode($user)])
            ->assertOk()->json('recovery_codes');

        $this->assertCount(8, $codes);
        $this->assertMatchesRegularExpression('/^[a-z0-9]{5}-[a-z0-9]{5}$/', $codes[0]);
        // В базе — только отпечатки, не сами коды
        $this->assertNotContains($codes[0], $user->fresh()->two_factor_recovery_codes);
        $this->getJson('/api/user')->assertJsonPath('data.recovery_codes_left', 8);
    }

    public function test_recovery_code_logs_in_only_once(): void
    {
        $user = $this->user('qa', 'qa@test.local');
        $codes = $this->enableTwoFactor($user);

        // Регистр и пробелы не важны
        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => strtoupper($codes[0])])
            ->assertOk()->assertJsonStructure(['token']);
        $this->assertCount(7, $user->fresh()->two_factor_recovery_codes);

        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => $codes[0]])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
    }

    public function test_new_recovery_codes_replace_old_ones(): void
    {
        $user = $this->user('qa', 'qa@test.local');
        $old = $this->enableTwoFactor($user);
        Sanctum::actingAs($user);

        $this->postJson('/api/2fa/recovery-codes', ['code' => '000000'])->assertUnprocessable(); // без верного кода — нельзя
        $new = $this->postJson('/api/2fa/recovery-codes', ['code' => $this->currentCode($user)])
            ->assertOk()->json('recovery_codes');

        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => $old[0]])
            ->assertUnprocessable();
        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => $new[0]])
            ->assertOk();
    }

    public function test_only_owner_resets_two_factor_and_user_then_logs_in_with_password(): void
    {
        $user = $this->user('pm', 'pm@test.local');
        $this->enableTwoFactor($user);
        $user->createToken('web');

        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->postJson("/api/admin/users/{$user->id}/reset-2fa")->assertForbidden();

        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->postJson("/api/admin/users/{$user->id}/reset-2fa")
            ->assertOk()->assertJsonPath('data.two_factor_enabled', false);

        $this->assertSame(0, $user->tokens()->count()); // вышел из системы
        $this->assertNull($user->fresh()->two_factor_recovery_codes);
        // Вход только по паролю — сразу токен, без второго шага
        $this->postJson('/api/login', ['email' => 'pm@test.local', 'password' => 'password1'])
            ->assertOk()->assertJsonStructure(['token']);
    }

    public function test_owner_cannot_reset_own_two_factor(): void
    {
        $owner = $this->user('owner', 'owner@test.local');
        $this->enableTwoFactor($owner);
        Sanctum::actingAs($owner);

        $this->postJson("/api/admin/users/{$owner->id}/reset-2fa")->assertUnprocessable();
        $this->assertNotNull($owner->fresh()->two_factor_confirmed_at);
    }

    public function test_login_with_app_code_and_code_cannot_be_reused(): void
    {
        $user = $this->user('qa', 'qa@test.local');
        $this->enableTwoFactor($user);

        // Пароль верный — токена ещё нет, только пропуск на второй шаг
        $this->postJson('/api/login', ['email' => 'qa@test.local', 'password' => 'password1'])
            ->assertOk()->assertJsonMissingPath('token');

        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => '000000'])
            ->assertUnprocessable();
        $code = $this->currentCode($user);
        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => $code])
            ->assertOk()->assertJsonStructure(['token']);
        // Тот же код второй раз не пройдёт — его нельзя подсмотреть и повторить
        $this->postJson('/api/login/2fa', ['challenge' => $this->challenge('qa@test.local'), 'code' => $code])
            ->assertUnprocessable();
    }

    public function test_challenge_is_one_time_and_fake_challenge_fails(): void
    {
        $user = $this->user('qa', 'qa@test.local');
        $codes = $this->enableTwoFactor($user);
        $challenge = $this->challenge('qa@test.local');

        $this->postJson('/api/login/2fa', ['challenge' => $challenge, 'code' => $codes[0]])->assertOk();
        $this->postJson('/api/login/2fa', ['challenge' => $challenge, 'code' => $codes[1]])->assertUnprocessable();
        $this->postJson('/api/login/2fa', ['challenge' => 'fake', 'code' => $codes[1]])->assertUnprocessable();
    }

    public function test_disable_requires_current_code(): void
    {
        $user = $this->user('qa', 'qa@test.local');
        $this->enableTwoFactor($user);
        Sanctum::actingAs($user);

        $this->postJson('/api/2fa/disable', ['code' => '000000'])->assertUnprocessable();
        $this->assertNotNull($user->fresh()->two_factor_confirmed_at);

        $this->postJson('/api/2fa/disable', ['code' => $this->currentCode($user)])->assertNoContent();
        $this->assertNull($user->fresh()->two_factor_confirmed_at);
        $this->assertNull($user->fresh()->two_factor_recovery_codes);
    }
}
