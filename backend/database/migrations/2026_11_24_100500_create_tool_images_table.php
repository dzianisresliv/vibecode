<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Скриншоты инструмента: у одного инструмента может быть много картинок
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tool_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tool_id')->constrained()->cascadeOnDelete(); // удалили инструмент → удалились его картинки
            $table->string('path');                                         // путь к файлу картинки
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tool_images');
    }
};
