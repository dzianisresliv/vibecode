<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

// Middleware «пускать только эти роли». В маршруте: ->middleware('role:owner') или 'role:owner,pm'.
// Срабатывает ДО контроллера: чужая роль получает 403 и до кода админки не доходит.
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $role = $request->user()?->role?->slug;

        abort_unless($role && in_array($role, $roles, true), 403, 'Недостаточно прав.');

        return $next($request);
    }
}
