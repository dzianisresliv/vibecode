<?php

namespace App\Http\Controllers;

use App\Http\Resources\ToolResource;
use App\Models\Tool;
use App\Models\ToolImage;
use App\Services\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

// Скриншоты инструмента: загрузить и удалить
class ToolImageController extends Controller
{
    // POST /api/tools/{id}/images — загрузить один или несколько скриншотов (поле images[])
    public function store(Request $request, Tool $tool)
    {
        // Скриншоты к чужому инструменту добавлять нельзя (кроме Owner)
        abort_unless($tool->canBeEditedBy($request->user()), 403, 'Недостаточно прав.');

        $request->validate([
            'images' => ['required', 'array', 'max:10'],                       // за раз — до 10 файлов
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],   // только картинки, до 5 МБ каждая
        ]);

        foreach ($request->file('images') as $file) {
            // Файл ложится в storage/app/public/tools/<id инструмента>/ под случайным именем
            $path = $file->store("tools/{$tool->id}", 'public');
            $tool->images()->create(['path' => $path]);
        }

        $tool->sendBackToReviewIfNeeded($request->user()); // новые скриншоты тоже проверяет Owner
        Audit::log('tool.images_added', "Добавил скриншоты к «{$tool->name}»", $tool, ['count' => count($request->file('images'))]);

        return (new ToolResource($tool->load(['user', 'roles', 'categories', 'tags', 'images'])))
            ->response()->setStatusCode(201);
    }

    // DELETE /api/tools/{id}/images/{imageId} — удалить один скриншот (и файл, и строку в базе)
    public function destroy(Request $request, Tool $tool, ToolImage $image)
    {
        // Скриншоты чужого инструмента удалять нельзя (кроме Owner)
        abort_unless($tool->canBeEditedBy($request->user()), 403, 'Недостаточно прав.');

        // scopeBindings в routes/api.php гарантирует, что скриншот принадлежит этому инструменту
        Storage::disk('public')->delete($image->path);
        $image->delete();

        return response()->noContent();
    }
}
