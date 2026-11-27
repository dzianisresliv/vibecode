<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Комментарий к инструменту (таблица tool_comments)
#[Fillable(['body'])]
class ToolComment extends Model
{
    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class);
    }

    // Автор комментария
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // Удалить комментарий могут его автор и Owner
    public function canBeDeletedBy(User $user): bool
    {
        return (int) $this->user_id === (int) $user->id || $user->role->slug === 'owner';
    }
}
