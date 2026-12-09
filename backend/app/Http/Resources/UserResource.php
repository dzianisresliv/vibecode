<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// Какие поля пользователя отдаём сайту. Пароль и служебные поля сюда не попадают.
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role->slug,       // owner, backend… — из таблицы roles
            'role_label' => $this->role->name, // Owner, Backend… — название для экрана
            'two_factor_enabled' => $this->two_factor_confirmed_at !== null, // 2FA включена?
            // Сколько резервных кодов 2FA ещё не использовано (сами коды не отдаём никогда)
            'recovery_codes_left' => $this->two_factor_confirmed_at ? count($this->two_factor_recovery_codes ?? []) : 0,
            'disabled' => $this->disabled_at !== null,                        // вход отключён Owner?
            'tools_count' => $this->whenCounted('tools'),                     // только в списке пользователей админки
            'created_at' => $this->created_at?->toDateTimeString(),
        ];
    }
}
