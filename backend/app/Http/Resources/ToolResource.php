<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

// Какие поля инструмента отдаём сайту
class ToolResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'url' => $this->url,
            'documentation_url' => $this->documentation_url,
            'documentation' => $this->documentation,
            'description' => $this->description,
            'usage' => $this->usage,
            'examples' => $this->examples,
            'author' => ['id' => $this->user->id, 'name' => $this->user->name],
            'roles' => $this->roles->map(fn ($r) => ['id' => $r->id, 'slug' => $r->slug, 'name' => $r->name]),
            'categories' => $this->categories->map(fn ($c) => ['id' => $c->id, 'name' => $c->name]),
            'tags' => $this->tags->pluck('name'),
            // url — готовая ссылка на картинку: http://localhost:8000/storage/tools/1/xxx.png
            'images' => $this->images->map(fn ($i) => ['id' => $i->id, 'url' => Storage::disk('public')->url($i->path)]),
            'status' => $this->status,                                  // pending | approved | rejected
            'reviewed_by' => $this->reviewer ? ['id' => $this->reviewer->id, 'name' => $this->reviewer->name] : null,
            'reviewed_at' => $this->reviewed_at?->toDateTimeString(),
            // Причина отказа. Отклонённый инструмент видят только автор и Owner (см. ToolController::show)
            'rejection_reason' => $this->status === 'rejected' ? $this->rejection_reason : null,
            'created_at' => $this->created_at?->toDateTimeString(),
            // Рейтинг и комментарии (есть в списке и на странице инструмента; в админке — null)
            'rating_avg' => $this->ratings_avg_stars !== null ? round((float) $this->ratings_avg_stars, 1) : null,
            'rating_count' => $this->ratings_count,
            'comments_count' => $this->comments_count,
            'my_rating' => $this->relationLoaded('ratings') ? $this->ratings->first()?->stars : null,
        ];
    }
}
