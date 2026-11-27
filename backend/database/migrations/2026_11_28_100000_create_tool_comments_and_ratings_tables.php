<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Комментарии и оценки инструментов (бонус Дня 10)
return new class extends Migration
{
    public function up(): void
    {
        // Комментарии: у инструмента их может быть много, у пользователя — тоже
        Schema::create('tool_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tool_id')->constrained()->cascadeOnDelete(); // удалили инструмент → удалились комментарии
            $table->foreignId('user_id')->constrained()->cascadeOnDelete(); // автор комментария
            $table->text('body');                                           // текст комментария
            $table->timestamps();
        });

        // Оценки 1–5: одна от пользователя на инструмент (unique), её можно изменить
        Schema::create('tool_ratings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tool_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('stars'); // 1–5
            $table->timestamps();
            $table->unique(['tool_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tool_ratings');
        Schema::dropIfExists('tool_comments');
    }
};
