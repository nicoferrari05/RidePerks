"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { auditActor } from "./admin-identity";
import { requireAdmin } from "./data";
import { uuidSchema } from "./validation";
import type { ActionState } from "./types";

// Deleting what piles up in the admin (December 21, 2026): verification
// requests, help requests, announcements, challenges and payment orders that
// never became a payment. Each one is asked about first in the page and
// recorded in rp_admin_audit. Nothing here touches uses, payments or points.

async function record(action: string, subject: string | null, detail: Record<string, unknown>) {
  await getSupabaseAdmin()
    .from("rp_admin_audit")
    .insert({ action, subject_id: subject, detail, actor_id: await auditActor() });
}

/**
 * Takes a verification request off the list with its screenshot, whatever
 * state the picture is in: missing, broken, or from a closed account. The
 * driver isn't told and can send another one.
 */
export async function removeVerification(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Solicitud inválida." };
  const db = getSupabaseAdmin();
  const request = await db
    .from("rp_verifications")
    .select("driver_id,photo_path,status")
    .eq("id", id.data)
    .maybeSingle();
  if (request.error) return { error: "No pudimos eliminar la solicitud. Intenta nuevamente." };
  // Already gone (another tab, the account closed): the list just catches up.
  if (request.data && request.data.status !== "pending")
    return { error: "Esta solicitud ya fue revisada." };
  if (request.data) {
    // A file that no longer exists isn't an error here, only a failure to ask.
    if (request.data.photo_path !== "deleted") {
      const file = await db.storage.from("rp-verifications").remove([request.data.photo_path]);
      if (file.error) return { error: "No pudimos borrar la imagen. Intenta nuevamente." };
    }
    const { error } = await db
      .from("rp_verifications")
      .delete()
      .eq("id", id.data)
      .eq("status", "pending");
    if (error) return { error: "No pudimos eliminar la solicitud. Intenta nuevamente." };
    await record("verification.remove", request.data.driver_id, { verification: id.data });
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/driver", "layout");
  return { success: "Solicitud eliminada." };
}

export async function removeSupport(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Solicitud inválida." };
  const { data, error } = await getSupabaseAdmin()
    .from("rp_support_requests")
    .delete()
    .eq("id", id.data)
    .select("driver_id,topic")
    .maybeSingle();
  if (error) return { error: "No pudimos eliminar el mensaje. Intenta nuevamente." };
  if (data) await record("support.remove", data.driver_id, { request: id.data, topic: data.topic });
  revalidatePath("/admin", "layout");
  return { success: "Mensaje eliminado." };
}

/** Also leaves everyone's notifications (they hang off the announcement). */
export async function removeAnnouncement(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Anuncio inválido." };
  const { data, error } = await getSupabaseAdmin()
    .from("rp_announcements")
    .delete()
    .eq("id", id.data)
    .select("title,audience,recipients")
    .maybeSingle();
  if (error) return { error: "No pudimos eliminar el anuncio. Intenta nuevamente." };
  if (data) await record("announcement.remove", id.data, data);
  revalidatePath("/admin", "layout");
  revalidatePath("/driver", "layout");
  revalidatePath("/business", "layout");
  return { success: "Anuncio eliminado." };
}

/** Points already given for the challenge stay with the drivers. */
export async function removeChallenge(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Reto inválido." };
  const { data, error } = await getSupabaseAdmin()
    .from("rp_challenges")
    .delete()
    .eq("id", id.data)
    .select("title,points,starts_on,ends_on")
    .maybeSingle();
  if (error) return { error: "No pudimos eliminar el reto. Intenta nuevamente." };
  if (data) await record("challenge.remove", id.data, data);
  revalidatePath("/admin", "layout");
  revalidatePath("/driver", "layout");
  return { success: "Reto eliminado." };
}

/**
 * An order nobody paid. Yappy can confirm late, and that needs the order, so
 * it waits a week; a paid one is accounting and never goes.
 */
export async function removeOrder(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = z
    .string()
    .regex(/^[a-zA-Z0-9]{1,15}$/)
    .safeParse(form.get("id"));
  if (!id.success) return { error: "Orden inválida." };
  const { data, error } = await getSupabaseAdmin()
    .from("rp_payment_orders")
    .delete()
    .eq("id", id.data)
    .in("status", ["expired", "rejected", "cancelled"])
    .lt("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
    .select("driver_id,status,amount_cents,plan,created_at")
    .maybeSingle();
  if (error) return { error: "No pudimos eliminar la orden. Intenta nuevamente." };
  if (!data)
    return { error: "Solo se eliminan órdenes sin pagar con más de 7 días." };
  const { driver_id, ...order } = data;
  await record("payment.remove", driver_id, { order: id.data, ...order });
  revalidatePath("/admin", "layout");
  return { success: "Orden eliminada." };
}
