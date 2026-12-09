<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Отказ с причиной: Owner обязан её написать, автор её видит, после исправления она убирается
class RejectionReasonTest extends TestCase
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

    private function pendingTool(User $author): Tool
    {
        return $author->tools()->create(['name' => 'Test', 'url' => 'https://example.com', 'description' => 'd']);
    }

    public function test_reject_requires_reason_and_only_owner_can_reject(): void
    {
        $tool = $this->pendingTool($this->user('backend', 'author@test.local'));

        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'Нет'])->assertForbidden();

        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->postJson("/api/admin/tools/{$tool->id}/reject")
            ->assertUnprocessable()
            ->assertJsonPath('errors.reason.0', 'Напиши причину отказа — её увидит автор.');
        $this->assertSame(Tool::PENDING, $tool->fresh()->status);
    }

    public function test_author_sees_reason_and_it_is_cleared_after_edit(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $tool = $this->pendingTool($author);

        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'Ссылка ведёт не на сайт инструмента'])
            ->assertOk()->assertJsonPath('data.status', 'rejected');

        // Автор видит причину и на странице инструмента, и в списке своих
        Sanctum::actingAs($author);
        $this->getJson("/api/tools/{$tool->id}")
            ->assertJsonPath('data.rejection_reason', 'Ссылка ведёт не на сайт инструмента');
        $this->getJson('/api/tools?mine=1')
            ->assertJsonPath('data.0.rejection_reason', 'Ссылка ведёт не на сайт инструмента');

        // Автор исправил → снова на проверке, старой причины нет
        $this->putJson("/api/tools/{$tool->id}", [
            'name' => 'Test',
            'url' => 'https://example.com/fixed',
            'description' => 'd',
            'role_ids' => [Role::where('slug', 'qa')->value('id')],
            'category_ids' => [Category::create(['name' => 'Тесты'])->id],
        ])->assertOk()->assertJsonPath('data.status', 'pending')->assertJsonPath('data.rejection_reason', null);
        $this->assertNull($tool->fresh()->rejection_reason);
    }

    public function test_approve_clears_previous_reason(): void
    {
        $tool = $this->pendingTool($this->user('backend', 'author@test.local'));
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'Причина'])->assertOk();
        $this->postJson("/api/admin/tools/{$tool->id}/approve")->assertOk()->assertJsonPath('data.status', 'approved');
        $this->assertNull($tool->fresh()->rejection_reason);
    }
}
