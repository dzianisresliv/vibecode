<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Лимиты запросов. У каждого — своё имя и свой счётчик.
        // (Лимиты числами — throttle:10,1 — считают все запросы пользователя в ОДНОМ счётчике:
        // открытие страниц съедало лимит комментариев, а проверки /api/ping — попытки входа.)
        $byUser = fn (Request $request) => (string) ($request->user()?->id ?? $request->ip());
        // Поле запроса как строка. Прислали список (email[]=…) — пустая строка, а не ошибка 500;
        // сам запрос потом отклонит валидация (422)
        $field = fn (Request $request, string $name) => is_string($value = $request->input($name)) ? $value : '';

        RateLimiter::for('ping', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));
        // Вход считаем по паре «email + адрес», а не только по адресу: все запросы приходят к Laravel
        // с сервера Next.js с одного IP, и лимит по IP был бы общим — 5 чужих ошибок закрыли бы вход всем
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(5)
            ->by(mb_strtolower($field($request, 'email')).'|'.$request->ip()));
        // Второй шаг — по «пропуску» (challenge), который выдаётся только после верного пароля
        RateLimiter::for('login-2fa', fn (Request $request) => Limit::perMinute(5)
            ->by($field($request, 'challenge').'|'.$request->ip()));
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($byUser($request)));
        RateLimiter::for('two-factor', fn (Request $request) => Limit::perMinute(10)->by($byUser($request)));
        RateLimiter::for('comments', fn (Request $request) => Limit::perMinute(10)->by($byUser($request)));
        RateLimiter::for('ratings', fn (Request $request) => Limit::perMinute(30)->by($byUser($request)));
        // Смена пароля проверяет текущий пароль — не больше 5 попыток в минуту, чтобы его не подбирали
        RateLimiter::for('password', fn (Request $request) => Limit::perMinute(5)->by($byUser($request)));
    }
}
