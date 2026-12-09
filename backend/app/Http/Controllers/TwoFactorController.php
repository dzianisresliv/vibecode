<?php

namespace App\Http\Controllers;

use App\Services\Audit;
use App\Services\TwoFactor;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

// Включение и выключение 2FA в профиле (пользователь уже вошёл)
class TwoFactorController extends Controller
{
    public function __construct(private TwoFactor $twoFactor) {}

    // POST /api/2fa/setup — шаг 1: создать секрет и отдать QR для сканирования.
    // 2FA ещё не включена: включится, только когда пользователь введёт первый код (confirm)
    public function setup(Request $request)
    {
        $user = $request->user();
        abort_if($user->two_factor_confirmed_at, 409, '2FA уже включена.');

        $secret = $this->twoFactor->newSecret();
        $user->forceFill(['two_factor_secret' => $secret, 'two_factor_last_slot' => null])->save();

        return [
            'qr_svg' => $this->twoFactor->qrSvg($user, $secret),
            'secret' => $secret, // если камера не сканирует — ввести вручную в приложении
        ];
    }

    // POST /api/2fa/confirm — шаг 2: код из приложения совпал → 2FA включена
    public function confirm(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        $user = $request->user();
        abort_if(! $user->two_factor_secret, 409, 'Сначала начни настройку 2FA.');
        abort_if($user->two_factor_confirmed_at, 409, '2FA уже включена.');

        $this->checkCode($user, $data['code']);
        $user->forceFill(['two_factor_confirmed_at' => now()])->save();
        Audit::log('2fa.enabled', 'Включил двухфакторную защиту', $user);

        // Резервные коды показываем сразу и один раз — пользователь их сохраняет
        return ['recovery_codes' => $this->twoFactor->newRecoveryCodes($user)];
    }

    // POST /api/2fa/disable — выключить 2FA. Нужен текущий код: чужой человек с открытой сессией не выключит
    public function disable(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        $user = $request->user();
        abort_if(! $user->two_factor_confirmed_at, 409, '2FA и так выключена.');

        $this->checkCode($user, $data['code']);
        $user->clearTwoFactor();
        Audit::log('2fa.disabled', 'Выключил двухфакторную защиту', $user);

        return response()->noContent();
    }

    // POST /api/2fa/recovery-codes — новые резервные коды вместо старых. Нужен текущий код из приложения
    public function regenerateRecoveryCodes(Request $request)
    {
        $data = $request->validate(['code' => ['required', 'string']]);
        $user = $request->user();
        abort_if(! $user->two_factor_confirmed_at, 409, '2FA выключена.');
        $this->checkCode($user, $data['code']);

        $codes = $this->twoFactor->newRecoveryCodes($user);
        Audit::log('2fa.recovery_regenerated', 'Создал новые резервные коды 2FA', $user);

        return ['recovery_codes' => $codes];
    }

    private function checkCode($user, string $code): void
    {
        if (! $this->twoFactor->verify($user, $user->two_factor_secret, $code)) {
            throw ValidationException::withMessages(['code' => 'Неверный код. Введи код, который сейчас показывает приложение.']);
        }
    }
}
