<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

// Проверка полей формы инструмента (и при добавлении, и при изменении).
// Если поле не прошло проверку — Laravel сам вернёт 422 со списком ошибок, до базы дело не дойдёт.
class ToolRequest extends FormRequest
{
    // Кто может отправлять форму: любой вошедший (вход проверяет auth:sanctum в routes/api.php)
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],              // Название — обязательно
            'url' => ['required', 'url:http,https', 'max:255'],       // Ссылка — только http/https (не javascript:)
            'documentation_url' => ['nullable', 'url:http,https', 'max:255'], // Документация (ссылка)
            'documentation' => ['nullable', 'string', 'max:20000'],                // Документация (markdown)
            'description' => ['required', 'string', 'max:5000'],                  // Описание — обязательно
            'usage' => ['nullable', 'string', 'max:10000'],                        // Как используется
            'examples' => ['nullable', 'string', 'max:10000'],                     // Реальные примеры
            // Роли и категории — обязательно хотя бы по одной, иначе инструмент не найдётся фильтрами
            'role_ids' => ['required', 'array', 'min:1', 'max:20'],             // Роли — список номеров (чекбоксы)
            'role_ids.*' => ['integer', 'exists:roles,id'],           // каждый номер — существующая роль
            'category_ids' => ['required', 'array', 'min:1', 'max:20'],         // Категории — список номеров
            'category_ids.*' => ['integer', 'exists:categories,id'],
            'tags' => ['nullable', 'array', 'max:20'],                          // Теги — список слов
            'tags.*' => ['string', 'max:50'],
        ];
    }

    // Сообщения по-русски для обязательных ролей и категорий (перевода Laravel в проекте нет)
    public function messages(): array
    {
        return [
            'role_ids.required' => 'Отметь хотя бы одну роль.',
            'role_ids.min' => 'Отметь хотя бы одну роль.',
            'category_ids.required' => 'Отметь хотя бы одну категорию или впиши новую.',
            'category_ids.min' => 'Отметь хотя бы одну категорию или впиши новую.',
        ];
    }
}
