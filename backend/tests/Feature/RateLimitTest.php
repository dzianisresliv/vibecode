<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// У каждого лимита свой счётчик: обычные запросы не съедают лимит комментариев, ping — попытки входа
class RateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_page_requests_do_not_use_up_comment_limit(): void
    {
        $roleId = Role::where('slug', 'qa')->value('id');
        $author = User::create(['name' => 'A', 'email' => 'a@test.local', 'password' => 'password', 'role_id' => $roleId]);
        $tool = $author->tools()->create(['name' => 'T', 'url' => 'https://example.com', 'description' => 'd']);
        $tool->forceFill(['status' => Tool::APPROVED])->save();
        Sanctum::actingAs(User::create(['name' => 'B', 'email' => 'b@test.local', 'password' => 'password', 'role_id' => $roleId]));

        for ($i = 0; $i < 15; $i++) {
            $this->getJson('/api/tools')->assertOk(); // как будто открыли несколько страниц
        }
        for ($i = 0; $i < 10; $i++) {
            $this->postJson("/api/tools/{$tool->id}/comments", ['body' => "Комментарий {$i}"])->assertCreated();
        }
        // 11-й комментарий за минуту — уже слишком часто
        $this->postJson("/api/tools/{$tool->id}/comments", ['body' => 'Ещё'])->assertTooManyRequests();
    }

    public function test_failed_logins_of_others_do_not_block_my_login(): void
    {
        User::create(['name' => 'O', 'email' => 'owner@test.local', 'password' => 'password',
            'role_id' => Role::where('slug', 'owner')->value('id')]);

        // Все запросы приходят с одного IP (сервер Next.js) — чужие ошибки не должны закрыть вход
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['email' => "attacker{$i}@test.local", 'password' => 'x'])->assertUnprocessable();
        }
        $this->postJson('/api/login', ['email' => 'owner@test.local', 'password' => 'password'])->assertOk();

        // А подбор пароля к одному email по-прежнему ограничен: 6-я попытка за минуту — 429
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['email' => 'victim@test.local', 'password' => 'wrong'])->assertUnprocessable();
        }
        $this->postJson('/api/login', ['email' => 'victim@test.local', 'password' => 'wrong'])->assertTooManyRequests();
    }

    public function test_list_instead_of_string_is_rejected_not_crashed(): void
    {
        $this->postJson('/api/login', ['email' => ['a@test.local'], 'password' => 'x'])->assertUnprocessable();
        $this->postJson('/api/login/2fa', ['challenge' => ['x'], 'code' => '1'])->assertUnprocessable();
    }

    public function test_ping_does_not_use_up_login_attempts(): void
    {
        for ($i = 0; $i < 6; $i++) {
            $this->getJson('/api/ping')->assertOk();
        }
        // Неверный пароль — 422, а не 429: проверки связи попытки входа не тратят
        $this->postJson('/api/login', ['email' => 'nobody@test.local', 'password' => 'x'])->assertUnprocessable();
    }
}
