<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

// Проверка полей пользователя в админке. Создать: имя, почта, роль, пароль. Изменить: имя и роль.
// Кто может — проверяет middleware role:owner в routes/api.php
class AdminUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'role_id' => ['required', 'integer', 'exists:roles,id'],
        ];

        // Почта и пароль — только при создании (POST). Менять их — в п.8 профиля, не здесь
        if ($this->isMethod('post')) {
            $rules['email'] = ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')];
            // От 8 символов, буквы и цифры. max:72 — дальше bcrypt не различает символы
            $rules['password'] = ['required', 'string', 'max:72', Password::min(8)->letters()->numbers()];
        }

        return $rules;
    }

    // Сообщения по-русски: в проекте нет перевода Laravel, иначе форма показала бы английский текст
    public function messages(): array
    {
        return [
            'name.required' => 'Укажи имя.',
            'name.max' => 'Имя — до 255 символов.',
            'email.required' => 'Укажи email.',
            'email.email' => 'Неверный формат email.',
            'email.max' => 'Email — до 255 символов.',
            'email.unique' => 'Пользователь с таким email уже есть.',
            'role_id.required' => 'Выбери роль.',
            'role_id.exists' => 'Такой роли нет.',
            'password.required' => 'Укажи пароль.',
            'password.max' => 'Пароль — до 72 символов.',
            'password.min' => 'Пароль — от 8 символов.',
            'password.letters' => 'В пароле нужна хотя бы одна буква.',
            'password.numbers' => 'В пароле нужна хотя бы одна цифра.',
        ];
    }
}
