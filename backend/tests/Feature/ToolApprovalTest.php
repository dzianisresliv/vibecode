<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Одобрение инструментов: новый ждёт проверки, в общем списке появляется только после одобрения Owner
class ToolApprovalTest extends TestCase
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

    // Автор добавляет инструмент через API — как форма
    private function createTool(User $author): int
    {
        Sanctum::actingAs($author);

        return $this->postJson('/api/tools', [
            'name' => 'Cursor',
            'url' => 'https://cursor.com',
            'description' => 'IDE с AI',
            'role_ids' => [Role::where('slug', 'qa')->value('id')],
            'category_ids' => [Category::create(['name' => 'Генерация кода'])->id],
            'status' => 'approved', // попытка сразу одобрить себе — поле должно игнорироваться
        ])->assertCreated()->assertJsonPath('data.status', 'pending')->json('data.id');
    }

    public function test_new_tool_waits_for_review_and_is_hidden_from_others(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $id = $this->createTool($author);

        // Автор видит свой в профиле и на странице
        $this->getJson('/api/tools?mine=1')->assertJsonCount(1, 'data');
        $this->getJson("/api/tools/{$id}")->assertOk();

        // Другой пользователь — не видит ни в списке, ни по адресу
        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->getJson('/api/tools')->assertJsonCount(0, 'data');
        $this->getJson("/api/tools/{$id}")->assertNotFound();

        // Owner видит в админке среди ждущих
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->getJson('/api/admin/tools?status=pending')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);
        $this->getJson('/api/stats')->assertJsonPath('pending', 1);
    }

    public function test_approved_tool_appears_in_public_list_and_filters(): void
    {
        $id = $this->createTool($this->user('backend', 'author@test.local'));
        $owner = $this->user('owner', 'owner@test.local');
        Sanctum::actingAs($owner);

        $this->postJson("/api/admin/tools/{$id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.reviewed_by.id', $owner->id);

        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->getJson('/api/tools')->assertJsonCount(1, 'data');
        $this->getJson('/api/tools?role=qa')->assertJsonCount(1, 'data');
        $this->getJson('/api/tools?role=pm')->assertJsonCount(0, 'data');
        $this->getJson("/api/tools/{$id}")->assertOk();
    }

    public function test_rejected_tool_stays_hidden(): void
    {
        $id = $this->createTool($this->user('backend', 'author@test.local'));
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->postJson("/api/admin/tools/{$id}/reject", ['reason' => 'Дубль'])->assertOk();

        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->getJson('/api/tools')->assertJsonCount(0, 'data');
        $this->getJson("/api/tools/{$id}")->assertNotFound();
    }

    public function test_new_screenshots_from_author_send_approved_tool_back_to_review(): void
    {
        Storage::fake('public'); // файлы — в поддельный диск, не в настоящую папку скриншотов
        $author = $this->user('backend', 'author@test.local');
        $id = $this->createTool($author);
        Tool::find($id)->forceFill(['status' => Tool::APPROVED])->save();

        Sanctum::actingAs($author);
        $this->post("/api/tools/{$id}/images", ['images' => [$this->png()]], ['Accept' => 'application/json'])
            ->assertCreated()->assertJsonPath('data.status', 'pending');
    }

    public function test_list_is_paginated(): void
    {
        $author = $this->user('backend', 'author@test.local');
        for ($i = 1; $i <= 15; $i++) {
            $author->tools()->create(['name' => "Tool {$i}", 'url' => 'https://example.com', 'description' => 'd'])
                ->forceFill(['status' => Tool::APPROVED])->save();
        }
        Sanctum::actingAs($author);

        $this->getJson('/api/tools')->assertJsonCount(12, 'data')
            ->assertJsonPath('meta.total', 15)->assertJsonPath('meta.last_page', 2);
        $this->getJson('/api/tools?page=2')->assertJsonCount(3, 'data');
        $this->getJson('/api/tools?per_page=5&page=3')->assertJsonCount(5, 'data');
        $this->getJson('/api/tools?per_page=500')->assertUnprocessable(); // не больше 50 за раз

        Sanctum::actingAs($this->user('owner', 'owner@test.local'));
        $this->getJson('/api/admin/tools?per_page=10')->assertJsonCount(10, 'data')->assertJsonPath('meta.total', 15);
    }

    // Настоящая картинка PNG 1×1 (в контейнере нет GD, поэтому fake()->image() не работает)
    private function png(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('s.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='));
    }
}
