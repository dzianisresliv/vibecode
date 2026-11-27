<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

// Категория инструментов (таблица categories)
#[Fillable(['name'])]
class Category extends Model
{
    // Инструменты в этой категории (через таблицу category_tool)
    public function tools(): BelongsToMany
    {
        return $this->belongsToMany(Tool::class);
    }
}
