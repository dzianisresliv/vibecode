<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// Права пользователей: без входа — 401, разделы Owner — 403 всем другим ролям, чужое — 403
class PermissionsTest extends TestCase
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

    public function test_guest_gets_401_everywhere_except_login_and_ping(): void
    {
        $this->getJson('/api/ping')->assertOk();
        foreach (['/api/user', '/api/tools', '/api/roles', '/api/stats', '/api/admin/tools', '/api/admin/users', '/api/admin/activity'] as $url) {
            $this->getJson($url)->assertUnauthorized();
        }
        $this->postJson('/api/tools', [])->assertUnauthorized();
        $this->postJson('/api/2fa/setup')->assertUnauthorized();
    }

    public function test_every_role_except_owner_gets_403_on_admin_routes(): void
    {
        $author = $this->user('backend', 'author@test.local');
        $tool = $author->tools()->create(['name' => 'T', 'url' => 'https://example.com', 'description' => 'd']);
        $target = $this->user('pm', 'target@test.local');

        foreach (['backend', 'frontend', 'pm', 'qa', 'designer'] as $role) {
            Sanctum::actingAs($this->user($role, "{$role}-check@test.local"));

            $this->getJson('/api/admin/tools')->assertForbidden();
            $this->postJson("/api/admin/tools/{$tool->id}/approve")->assertForbidden();
            $this->postJson("/api/admin/tools/{$tool->id}/reject", ['reason' => 'x'])->assertForbidden();
            $this->getJson('/api/admin/activity')->assertForbidden();
            $this->getJson('/api/admin/users')->assertForbidden();
            $this->postJson("/api/admin/users/{$target->id}/reset-2fa")->assertForbidden();
        }

        $this->assertSame(Tool::PENDING, $tool->fresh()->status); // никто не одобрил в обход
    }

    public function test_owner_gets_admin_routes(): void
    {
        Sanctum::actingAs($this->user('owner', 'owner@test.local'));

        $this->getJson('/api/admin/tools')->assertOk();
        $this->getJson('/api/admin/activity')->assertOk();
        $this->getJson('/api/admin/users')->assertOk();
    }

    public function test_foreign_screenshots_cannot_be_added_or_deleted(): void
    {
        Storage::fake('public'); // файлы — в поддельный диск, не в настоящую папку скриншотов
        $author = $this->user('backend', 'author@test.local');
        $tool = $author->tools()->create(['name' => 'T', 'url' => 'https://example.com', 'description' => 'd']);
        $image = $tool->images()->create(['path' => "tools/{$tool->id}/x.png"]);

        Sanctum::actingAs($this->user('qa', 'qa@test.local'));
        $this->post("/api/tools/{$tool->id}/images", ['images' => [$this->png()]], ['Accept' => 'application/json'])
            ->assertForbidden();
        $this->deleteJson("/api/tools/{$tool->id}/images/{$image->id}")->assertForbidden();
    }

    public function test_only_images_are_accepted_as_screenshots(): void
    {
        Storage::fake('public'); // файлы — в поддельный диск, не в настоящую папку скриншотов
        $author = $this->user('backend', 'author@test.local');
        $tool = $author->tools()->create(['name' => 'T', 'url' => 'https://example.com', 'description' => 'd']);
        Sanctum::actingAs($author);

        // SVG и PHP-файл под видом картинки — не принимаются
        foreach ([UploadedFile::fake()->create('x.svg', 1, 'image/svg+xml'), UploadedFile::fake()->create('x.php', 1, 'image/png')] as $file) {
            $this->post("/api/tools/{$tool->id}/images", ['images' => [$file]], ['Accept' => 'application/json'])
                ->assertUnprocessable();
        }
    }

    public function test_link_must_be_http_or_https(): void
    {
        Sanctum::actingAs($this->user('qa', 'qa@test.local'));

        $this->postJson('/api/tools', ['name' => 'X', 'url' => 'javascript:alert(1)', 'description' => 'd'])
            ->assertUnprocessable()->assertJsonValidationErrors('url');
    }

    // Настоящая картинка PNG 1×1 (в контейнере нет GD, поэтому fake()->image() не работает)
    private function png(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('s.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='));
    }
}
