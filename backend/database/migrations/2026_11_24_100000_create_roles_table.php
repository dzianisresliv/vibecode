<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Таблица ролей. Сразу записываем 6 ролей — те же, что были списком в коде.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique(); // короткое имя для кода: owner, backend…
            $table->string('name');           // название для экрана: Owner, Backend…
            $table->timestamps();
        });

        $now = now();
        DB::table('roles')->insert([
            ['slug' => 'owner', 'name' => 'Owner', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'backend', 'name' => 'Backend', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'frontend', 'name' => 'Frontend', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'pm', 'name' => 'PM', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'qa', 'name' => 'QA', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'designer', 'name' => 'Designer', 'created_at' => $now, 'updated_at' => $now],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('roles');
    }
};
