"use server";
import { z } from "zod";
import {
  requireDriver,
  requireBusiness,
  rateLimit,
  requireAdmin,
} from "./data";
import { recordAdmin } from "./admin-audit";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { firstError } from "./validation";
import type { ActionState } from "./types";
import { revalidatePath } from "next/cache";
export async function requestSupport(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return submitSupport(form, (await requireDriver()).id);
}
export async function requestBusinessSupport(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return submitSupport(form, (await requireBusiness()).profile.id);
}
async function submitSupport(
  form: FormData,
  profileId: string,
): Promise<ActionState> {
  const parsed = z
    .object({
      topic: z.enum(["benefit", "account", "privacy", "delete"]),
      message: z
        .string()
        .trim()
        .min(10, "Cuéntanos un poco más para poder ayudarte.")
        .max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  try {
    await rateLimit("support:" + profileId, 5, 3600);
    const { error } = await getSupabaseAdmin()
      .from("rp_support_requests")
      .insert({ driver_id: profileId, ...parsed.data });
    if (error)
      return { error: "No pudimos enviar tu solicitud. Intenta nuevamente." };
    return {
      success:
        "Recibimos tu solicitud. El equipo podrá contactarte por el WhatsApp de tu perfil.",
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos enviar tu solicitud.",
    };
  }
}
// "¿Falta un comercio?" (#12): drivers name a business they want, and the
// team sees it in admin → Ayuda as "Comercio pedido" (topic 'suggest',
// 202612060001_terms_and_business_requests.sql).
export async function suggestBusiness(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const driver = await requireDriver();
  const parsed = z
    .object({
      name: z
        .string()
        .trim()
        .min(2, "Escribe el nombre del comercio.")
        .max(120, "El nombre es demasiado largo."),
      area: z.string().trim().max(120, "La zona es demasiado larga.").optional(),
      note: z.string().trim().max(500, "El comentario es demasiado largo.").optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { name, area, note } = parsed.data;
  const message = [
    "Comercio: " + name,
    area ? "Zona: " + area : null,
    note ? "Comentario: " + note : null,
  ]
    .filter(Boolean)
    .join("\n");
  try {
    await rateLimit("suggest:" + driver.id, 10, 86400);
    const { error } = await getSupabaseAdmin()
      .from("rp_support_requests")
      .insert({ driver_id: driver.id, topic: "suggest", message });
    if (error)
      return { error: "No pudimos enviar tu pedido. Intenta nuevamente." };
    return {
      success: "¡Gracias! Lo anotamos para hablar con ese comercio.",
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos enviar tu pedido.",
    };
  }
}
export async function resolveSupport(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) return { error: "Solicitud inválida." };
  // The same button puts it back when it was marked by mistake.
  const reopen = form.get("reopen") === "true";
  const { error } = await getSupabaseAdmin()
    .from("rp_support_requests")
    .update(
      reopen
        ? { status: "open", resolved_at: null }
        : { status: "resolved", resolved_at: new Date().toISOString() },
    )
    .eq("id", id.data);
  if (error) return { error: "No pudimos actualizar la solicitud." };
  await recordAdmin(reopen ? "admin.support.reopen" : "admin.support.resolve", id.data);
  revalidatePath("/admin", "layout");
  return { success: reopen ? "Mensaje abierto otra vez." : "Mensaje atendido." };
}
