<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

// Тег инструмента (таблица tags)
#[Fillable(['name'])]
class Tag extends Model
{
    // Инструменты с этим тегом (через таблицу tag_tool)
    public function tools(): BelongsToMany
    {
        return $this->belongsToMany(Tool::class);
    }
}
