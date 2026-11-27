<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Http\Request;

// Журнал активности для Owner (доступ — middleware role:owner в routes/api.php)
class AdminActivityController extends Controller
{
    // GET /api/admin/activity?user=5&action=tool.created&page=2 — новые записи первыми, по 50 на страницу
    public function index(Request $request)
    {
        $request->validate([
            'user' => ['nullable', 'integer'],
            'action' => ['nullable', 'string', 'in:'.implode(',', array_keys(Audit::ACTIONS))],
        ]);

        $logs = ActivityLog::with('user:id,name')
            ->when($request->query('user'), fn ($q, $id) => $q->where('user_id', $id))
            ->when($request->query('action'), fn ($q, $action) => $q->where('action', $action))
            ->latest('id')
            ->paginate(50);

        return [
            'data' => $logs->getCollection()->map(fn (ActivityLog $log) => [
                'id' => $log->id,
                'user' => $log->user ? ['id' => $log->user->id, 'name' => $log->user->name] : null,
                'action' => $log->action,
                'action_label' => Audit::ACTIONS[$log->action] ?? $log->action,
                'description' => $log->description,
                'meta' => $log->meta,
                'ip' => $log->ip,
                'created_at' => $log->created_at->toDateTimeString(),
            ]),
            'page' => $logs->currentPage(),
            'last_page' => $logs->lastPage(),
            'total' => $logs->total(),
            // Для фильтров на странице: все пользователи и все виды действий
            'filters' => [
                'users' => User::orderBy('name')->get(['id', 'name']),
                'actions' => collect(Audit::ACTIONS)->map(fn ($label, $key) => ['value' => $key, 'label' => $label])->values(),
            ],
        ];
    }
}
