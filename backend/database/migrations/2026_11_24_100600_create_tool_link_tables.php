<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Таблицы связей «многие ко многим»: одна строка = «инструмент X связан с категорией / ролью / тегом Y»
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('category_tool', function (Blueprint $table) {
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tool_id')->constrained()->cascadeOnDelete();
            $table->primary(['category_id', 'tool_id']); // одну и ту же пару дважды не записать
        });

        Schema::create('role_tool', function (Blueprint $table) {
            $table->foreignId('role_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tool_id')->constrained()->cascadeOnDelete();
            $table->primary(['role_id', 'tool_id']);
        });

        Schema::create('tag_tool', function (Blueprint $table) {
            $table->foreignId('tag_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tool_id')->constrained()->cascadeOnDelete();
            $table->primary(['tag_id', 'tool_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tag_tool');
        Schema::dropIfExists('role_tool');
        Schema::dropIfExists('category_tool');
    }
};
