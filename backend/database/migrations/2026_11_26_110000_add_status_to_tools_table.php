<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Модерация: новый инструмент ждёт проверки Owner, в общем списке виден только одобренный
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tools', function (Blueprint $table) {
            $table->string('status', 20)->default('pending')->index();                     // pending | approved | rejected
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete(); // кто проверил
            $table->timestamp('reviewed_at')->nullable();                                   // когда проверил
        });

        // Инструменты, добавленные до модерации, уже были в общем списке — считаем их одобренными
        DB::table('tools')->update(['status' => 'approved']);
    }

    public function down(): void
    {
        Schema::table('tools', function (Blueprint $table) {
            $table->dropConstrainedForeignId('reviewed_by');
            $table->dropColumn(['status', 'reviewed_at']);
        });
    }
};
