<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Tool;
use Illuminate\Support\Facades\Cache;

// Кешируемые данные: категории (с числом инструментов) и счётчики инструментов.
// Хранятся в Redis 10 минут. Как только инструменты или категории меняются — кеш сбрасываем (flush),
// следующий запрос посчитает заново. Так данные быстрые и не устаревают.
class ToolStats
{
    private const CATEGORIES_KEY = 'categories:with-counts';

    private const COUNTS_KEY = 'tools:counts';

    private const TTL = 600; // секунд; страховка, если сброс где-то забыли

    // Все категории + сколько в каждой одобренных инструментов
    public static function categories(): array
    {
        return Cache::remember(self::CATEGORIES_KEY, self::TTL, fn () => Category::query()
            ->withCount(['tools' => fn ($q) => $q->where('status', Tool::APPROVED)])
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name, 'tools_count' => $c->tools_count])
            ->all());
    }

    // Счётчики для Dashboard и админки
    public static function counts(): array
    {
        return Cache::remember(self::COUNTS_KEY, self::TTL, fn () => [
            'approved' => Tool::where('status', Tool::APPROVED)->count(),
            'pending' => Tool::where('status', Tool::PENDING)->count(),
            'categories' => Category::count(),
        ]);
    }

    // Сбросить кеш: вызывается после добавления, изменения, удаления, проверки инструмента и новой категории
    public static function flush(): void
    {
        Cache::forget(self::CATEGORIES_KEY);
        Cache::forget(self::COUNTS_KEY);
    }
}
