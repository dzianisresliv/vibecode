<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// У пользователя вместо слова роли (users.role = 'owner') — номер роли из таблицы roles (users.role_id).
// Существующие пользователи переводятся автоматически: 'owner' → id роли со slug 'owner'.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('role_id')->nullable()->after('email')->constrained('roles');
        });

        DB::statement('UPDATE users SET role_id = (SELECT id FROM roles WHERE roles.slug = users.role)');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('role');
            $table->foreignId('role_id')->nullable(false)->change(); // роль обязательна
        });
    }

    // Откат: вернуть колонку role со словом роли
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role')->nullable()->after('email');
        });

        DB::statement('UPDATE users SET role = (SELECT slug FROM roles WHERE roles.id = users.role_id)');

        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('role_id');
            $table->string('role')->nullable(false)->change();
        });
    }
};
