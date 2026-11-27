<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// 2FA через Google Authenticator: у пользователя появляется секрет, из которого телефон и сервер
// независимо считают одинаковый 6-значный код раз в 30 секунд
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('two_factor_secret')->nullable();                 // секрет (хранится зашифрованным)
            $table->timestamp('two_factor_confirmed_at')->nullable();      // когда включил; null = 2FA выключена
            $table->unsignedBigInteger('two_factor_last_slot')->nullable(); // номер последнего принятого кода — повторно его не примем
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['two_factor_secret', 'two_factor_confirmed_at', 'two_factor_last_slot']);
        });
    }
};
