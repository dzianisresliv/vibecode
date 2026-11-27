<?php

use App\Http\Controllers\AdminActivityController;
use App\Http\Controllers\AdminToolController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\LookupController;
use App\Http\Controllers\ToolController;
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
})->middleware('throttle:60,1'); // открыт без входа — поэтому не больше 60 запросов в минуту

// Вход. throttle:5,1 — не больше 5 попыток в минуту (защита от подбора пароля)
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
// Второй шаг входа (код Google Authenticator) — тоже не больше 5 попыток в минуту
Route::post('/login/2fa', [AuthController::class, 'loginTwoFactor'])->middleware('throttle:5,1');

// Только для вошедших: без правильного токена Laravel ответит 401.
// throttle:120,1 — не больше 120 запросов в минуту (защита от перегрузки)
Route::middleware(['auth:sanctum', 'throttle:120,1'])->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // 2FA в профиле: получить QR → подтвердить кодом → (по желанию) выключить кодом
    Route::post('/2fa/setup', [TwoFactorController::class, 'setup']);
    Route::post('/2fa/confirm', [TwoFactorController::class, 'confirm'])->middleware('throttle:10,1');
    Route::post('/2fa/disable', [TwoFactorController::class, 'disable'])->middleware('throttle:10,1');

    // Инструменты: GET /tools, GET /tools/{id}, POST /tools, PUT /tools/{id}, DELETE /tools/{id}
    Route::apiResource('tools', ToolController::class);

    // Скриншоты инструмента. scopeBindings: скриншот ищется только среди скриншотов этого инструмента
    Route::scopeBindings()->group(function () {
        Route::post('/tools/{tool}/images', [ToolImageController::class, 'store']);
        Route::delete('/tools/{tool}/images/{image}', [ToolImageController::class, 'destroy']);
    });

    // Админка: только Owner. Middleware role:owner проверяет роль раньше контроллера
    Route::middleware('role:owner')->prefix('admin')->group(function () {
        Route::get('/tools', [AdminToolController::class, 'index']);
        Route::post('/tools/{tool}/approve', [AdminToolController::class, 'approve']);
        Route::post('/tools/{tool}/reject', [AdminToolController::class, 'reject']);
        Route::get('/activity', [AdminActivityController::class, 'index']); // журнал активности
    });

    // Справочники для формы и фильтров
    Route::get('/roles', [LookupController::class, 'roles']);
    Route::get('/categories', [LookupController::class, 'categories']);
    Route::post('/categories', [LookupController::class, 'storeCategory']);
    Route::get('/tags', [LookupController::class, 'tags']);
    Route::get('/stats', [LookupController::class, 'stats']);
});
