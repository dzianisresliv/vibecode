<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Тестовые пользователи: по одному на каждую роль. Пароль у всех — password.
     * Первые три — из таблицы курса, остальные три — для ролей pm, qa, designer.
     */
    public function run(): void
    {
        // Пользователи с паролем password — только для локальной разработки, не для боевого сервера
        if (app()->environment('production')) {
            $this->command?->warn('Seed пропущен: APP_ENV=production.');

            return;
        }

        $users = [
            ['name' => 'Иван Иванов', 'email' => 'ivan@admin.local', 'role' => 'owner'],
            ['name' => 'Елена Петрова', 'email' => 'elena@frontend.local', 'role' => 'frontend'],
            ['name' => 'Петър Георгиев', 'email' => 'petar@backend.local', 'role' => 'backend'],
            ['name' => 'Мария Димитрова', 'email' => 'maria@pm.local', 'role' => 'pm'],
            ['name' => 'Георги Николов', 'email' => 'georgi@qa.local', 'role' => 'qa'],
            ['name' => 'Анна Стоянова', 'email' => 'anna@designer.local', 'role' => 'designer'],
        ];

        foreach ($users as $user) {
            // Номер роли берём из таблицы roles по короткому имени (slug)
            $roleId = Role::where('slug', $user['role'])->value('id');

            // updateOrCreate: если пользователь с таким email уже есть — обновит, иначе создаст.
            // Поэтому seed можно запускать повторно без ошибок.
            User::updateOrCreate(
                ['email' => $user['email']],
                ['name' => $user['name'], 'role_id' => $roleId, 'password' => 'password'],
            );
        }
    }
}
