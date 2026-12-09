<?php

namespace App\Http\Controllers;

use App\Http\Requests\AdminUserRequest;
use App\Http\Resources\UserResource;
use App\Models\Role;
use App\Models\User;
use App\Services\Audit;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

// Пользователи (только Owner — проверяет middleware role:owner в routes/api.php):
// список, создать, изменить имя и роль, отключить и включить вход
class AdminUserController extends Controller
{
    // GET /api/admin/users — все пользователи; сначала активные, внутри — по имени
    public function index()
    {
        $users = User::with('role')->withCount('tools')
            ->orderByRaw('disabled_at is not null')
            ->orderBy('name')
            ->get();

        return UserResource::collection($users);
    }

    // POST /api/admin/users — создать пользователя. Пароль Owner передаёт сотруднику сам
    public function store(AdminUserRequest $request)
    {
        // password в модели хешируется сам (cast 'hashed') — в базу открытый пароль не попадает
        $user = User::create($request->validated());
        Audit::log('user.created', "Создал пользователя {$user->email} ({$user->role->name})", $user);

        return (new UserResource($user->loadCount('tools')))->response()->setStatusCode(201);
    }

    // PUT /api/admin/users/{id} — изменить имя и роль
    public function update(AdminUserRequest $request, User $user)
    {
        $data = $request->validated();
        $ownerRoleId = Role::where('slug', 'owner')->value('id');

        // Снять с себя Owner нельзя — иначе в системе может не остаться никого, кто управляет пользователями
        if ($user->is($request->user()) && (int) $data['role_id'] !== (int) $ownerRoleId) {
            throw ValidationException::withMessages(['role_id' => 'Нельзя снять с себя роль Owner.']);
        }

        $user->update($data);
        $changed = array_values(array_diff(array_keys($user->getChanges()), ['updated_at']));
        if ($changed) {
            Audit::log('user.updated', "Изменил пользователя {$user->email}", $user, ['fields' => $changed]);
        }

        return new UserResource($user->load('role')->loadCount('tools'));
    }

    // POST /api/admin/users/{id}/disable — отключить вход. Все его токены удаляются: из системы он выходит сразу
    public function disable(Request $request, User $user)
    {
        if ($user->is($request->user())) {
            throw ValidationException::withMessages(['user' => 'Нельзя отключить вход самому себе.']);
        }

        $user->forceFill(['disabled_at' => now()])->save();
        $user->tokens()->delete();
        Audit::log('user.disabled', "Отключил вход пользователю {$user->email}", $user);

        return new UserResource($user->load('role')->loadCount('tools'));
    }

    // POST /api/admin/users/{id}/reset-2fa — сбросить 2FA, если пользователь потерял телефон и резервные коды.
    // Его токены удаляются: дальше он входит по паролю и сам включает 2FA заново.
    // Себе — нельзя: свою 2FA Owner выключает в профиле с кодом, иначе захваченная сессия Owner сняла бы защиту
    public function resetTwoFactor(Request $request, User $user)
    {
        if ($user->is($request->user())) {
            throw ValidationException::withMessages(['user' => 'Свою 2FA выключай в профиле.']);
        }
        if (! $user->two_factor_confirmed_at) {
            throw ValidationException::withMessages(['user' => 'У пользователя 2FA и так выключена.']);
        }

        $user->clearTwoFactor();
        $user->tokens()->delete();
        Audit::log('2fa.reset', "Сбросил 2FA пользователю {$user->email}", $user);

        return new UserResource($user->load('role')->loadCount('tools'));
    }

    // POST /api/admin/users/{id}/enable — снова разрешить вход
    public function enable(User $user)
    {
        $user->forceFill(['disabled_at' => null])->save();
        Audit::log('user.enabled', "Включил вход пользователю {$user->email}", $user);

        return new UserResource($user->load('role')->loadCount('tools'));
    }
}
