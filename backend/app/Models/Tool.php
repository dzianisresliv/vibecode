<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

// AI-инструмент (таблица tools)
#[Fillable(['name', 'url', 'documentation_url', 'documentation', 'description', 'usage', 'examples'])]
class Tool extends Model
{
    // Статусы модерации
    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime'];
    }

    // Менять инструмент, его скриншоты и удалять его могут только автор и Owner
    public function canBeEditedBy(User $user): bool
    {
        return (int) $this->user_id === (int) $user->id || $user->role->slug === 'owner';
    }

    // Автор изменил инструмент — он снова уходит на проверку Owner.
    // Иначе одобренную ссылку можно было бы подменить (например, на фишинговую) без проверки
    public function sendBackToReviewIfNeeded(User $editor): void
    {
        if ($editor->role->slug !== 'owner') {
            // Причину прошлого отказа убираем: автор исправил, Owner смотрит заново
            $this->forceFill(['status' => self::PENDING, 'reviewed_by' => null, 'reviewed_at' => null, 'rejection_reason' => null])->save();
        }
    }

    // Кто проверил (Owner)
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    // Кто добавил инструмент
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // Категории инструмента (может быть несколько)
    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class);
    }

    // Роли, которым инструмент рекомендован (чекбоксы в форме)
    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class);
    }

    // Теги инструмента
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class);
    }

    // Скриншоты инструмента
    public function images(): HasMany
    {
        return $this->hasMany(ToolImage::class);
    }

    // Комментарии к инструменту
    public function comments(): HasMany
    {
        return $this->hasMany(ToolComment::class);
    }

    // Оценки 1–5
    public function ratings(): HasMany
    {
        return $this->hasMany(ToolRating::class);
    }
}
