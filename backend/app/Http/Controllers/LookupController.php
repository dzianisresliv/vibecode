<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Role;
use App\Models\Tag;
use App\Services\Audit;
use App\Services\ToolStats;
use Illuminate\Http\Request;

// Справочники для формы и фильтров: роли, категории, теги
class LookupController extends Controller
{
    // GET /api/roles — все роли (чекбоксы в форме, фильтр по роли)
    public function roles()
    {
        return Role::orderBy('id')->get(['id', 'slug', 'name']);
    }

    // GET /api/categories — все категории с числом одобренных инструментов (из кеша Redis)
    public function categories()
    {
        return ToolStats::categories();
    }

    // GET /api/stats — счётчики: одобрено, ждут проверки, категорий (из кеша Redis)
    public function stats()
    {
        return ToolStats::counts();
    }

    // POST /api/categories — добавить категорию («избор/добавяне на категория» из урока)
    public function storeCategory(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', 'unique:categories,name'],
        ]);

        $category = Category::create($data);
        ToolStats::flush(); // новая категория → кеш категорий устарел
        Audit::log('category.created', "Добавил категорию «{$category->name}»", $category);

        return response()->json($category->only(['id', 'name']), 201);
    }

    // GET /api/tags — все теги (фильтр по тегу)
    public function tags()
    {
        return Tag::orderBy('name')->get(['id', 'name']);
    }
}
