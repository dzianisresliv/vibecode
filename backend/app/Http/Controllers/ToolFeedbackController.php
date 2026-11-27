<?php

namespace App\Http\Controllers;

use App\Models\Tool;
use App\Models\ToolComment;
use App\Models\ToolRating;
use App\Services\Audit;
use Illuminate\Http\Request;

// Комментарии и оценки инструмента. Только для одобренных инструментов
class ToolFeedbackController extends Controller
{
    // GET /api/tools/{id}/comments — комментарии, новые сверху
    public function comments(Tool $tool)
    {
        $this->ensureApproved($tool);

        return $tool->comments()->with('user:id,name')->latest()->get()
            ->map(fn (ToolComment $c) => $this->commentData($c));
    }

    // POST /api/tools/{id}/comments — добавить комментарий
    public function storeComment(Request $request, Tool $tool)
    {
        $this->ensureApproved($tool);
        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $comment = $tool->comments()->make(['body' => trim($data['body'])]);
        $comment->user()->associate($request->user());
        $comment->save();

        Audit::log('comment.created', "Прокомментировал «{$tool->name}»", $tool);

        return response()->json($this->commentData($comment->load('user:id,name')), 201);
    }

    // DELETE /api/tools/{id}/comments/{commentId} — удалить: автор комментария или Owner
    public function destroyComment(Request $request, Tool $tool, ToolComment $comment)
    {
        abort_unless($comment->canBeDeletedBy($request->user()), 403, 'Недостаточно прав.');

        $comment->delete();
        Audit::log('comment.deleted', "Удалил комментарий к «{$tool->name}»", $tool);

        return response()->noContent();
    }

    // PUT /api/tools/{id}/rating — поставить или изменить оценку 1–5
    public function rate(Request $request, Tool $tool)
    {
        $this->ensureApproved($tool);
        // Свой инструмент оценивать нельзя — иначе автор поднял бы себе рейтинг
        abort_if((int) $tool->user_id === (int) $request->user()->id, 403, 'Свой инструмент оценить нельзя.');
        $data = $request->validate(['stars' => ['required', 'integer', 'between:1,5']]);

        // Оценки ещё нет — создать, есть — заменить, одним запросом к базе (upsert по паре инструмент + пользователь).
        // Два быстрых клика подряд не дадут ошибку «такая пара уже есть».
        // user_id берём из токена, не из запроса — оценить от чужого имени нельзя
        ToolRating::upsert(
            [['tool_id' => $tool->id, 'user_id' => $request->user()->id, 'stars' => $data['stars'],
                'created_at' => now(), 'updated_at' => now()]],
            ['tool_id', 'user_id'],
            ['stars', 'updated_at'],
        );
        Audit::log('tool.rated', "Оценил «{$tool->name}» на {$data['stars']}", $tool, ['stars' => $data['stars']]);

        return [
            'rating_avg' => round((float) $tool->ratings()->avg('stars'), 1),
            'rating_count' => $tool->ratings()->count(),
            'my_rating' => $data['stars'],
        ];
    }

    // Комментировать и оценивать можно только то, что видят все (одобренное)
    private function ensureApproved(Tool $tool): void
    {
        abort_unless($tool->status === Tool::APPROVED, 404);
    }

    private function commentData(ToolComment $comment): array
    {
        return [
            'id' => $comment->id,
            'body' => $comment->body,
            'author' => ['id' => $comment->user->id, 'name' => $comment->user->name],
            'created_at' => $comment->created_at?->toDateTimeString(),
        ];
    }
}
