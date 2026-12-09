<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\Audit;
use App\Services\TwoFactor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    // POST /api/login — проверить email и пароль, выдать токен входа
    public function login(Request $request)
    {
        // Валидация: email и пароль обязательны, email — в правильном формате
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $data['email'])->first();

        // Одна и та же ошибка для «нет такого email» и «неверный пароль»,
        // чтобы по ответу нельзя было узнать, какие email есть в системе
        // Хеш проверяем и для несуществующего email — иначе по времени ответа видно, есть ли такой email
        $hash = $user?->password ?? '$2y$12$'.str_repeat('a', 53);
        if (! Hash::check($data['password'], $hash) || ! $user) {
            // В журнал — и неизвестный email (подбор пароля тоже стоит видеть)
            Audit::log('auth.login_failed', "Неудачный вход: {$data['email']}", $user, [], $user);
            throw ValidationException::withMessages([
                'email' => 'Неверный email или пароль.',
            ]);
        }

        // Owner отключил вход. Сообщаем только после верного пароля — так по ответу не узнать, чей email отключён
        if ($user->disabled_at) {
            Audit::log('auth.login_failed', "Вход отключён: {$user->email}", $user, [], $user);
            throw ValidationException::withMessages([
                'email' => 'Вход для этой учётной записи отключён. Обратись к Owner.',
            ]);
        }

        // 2FA включена — токен пока не даём. Выдаём «пропуск на второй шаг» (challenge) на 5 минут:
        // по нему /login/2fa примет код из Google Authenticator
        if ($user->two_factor_confirmed_at) {
            $challenge = Str::random(64);
            Cache::put("2fa-login:{$challenge}", ['user_id' => $user->id, 'attempts' => 0], now()->addMinutes(5));

            return ['two_factor' => true, 'challenge' => $challenge];
        }

        return $this->issueToken($user);
    }

    // POST /api/login/2fa — второй шаг входа: пропуск с первого шага + код из приложения
    public function loginTwoFactor(Request $request, TwoFactor $twoFactor)
    {
        $data = $request->validate([
            'challenge' => ['required', 'string'],
            'code' => ['required', 'string'],
        ]);

        $key = "2fa-login:{$data['challenge']}";
        $pending = Cache::get($key);
        $user = $pending ? User::find($pending['user_id']) : null;

        // Нет пропуска, 2FA уже выключена или вход отключили, пока вводили код — начать заново
        if (! $user || ! $user->two_factor_confirmed_at || $user->disabled_at) {
            throw ValidationException::withMessages(['code' => 'Время на ввод кода вышло. Войди заново.']);
        }

        // Код из приложения или один из резервных кодов (если телефона нет под рукой)
        $byApp = $twoFactor->verify($user, $user->two_factor_secret, $data['code']);
        $byRecovery = ! $byApp && $twoFactor->useRecoveryCode($user, $data['code']);

        if (! $byApp && ! $byRecovery) {
            Audit::log('auth.login_failed', 'Неверный код 2FA при входе', $user, [], $user);
            // Не больше 5 попыток на один пропуск — потом вход начинается заново с пароля
            $pending['attempts']++;
            $pending['attempts'] >= 5 ? Cache::forget($key) : Cache::put($key, $pending, now()->addMinutes(5));

            throw ValidationException::withMessages(['code' => 'Неверный код.']);
        }

        Cache::forget($key); // пропуск одноразовый
        if ($byRecovery) {
            $left = count($user->two_factor_recovery_codes ?? []);
            Audit::log('2fa.recovery_used', "Вход по резервному коду (осталось: {$left})", $user, [], $user);
        }

        return $this->issueToken($user);
    }

    // Токен — длинная случайная строка. Next.js будет передавать её в каждом запросе
    private function issueToken(User $user): array
    {
        Audit::log('auth.login', $user->two_factor_confirmed_at ? 'Вход (пароль + код 2FA)' : 'Вход', $user, [], $user);

        return [
            'token' => $user->createToken('web')->plainTextToken,
            'user' => new UserResource($user),
        ];
    }

    // GET /api/user — кто вошёл (по токену из запроса)
    public function me(Request $request)
    {
        return new UserResource($request->user());
    }

    // POST /api/logout — удалить текущий токен, после этого он больше не работает
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        Audit::log('auth.logout', 'Выход', $request->user());

        return response()->noContent();
    }
}
