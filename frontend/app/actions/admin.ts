"use server";
// Серверное действие админки: одобрить или отклонить инструмент с причиной (только Owner — проверяет Laravel)

import { redirect } from "next/navigation";
import { api } from "@/lib/api";

export async function reviewTool(formData: FormData) {
  const id = Number(formData.get("id"));
  const decision = formData.get("decision") === "approve" ? "approve" : "reject";
  // Вернуться на ту же страницу с теми же фильтрами (их адрес форма передаёт в поле back)
  const back = String(formData.get("back") ?? "");
  const query = new URLSearchParams(back.startsWith("?") ? back.slice(1) : back);
  query.delete("reviewed");
  query.delete("result");

  // Причину отказа увидит автор — её требует Laravel
  const reason = String(formData.get("reason") ?? "").trim();
  const res = await api(`/admin/tools/${id}/${decision}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(decision === "reject" ? { reason } : {}),
  });

  // Для уведомления: что сделали и получилось ли (no_reason — отклонили без причины)
  query.set("reviewed", decision);
  query.set("result", res.ok ? "ok" : res.status === 422 ? "no_reason" : "error");
  redirect(`/dashboard/admin/tools?${query}`);
}
