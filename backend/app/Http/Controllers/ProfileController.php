<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Services\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

// Свой профиль: сменить имя и пароль. Менять можно только себя — пользователь берётся из токена,
// номера пользователя в адресе нет
class ProfileController extends Controller
{
    // PUT /api/profile — сменить имя
    public function update(Request $request)
    {
        $data = $request->validate(
            ['name' => ['required', 'string', 'max:255']],
            ['name.required' => 'Укажи имя.', 'name.max' => 'Имя — до 255 символов.'],
        );

        $user = $request->user();
        $user->update(['name' => trim($data['name'])]);
        if ($user->wasChanged('name')) {
            Audit::log('profile.updated', 'Изменил своё имя', $user);
        }

        return new UserResource($user);
    }

    // PUT /api/profile/password — сменить пароль. Нужен текущий пароль: чужой человек с открытой сессией не сменит.
    // После смены все другие входы (токены) закрываются, текущий остаётся
    public function password(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            // confirmed — поле password_confirmation должно совпасть; max:72 — дальше bcrypt не различает символы
            'password' => ['required', 'string', 'max:72', 'confirmed', 'different:current_password', Password::min(8)->letters()->numbers()],
        ], [
            'current_password.required' => 'Введи текущий пароль.',
            'password.required' => 'Введи новый пароль.',
            'password.confirmed' => 'Новый пароль и повтор не совпадают.',
            'password.different' => 'Новый пароль должен отличаться от текущего.',
            'password.max' => 'Пароль — до 72 символов.',
            'password.min' => 'Пароль — от 8 символов.',
            'password.letters' => 'В пароле нужна хотя бы одна буква.',
            'password.numbers' => 'В пароле нужна хотя бы одна цифра.',
        ]);

        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Текущий пароль неверный.']);
        }

        $user->update(['password' => $data['password']]); // cast 'hashed' — в базу попадает только хеш
        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();
        Audit::log('password.changed', 'Сменил пароль', $user);

        return response()->noContent();
    }
}
