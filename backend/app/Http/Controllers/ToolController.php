<?php

namespace App\Http\Controllers;

use App\Http\Requests\ToolRequest;
use App\Http\Resources\ToolResource;
use App\Models\Tag;
use App\Models\Tool;
use App\Services\Audit;
use App\Services\ToolStats;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// CRUD инструментов: список с фильтрами, просмотр, добавление, изменение, удаление
class ToolController extends Controller
{
    // Связи, которые подгружаем вместе с инструментом (одним запросом на каждую, а не на каждый инструмент)
    private const RELATIONS = ['user', 'roles', 'categories', 'tags', 'images', 'reviewer'];

    // Правила для фильтров списка (общие со списком в админке)
    public const FILTER_RULES = [
        'role' => ['nullable', 'string', 'max:50'],
        'category' => ['nullable', 'integer'],
        'name' => ['nullable', 'string', 'max:255'],
        'tag' => ['nullable', 'string', 'max:50'],
        // Страницы: ?page=2&per_page=12 (по умолчанию 12 на странице, не больше 50)
        'page' => ['nullable', 'integer', 'min:1'],
        'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
    ];

    public const PER_PAGE = 12;

    // GET /api/tools?role=qa&category=2&name=cur&tag=ide — список с фильтрами (любой фильтр можно не указывать).
    // В общем списке только одобренные. ?mine=1 — свои инструменты в любом статусе (для профиля)
    public function index(Request $request)
    {
        // Фильтры — только строки и числа: список (?name[]=…) вместо строки — 422, а не ошибка 500
        $request->validate(self::FILTER_RULES + ['mine' => ['nullable', 'boolean']]);

        $tools = $this->withFeedback(Tool::with(self::RELATIONS), $request)
            ->when(
                $request->boolean('mine'),
                fn ($q) => $q->where('user_id', $request->user()->id),
                fn ($q) => $q->where('status', Tool::APPROVED),
            )
            // роль — по короткому имени (slug)
            ->when($request->query('role'), fn ($q, $role) => $q->whereHas('roles', fn ($r) => $r->where('slug', $role)))
            // категория — по номеру
            ->when($request->query('category'), fn ($q, $id) => $q->whereHas('categories', fn ($c) => $c->where('categories.id', $id)))
            // название — частичное совпадение: «cur» найдёт «Cursor»
            ->when($request->query('name'), fn ($q, $name) => $q->where('name', 'like', "%{$name}%"))
            // тег — по слову
            ->when($request->query('tag'), fn ($q, $tag) => $q->whereHas('tags', fn ($t) => $t->where('name', $tag)))
            ->latest()
            ->latest('id') // добавлены в одну секунду — новее тот, у кого номер больше
            // По страницам: в ответе data — инструменты страницы, meta.total — сколько всего, meta.last_page — страниц
            ->paginate($request->integer('per_page', self::PER_PAGE))
            ->withQueryString();

        return ToolResource::collection($tools);
    }

    // GET /api/tools/{id} — один инструмент
    public function show(Request $request, Tool $tool)
    {
        // Неодобренный инструмент видят только автор и Owner
        $user = $request->user();
        abort_unless(
            $tool->status === Tool::APPROVED || $tool->user_id === $user->id || $user->role->slug === 'owner',
            404,
        );

        $tool->load(self::RELATIONS)->loadAvg('ratings', 'stars')->loadCount(['ratings', 'comments'])
            ->load(['ratings' => fn ($q) => $q->where('user_id', $user->id)]);

        return new ToolResource($tool);
    }

    // POST /api/tools — добавить инструмент (автор — тот, кто вошёл)
    public function store(ToolRequest $request)
    {
        // transaction: инструмент и все его связи сохраняются вместе — или ничего, если где-то ошибка
        $tool = DB::transaction(function () use ($request) {
            // Новый инструмент всегда ждёт проверки Owner: статус pending ставит база
            // (значение по умолчанию в миграции), а status нет в $fillable — подменить его из формы нельзя
            $tool = $request->user()->tools()->create($request->validated());
            $this->syncLinks($tool, $request);

            return $tool;
        });
        ToolStats::flush(); // новый инструмент → счётчики устарели
        Audit::log('tool.created', "Добавил инструмент «{$tool->name}»", $tool);

        // refresh — перечитать из базы статус pending, который поставила сама база (иначе в ответе status: null)
        return (new ToolResource($tool->refresh()->load(self::RELATIONS)))->response()->setStatusCode(201);
    }

    // PUT /api/tools/{id} — изменить инструмент
    public function update(ToolRequest $request, Tool $tool)
    {
        // Чужой инструмент менять нельзя (кроме Owner)
        abort_unless($tool->canBeEditedBy($request->user()), 403, 'Недостаточно прав.');

        $changed = [];
        DB::transaction(function () use ($request, $tool, &$changed) {
            $tool->update($request->validated());
            $changed = array_keys($tool->getChanges()); // какие поля реально поменялись
            $this->syncLinks($tool, $request);
            $tool->sendBackToReviewIfNeeded($request->user());
        });
        Audit::log('tool.updated', "Изменил инструмент «{$tool->name}»", $tool, ['fields' => array_values(array_diff($changed, ['updated_at']))]);
        ToolStats::flush(); // могли смениться категории инструмента

        return new ToolResource($tool->load(self::RELATIONS));
    }

    // DELETE /api/tools/{id} — удалить инструмент (связи и строки скриншотов база удалит сама)
    public function destroy(Request $request, Tool $tool)
    {
        // Чужой инструмент удалить нельзя (кроме Owner)
        abort_unless($tool->canBeEditedBy($request->user()), 403, 'Недостаточно прав.');

        // Файлы скриншотов база не удаляет — убираем папку инструмента сами
        Storage::disk('public')->deleteDirectory("tools/{$tool->id}");
        $tool->delete();
        ToolStats::flush();
        // Инструмента уже нет — название сохраняем в тексте записи
        Audit::log('tool.deleted', "Удалил инструмент «{$tool->name}»", $tool);

        return response()->noContent();
    }

    // Средняя оценка, число оценок и комментариев, оценка того, кто смотрит — одним запросом на список
    private function withFeedback($query, Request $request)
    {
        return $query->withAvg('ratings', 'stars')
            ->withCount(['ratings', 'comments'])
            ->with(['ratings' => fn ($q) => $q->where('user_id', $request->user()->id)]);
    }

    // Записать связи инструмента: роли, категории, теги.
    // sync — оставить ровно те, что пришли из формы (лишние убрать, новые добавить).
    private function syncLinks(Tool $tool, ToolRequest $request): void
    {
        $tool->roles()->sync($request->input('role_ids', []));
        $tool->categories()->sync($request->input('category_ids', []));

        // Тег, которого ещё нет в базе, создаётся автоматически
        $tagIds = collect($request->input('tags', []))
            ->map(fn ($name) => trim($name))
            ->filter()
            ->unique()
            ->map(fn ($name) => Tag::firstOrCreate(['name' => $name])->id);
        $tool->tags()->sync($tagIds);
    }
}
