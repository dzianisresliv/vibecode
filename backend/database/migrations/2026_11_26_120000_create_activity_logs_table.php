<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Журнал активности (audit log): кто, что и когда сделал. Записи только добавляются — не меняются и не удаляются
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete(); // кто (null — неизвестный, например неудачный вход)
            $table->string('action', 50)->index();                                   // что: tool.created, auth.login…
            $table->string('subject_type', 50)->nullable();                          // над чем: tool, user, category
            $table->unsignedBigInteger('subject_id')->nullable();                    // номер этой записи
            $table->string('description');                                           // по-человечески: «Добавил инструмент «Cursor»»
            $table->json('meta')->nullable();                                        // подробности: изменённые поля и т. п.
            $table->string('ip', 45)->nullable();                                    // с какого адреса
            $table->timestamp('created_at')->useCurrent()->index();                  // когда
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_logs');
    }
};
