<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Причина отказа: Owner пишет её, когда отклоняет инструмент, автор видит её в профиле и на странице инструмента
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tools', function (Blueprint $table) {
            $table->text('rejection_reason')->nullable(); // null — не отклонён (или причина уже неактуальна)
        });
    }

    public function down(): void
    {
        Schema::table('tools', function (Blueprint $table) {
            $table->dropColumn('rejection_reason');
        });
    }
};
