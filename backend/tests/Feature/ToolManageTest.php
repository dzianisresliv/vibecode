<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Изменение и удаление инструмента: может только автор и Owner
class ToolManageTest extends TestCase
{
    use RefreshDatabase;

    private const CHANGES = ['name' => 'Новое имя', 'url' => 'https://example.com/new', 'description' => 'Новое описание'];

    private function user(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role),
            'email' => $email,
            'password' => 'password',
            'role_id' => Role::where('slug', $role)->value('id'),
        ]);
    }

    private function approvedTool(User $author): Tool
    {
        $tool = $author->tools()->create(['name' => 'Test', 'url' => 'https://example.com', 'description' => 'd']);
        $tool->forceFill(['status' => Tool::APPROVED])->save();

        return $tool;
    }

    public function test_author_edits_tool_and_it_goes_back_to_review(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $tool = $this->approvedTool($author);
        Sanctum::actingAs($author);

        $this->putJson("/api/tools/{$tool->id}", self::CHANGES)
            ->assertOk()
            ->assertJsonPath('data.name', 'Новое имя')
            ->assertJsonPath('data.status', Tool::PENDING); // изменённое автором снова проверяет Owner
    }

    public function test_owner_edits_tool_and_it_stays_approved(): void
    {
        $tool = $this->approvedTool($this->user('backend', 'author@test.local'));
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->putJson("/api/tools/{$tool->id}", self::CHANGES)
            ->assertOk()
            ->assertJsonPath('data.status', Tool::APPROVED);
    }

    public function test_other_user_cannot_edit_or_delete_tool(): void
    {
        $tool = $this->approvedTool($this->user('backend', 'author@test.local'));
        Sanctum::actingAs($this->user('qa', 'qa@test.local'));

        $this->putJson("/api/tools/{$tool->id}", self::CHANGES)->assertForbidden();
        $this->deleteJson("/api/tools/{$tool->id}")->assertForbidden();

        $this->assertDatabaseHas('tools', ['id' => $tool->id, 'name' => 'Test']); // ничего не поменялось
    }

    public function test_author_and_owner_can_delete_tool(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $first = $this->approvedTool($author);
        $second = $this->approvedTool($author);

        Sanctum::actingAs($author);
        $this->deleteJson("/api/tools/{$first->id}")->assertNoContent();

        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->deleteJson("/api/tools/{$second->id}")->assertNoContent();

        $this->assertDatabaseMissing('tools', ['id' => $first->id]);
        $this->assertDatabaseMissing('tools', ['id' => $second->id]);
    }
}
