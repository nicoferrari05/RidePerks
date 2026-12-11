"use server";
import { revalidatePath } from "next/cache";
import { refreshCatalog } from "./catalog-cache";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { currentProfile, requireAdmin } from "./data";
import type { ActionState } from "./types";
import { notifyPaymentReceived } from "@/lib/email";
import { schedulePush } from "./push";
import { expenseSchema } from "./business-stats";
import { firstError } from "./validation";
async function actor() {
  await requireAdmin();
  const profile = await currentProfile();
  if (!profile)
    throw new Error(
      "Inicia sesión con tu cuenta personal y vincúlala en Identidad administrativa.",
    );
  const { data, error } = await getSupabaseAdmin()
    .from("rp_admin_users")
    .select("user_id")
    .eq("user_id", profile.id)
    .eq("is_active", true)
    .maybeSingle();
  if (error || !data)
    throw new Error("Vincula tu identidad administrativa antes de continuar.");
  return profile.id;
}
export async function enrollAdmin(_: ActionState): Promise<ActionState> {
  void _;
  await requireAdmin();
  const profile = await currentProfile();
  if (!profile)
    return {
      error:
        "Inicia sesión con tu cuenta personal en otra pestaña y vuelve aquí.",
    };
  const db = getSupabaseAdmin();
  const existing = await db
    .from("rp_admin_users")
    .select("is_active")
    .eq("user_id", profile.id)
    .maybeSingle();
  if (existing.error) return { error: "No pudimos consultar la identidad." };
  if (existing.data?.is_active === false)
    return {
      error: "Esta identidad fue desactivada. Contacta al administrador.",
    };
  const { error } = await db
    .from("rp_admin_users")
    .upsert(
      { user_id: profile.id },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (error) return { error: "No pudimos vincular la identidad." };
  revalidatePath("/admin/access");
  return { success: "Identidad vinculada: " + profile.full_name };
}
export async function manageAccess(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = z
      .object({
        driver_id: z.uuid(),
        action: z.enum(["grant", "reset", "suspend", "cancel", "resume"]),
        kind: z.enum(["trial", "courtesy", "extension", "lifetime"]),
        reason: z.string().trim().min(3).max(1000),
        end: z.string(),
        days: z.coerce.number().int().min(0).max(3660),
        months: z.coerce.number().int().min(0).max(120),
      })
      .safeParse(Object.fromEntries(form));
    if (!parsed.success)
      return { error: "Revisa el conductor, motivo y período." };
    const v = parsed.data;
    const end = v.end ? new Date(v.end + "T23:59:59-05:00") : null;
    if (end && Number.isNaN(end.getTime())) return { error: "Fecha inválida." };
    const { error } = await getSupabaseAdmin().rpc("rp_manage_access", {
      p_admin: id,
      p_driver: v.driver_id,
      p_action: v.action,
      p_kind: v.kind,
      p_end: end?.toISOString() || null,
      p_days: v.days,
      p_months: v.months,
      p_reason: v.reason,
    });
    if (error)
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos actualizar el acceso.",
      };
    revalidatePath("/admin/access");
    revalidatePath("/driver", "layout");
    return {
      success:
        v.action === "reset"
          ? "Listo: ahora es una cuenta regular. Puede pagar su membresía desde la app o la web."
          : "Acceso actualizado y cambio registrado.",
    };
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "No pudimos actualizar el acceso.",
    };
  }
}
export async function reviewBenefit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = z
      .object({
        id: z.uuid(),
        decision: z.enum(["approve", "return"]),
        notes: z.string().trim().max(1000),
      })
      .safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: "Solicitud inválida." };
    const { error } = await getSupabaseAdmin().rpc("rp_review_benefit", {
      p_admin: id,
      p_revision: parsed.data.id,
      p_approve: parsed.data.decision === "approve",
      p_notes: parsed.data.notes,
    });
    if (error)
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos revisar la propuesta.",
      };
    schedulePush();
    refreshCatalog();
    revalidatePath("/admin/reviews");
    revalidatePath("/business");
    revalidatePath("/driver", "layout");
    return { success: "Revisión guardada." };
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "No pudimos revisar la propuesta.",
    };
  }
}
// A merchant's request to pause, reactivate or remove a benefit
// (migration 202612120001). Approving applies it; declining needs a reason,
// which reaches the owner as a notification.
export async function reviewBenefitRequest(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = z
      .object({
        id: z.uuid(),
        decision: z.enum(["approve", "reject"]),
        notes: z.string().trim().max(1000),
      })
      .safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: "Solicitud inválida." };
    const { data, error } = await getSupabaseAdmin().rpc(
      "rp_review_benefit_request",
      {
        p_admin: id,
        p_request: parsed.data.id,
        p_approve: parsed.data.decision === "approve",
        p_notes: parsed.data.notes,
      },
    );
    if (error)
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos revisar la solicitud.",
      };
    schedulePush();
    refreshCatalog();
    revalidatePath("/admin/reviews");
    revalidatePath("/admin/businesses", "layout");
    revalidatePath("/business");
    revalidatePath("/driver", "layout");
    return {
      success:
        data === "cancelled"
          ? "El beneficio ya no existe; la solicitud quedó cancelada."
          : "Revisión guardada.",
    };
  } catch (e) {
    return {
      error:
        e instanceof Error ? e.message : "No pudimos revisar la solicitud.",
    };
  }
}
export async function reviewBusinessChange(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = z
      .object({
        id: z.uuid(),
        decision: z.enum(["approve", "return"]),
        notes: z.string().trim().max(1000),
      })
      .safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: "Solicitud inválida." };
    const { error } = await getSupabaseAdmin().rpc(
      "rp_review_business_change",
      {
        p_admin: id,
        p_change: parsed.data.id,
        p_approve: parsed.data.decision === "approve",
        p_notes: parsed.data.notes,
      },
    );
    if (error)
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos revisar el cambio.",
      };
    schedulePush();
    refreshCatalog();
    revalidatePath("/admin/reviews");
    revalidatePath("/business");
    revalidatePath("/driver", "layout");
    return { success: "Revisión guardada." };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos revisar el cambio.",
    };
  }
}
export async function creditPayment(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = z
      .object({
        order: z.string().regex(/^[a-zA-Z0-9]{1,15}$/),
        reason: z.string().trim().min(3).max(1000),
      })
      .safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: "Escribe el motivo del cambio." };
    const { error } = await getSupabaseAdmin().rpc("rp_credit_payment", {
      p_admin: id,
      p_order: parsed.data.order,
      p_reason: parsed.data.reason,
    });
    if (error)
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos acreditar el pago.",
      };
    schedulePush();
    await notifyPaymentReceived(parsed.data.order);
    revalidatePath("/admin/payments");
    revalidatePath("/driver", "layout");
    return { success: "Pago acreditado y registrado en la auditoría." };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos acreditar el pago.",
    };
  }
}
// Announcement to every driver and/or business, shown in their notifications.
export async function sendAnnouncement(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = z
      .object({
        title: z.string().trim().min(3).max(140),
        body: z.string().trim().min(3).max(1000),
        href: z.string().trim().max(200),
        audience: z.enum(["drivers", "businesses", "all"]),
      })
      .safeParse(Object.fromEntries(form));
    if (!parsed.success)
      return { error: "Escribe un título y un mensaje, y elige a quién enviarlo." };
    const { error, data } = await getSupabaseAdmin().rpc(
      "rp_send_announcement",
      {
        p_admin: id,
        p_title: parsed.data.title,
        p_body: parsed.data.body,
        p_href: parsed.data.href || null,
        p_audience: parsed.data.audience,
      },
    );
    if (error)
      return {
        error:
          error.code === "P0001" ? error.message : "No pudimos enviar el anuncio.",
      };
    schedulePush();
    revalidatePath("/admin/announcements");
    revalidatePath("/driver", "layout");
    revalidatePath("/business", "layout");
    return {
      success:
        "Anuncio enviado a " +
        data +
        (data === 1 ? " persona." : " personas."),
    };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos enviar el anuncio.",
    };
  }
}
// Expenses for the business stats in Métricas (issue #56).
export async function addExpense(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const parsed = expenseSchema.safeParse(Object.fromEntries(form));
    if (!parsed.success) return { error: firstError(parsed.error) };
    const { spent_on, amount, category, description } = parsed.data;
    const { error } = await getSupabaseAdmin().rpc("rp_add_expense", {
      p_admin: id,
      p_spent_on: spent_on,
      p_amount_cents: amount,
      p_category: category,
      p_description: description,
    });
    if (error)
      return {
        error:
          error.code === "P0001" ? error.message : "No pudimos guardar el gasto.",
      };
    revalidatePath("/admin/metrics");
    return { success: "Gasto registrado." };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos guardar el gasto.",
    };
  }
}
export async function deleteExpense(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const id = await actor();
    const expense = z.uuid().safeParse(form.get("id"));
    if (!expense.success) return { error: "Gasto inválido." };
    const { error } = await getSupabaseAdmin().rpc("rp_delete_expense", {
      p_admin: id,
      p_id: expense.data,
    });
    if (error)
      return {
        error:
          error.code === "P0001" ? error.message : "No pudimos borrar el gasto.",
      };
    revalidatePath("/admin/metrics");
    return { success: "Gasto borrado." };
  } catch (e) {
    return {
      error: e instanceof Error ? e.message : "No pudimos borrar el gasto.",
    };
  }
}
