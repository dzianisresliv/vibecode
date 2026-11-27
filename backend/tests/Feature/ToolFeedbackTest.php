<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Комментарии и оценки: кто что может и какие данные принимаются
class ToolFeedbackTest extends TestCase
{
    use RefreshDatabase;

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role),
            'email' => $email,
            'password' => 'password',
            'role_id' => Role::where('slug', $role)->value('id'),
        ]);
    }

    private function tool(User $author, string $status = Tool::APPROVED): Tool
    {
        $tool = $author->tools()->create(['name' => 'Test', 'url' => 'https://example.com', 'description' => 'd']);
        $tool->forceFill(['status' => $status])->save();

        return $tool;
    }

    public function test_user_comments_and_sees_comment(): void
    {
        $tool = $this->tool($this->user('backend', 'author@test.local'));
        Sanctum::actingAs($this->user('qa', 'qa@test.local'));

        $this->postJson("/api/tools/{$tool->id}/comments", ['body' => '<b>Полезно</b>'])->assertCreated();

        // Текст хранится как есть — экранирует его фронтенд при выводе
        $this->getJson("/api/tools/{$tool->id}/comments")
            ->assertOk()->assertJsonPath('0.body', '<b>Полезно</b>');
    }

    public function test_other_user_cannot_delete_comment_but_owner_can(): void
    {
        $tool = $this->tool($this->user('backend', 'author@test.local'));
        $qa = $this->user('qa', 'qa@test.local');
        Sanctum::actingAs($qa);
        $commentId = $this->postJson("/api/tools/{$tool->id}/comments", ['body' => 'Текст'])->json('id');

        Sanctum::actingAs($this->user('pm', 'pm@test.local'));
        $this->deleteJson("/api/tools/{$tool->id}/comments/{$commentId}")->assertForbidden();

        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->deleteJson("/api/tools/{$tool->id}/comments/{$commentId}")->assertNoContent();
    }

    public function test_comment_of_another_tool_is_not_found(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $toolA = $this->tool($author);
        $toolB = $this->tool($author);
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $commentId = $this->postJson("/api/tools/{$toolA->id}/comments", ['body' => 'Текст'])->json('id');

        // Комментарий инструмента A по адресу инструмента B не находится
        $this->deleteJson("/api/tools/{$toolB->id}/comments/{$commentId}")->assertNotFound();
    }

    public function test_rating_rules(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $tool = $this->tool($author);

        Sanctum::actingAs($author);
        $this->putJson("/api/tools/{$tool->id}/rating", ['stars' => 5])->assertForbidden(); // свой — нельзя

        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->putJson("/api/tools/{$tool->id}/rating", ['stars' => 6])->assertUnprocessable();
        $this->putJson("/api/tools/{$tool->id}/rating", ['stars' => 4])->assertOk()->assertJsonPath('rating_count', 1);
        // Повторная оценка заменяет прежнюю, а не добавляет вторую
        $this->putJson("/api/tools/{$tool->id}/rating", ['stars' => 2])
            ->assertOk()->assertJsonPath('rating_count', 1)->assertJsonPath('my_rating', 2);
    }

    public function test_list_filter_instead_of_string_is_rejected_not_crashed(): void
    {
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->getJson('/api/tools?name[]=x')->assertUnprocessable();
        $this->getJson('/api/admin/tools?name[]=x')->assertUnprocessable();
        $this->getJson('/api/tools?name=cur&category=1')->assertOk();
    }

    public function test_pending_tool_cannot_be_rated_or_commented(): void
    {
        $tool = $this->tool($this->user('backend', 'author@test.local'), Tool::PENDING);
        Sanctum::actingAs($this->user('qa', 'qa@test.local'));

        $this->putJson("/api/tools/{$tool->id}/rating", ['stars' => 3])->assertNotFound();
        $this->postJson("/api/tools/{$tool->id}/comments", ['body' => 'Текст'])->assertNotFound();
    }
}
