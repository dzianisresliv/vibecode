"use server";
// Серверное действие админки: одобрить или отклонить инструмент (только Owner — проверяет Laravel)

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

  const res = await api(`/admin/tools/${id}/${decision}`, { method: "POST" });

  // Для уведомления: что сделали и получилось ли
  query.set("reviewed", decision);
  query.set("result", res.ok ? "ok" : "error");
  redirect(`/dashboard/admin/tools?${query}`);
}
