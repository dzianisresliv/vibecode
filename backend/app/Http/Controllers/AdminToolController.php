<?php

namespace App\Http\Controllers;

use App\Http\Resources\ToolResource;
use App\Models\Tool;
use App\Services\Audit;
use App\Services\ToolStats;
use Illuminate\Http\Request;

// Админка инструментов (только Owner — проверяет middleware role:owner в routes/api.php)
class AdminToolController extends Controller
{
    private const RELATIONS = ['user', 'roles', 'categories', 'tags', 'images', 'reviewer'];

    // GET /api/admin/tools?status=pending&category=2&role=qa&name=cur — все инструменты в любом статусе
    public function index(Request $request)
    {
        $request->validate(ToolController::FILTER_RULES + ['status' => ['nullable', 'in:pending,approved,rejected']]);

        $tools = Tool::with(self::RELATIONS)
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->when($request->query('role'), fn ($q, $role) => $q->whereHas('roles', fn ($r) => $r->where('slug', $role)))
            ->when($request->query('category'), fn ($q, $id) => $q->whereHas('categories', fn ($c) => $c->where('categories.id', $id)))
            ->when($request->query('name'), fn ($q, $name) => $q->where('name', 'like', "%{$name}%"))
            // Сначала ждущие проверки, внутри — новые первыми
            ->orderByRaw("status = 'pending' desc")
            ->latest()
            ->latest('id') // добавлены в одну секунду — новее тот, у кого номер больше
            ->paginate($request->integer('per_page', ToolController::PER_PAGE)) // по страницам, как общий список
            ->withQueryString();

        return ToolResource::collection($tools);
    }

    // POST /api/admin/tools/{tool}/approve — одобрить: инструмент появится в общем списке
    public function approve(Request $request, Tool $tool)
    {
        return $this->review($request, $tool, 'approved', null);
    }

    // POST /api/admin/tools/{tool}/reject — отклонить с причиной: в общем списке не появится,
    // автор увидит статус и причину в профиле и на странице инструмента
    public function reject(Request $request, Tool $tool)
    {
        $data = $request->validate(
            ['reason' => ['required', 'string', 'max:1000']],
            ['reason.required' => 'Напиши причину отказа — её увидит автор.', 'reason.max' => 'Причина — до 1000 символов.'],
        );

        return $this->review($request, $tool, 'rejected', trim($data['reason']));
    }

    private function review(Request $request, Tool $tool, string $status, ?string $reason)
    {
        $tool->forceFill([
            'status' => $status,
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
            'rejection_reason' => $reason, // одобрили — причина прошлого отказа больше не нужна
        ])->save();
        ToolStats::flush(); // одобрен/отклонён → счётчики и числа в категориях изменились
        Audit::log(
            "tool.{$status}",
            ($status === Tool::APPROVED ? 'Одобрил' : 'Отклонил')." инструмент «{$tool->name}»",
            $tool,
            $reason ? ['reason' => $reason] : [],
        );

        return new ToolResource($tool->load(self::RELATIONS));
    }
}
