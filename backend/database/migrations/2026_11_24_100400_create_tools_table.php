<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// AI-инструменты — поля из формы урока
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tools', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete(); // кто добавил
            $table->string('name');                                         // Название
            $table->string('url');                                          // Ссылка
            $table->string('documentation_url')->nullable();                // Официальная документация (ссылка)
            $table->text('documentation')->nullable();                      // Документация (markdown)
            $table->text('description');                                    // Описание
            $table->text('usage')->nullable();                              // Как используется
            $table->text('examples')->nullable();                           // Реальные примеры (необязательно)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tools');
    }
};
