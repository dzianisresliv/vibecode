<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

// Роль: owner, backend, frontend, pm, qa, designer (таблица roles)
#[Fillable(['slug', 'name'])]
class Role extends Model
{
    // Пользователи с этой ролью
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    // Инструменты, которые рекомендованы этой роли (через таблицу role_tool)
    public function tools(): BelongsToMany
    {
        return $this->belongsToMany(Tool::class);
    }
}
