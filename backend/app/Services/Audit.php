<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

// Запись в журнал активности одной строкой: Audit::log('tool.created', 'Добавил инструмент «Cursor»', $tool)
class Audit
{
    // Подписи действий для экрана и фильтра в админке
    public const ACTIONS = [
        'auth.login' => 'Вход',
        'auth.login_failed' => 'Неудачный вход',
        'auth.logout' => 'Выход',
        '2fa.enabled' => '2FA включена',
        '2fa.disabled' => '2FA выключена',
        '2fa.recovery_used' => 'Вход по резервному коду',
        '2fa.recovery_regenerated' => 'Новые резервные коды',
        '2fa.reset' => '2FA сброшена Owner',
        'tool.created' => 'Инструмент добавлен',
        'tool.updated' => 'Инструмент изменён',
        'tool.deleted' => 'Инструмент удалён',
        'tool.images_added' => 'Скриншоты добавлены',
        'tool.approved' => 'Инструмент одобрен',
        'tool.rejected' => 'Инструмент отклонён',
        'category.created' => 'Категория добавлена',
        'comment.created' => 'Комментарий добавлен',
        'comment.deleted' => 'Комментарий удалён',
        'tool.rated' => 'Инструмент оценён',
        'profile.updated' => 'Имя изменено',
        'password.changed' => 'Пароль изменён',
        'user.created' => 'Пользователь создан',
        'user.updated' => 'Пользователь изменён',
        'user.disabled' => 'Вход пользователю отключён',
        'user.enabled' => 'Вход пользователю включён',
    ];

    public static function log(string $action, string $description, ?Model $subject = null, array $meta = [], ?User $user = null): void
    {
        ActivityLog::create([
            'user_id' => ($user ?? auth()->user())?->id, // по умолчанию — тот, кто вошёл
            'action' => $action,
            'subject_type' => $subject ? strtolower(class_basename($subject)) : null, // Tool → tool
            'subject_id' => $subject?->getKey(),
            'description' => mb_substr($description, 0, 255),
            'meta' => $meta ?: null,
            'ip' => request()->ip(),
        ]);
    }
}
