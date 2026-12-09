<?php

use App\Http\Controllers\AdminActivityController;
use App\Http\Controllers\AdminToolController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\LookupController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ToolController;
use App\Http\Controllers\ToolFeedbackController;
use App\Http\Controllers\ToolImageController;
use App\Http\Controllers\TwoFactorController;
use Illuminate\Support\Facades\Route;

// Проверка связи: Next.js запрашивает этот адрес и показывает ответ
Route::get('/ping', function () {
    // JSON_UNESCAPED_UNICODE — русские буквы в ответе как есть, а не П...
    return response()->json([
        'message' => 'Привет от Laravel!',
        'time' => now()->toDateTimeString(),
    ], 200, [], JSON_UNESCAPED_UNICODE);
})->middleware('throttle:ping'); // открыт без входа — не больше 60 запросов в минуту

// Вход — не больше 5 попыток в минуту (защита от подбора пароля). Лимиты — AppServiceProvider
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
// Второй шаг входа (код Google Authenticator) — тоже не больше 5 попыток в минуту
Route::post('/login/2fa', [AuthController::class, 'loginTwoFactor'])->middleware('throttle:login-2fa');

// Только для вошедших: без правильного токена Laravel ответит 401.
// throttle:api — не больше 120 запросов в минуту (защита от перегрузки)
Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Профиль: сменить своё имя и пароль
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/password', [ProfileController::class, 'password'])->middleware('throttle:password');

    // 2FA в профиле: получить QR → подтвердить кодом → (по желанию) выключить кодом
    Route::post('/2fa/setup', [TwoFactorController::class, 'setup']);
    Route::post('/2fa/confirm', [TwoFactorController::class, 'confirm'])->middleware('throttle:two-factor');
    Route::post('/2fa/disable', [TwoFactorController::class, 'disable'])->middleware('throttle:two-factor');
    Route::post('/2fa/recovery-codes', [TwoFactorController::class, 'regenerateRecoveryCodes'])->middleware('throttle:two-factor');

    // Инструменты: GET /tools, GET /tools/{id}, POST /tools, PUT /tools/{id}, DELETE /tools/{id}
    Route::apiResource('tools', ToolController::class);

    // Скриншоты инструмента. scopeBindings: скриншот ищется только среди скриншотов этого инструмента
    Route::scopeBindings()->group(function () {
        Route::post('/tools/{tool}/images', [ToolImageController::class, 'store']);
        Route::delete('/tools/{tool}/images/{image}', [ToolImageController::class, 'destroy']);
        // Комментарии: комментарий ищется только среди комментариев этого инструмента
        Route::delete('/tools/{tool}/comments/{comment}', [ToolFeedbackController::class, 'destroyComment']);
    });

    // Комментарии и оценка (только одобренные инструменты). Добавлять — не больше 10 в минуту
    Route::get('/tools/{tool}/comments', [ToolFeedbackController::class, 'comments']);
    Route::post('/tools/{tool}/comments', [ToolFeedbackController::class, 'storeComment'])->middleware('throttle:comments');
    Route::put('/tools/{tool}/rating', [ToolFeedbackController::class, 'rate'])->middleware('throttle:ratings');

    // Админка: только Owner. Middleware role:owner проверяет роль раньше контроллера
    Route::middleware('role:owner')->prefix('admin')->group(function () {
        Route::get('/tools', [AdminToolController::class, 'index']);
        Route::post('/tools/{tool}/approve', [AdminToolController::class, 'approve']);
        Route::post('/tools/{tool}/reject', [AdminToolController::class, 'reject']);
        Route::get('/activity', [AdminActivityController::class, 'index']); // журнал активности

        // Пользователи: список, создать, изменить имя и роль, отключить и включить вход
        Route::get('/users', [AdminUserController::class, 'index']);
        Route::post('/users', [AdminUserController::class, 'store']);
        Route::put('/users/{user}', [AdminUserController::class, 'update']);
        Route::post('/users/{user}/disable', [AdminUserController::class, 'disable']);
        Route::post('/users/{user}/enable', [AdminUserController::class, 'enable']);
        Route::post('/users/{user}/reset-2fa', [AdminUserController::class, 'resetTwoFactor']);
    });

    // Справочники для формы и фильтров
    Route::get('/roles', [LookupController::class, 'roles']);
    Route::get('/categories', [LookupController::class, 'categories']);
    Route::post('/categories', [LookupController::class, 'storeCategory']);
    Route::get('/tags', [LookupController::class, 'tags']);
    Route::get('/stats', [LookupController::class, 'stats']);
});
