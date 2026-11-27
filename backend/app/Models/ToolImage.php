<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Скриншот инструмента (таблица tool_images)
#[Fillable(['path'])]
class ToolImage extends Model
{
    // Чей это скриншот
    public function tool(): BelongsTo
    {
        return $this->belongsTo(Tool::class);
    }
}
