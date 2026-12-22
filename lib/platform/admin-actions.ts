"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { requireAdmin, MEDIA_BUCKET } from "./data";
import { auditActor } from "./admin-identity";
import { recordAdmin } from "./admin-audit";
import { redirect } from "next/navigation";
import { firstError, uuidSchema } from "./validation";
import type { ActionState, Business } from "./types";
import { addBusinessMedia, removeBusinessMediaFile } from "./business-media";
import { notifyVerification } from "@/lib/email";
import { adminBusinessSchema, adminBenefitSchema } from "./catalog-validation";
import { ownerLinkProblem } from "./owner-link";
import { hashPin, pinProblem } from "@/lib/pinAuth";
import { normalizePin } from "./pin-format";
import { closeAccount, purgeVerificationPhotos } from "./account-closure";
import { schedulePush } from "./push";
import { track } from "@/lib/analytics";
import { refreshCatalog } from "./catalog-cache";
import { savingsColumns } from "./savings";

function refresh() {
  refreshCatalog();
  revalidatePath("/admin", "layout");
  revalidatePath("/driver", "layout");
  revalidatePath("/business");
}
// Admin → Comercios / Beneficios (rebuilt December 10, 2026). Only a name
// is needed to save a business; a new one starts paused and is switched on
// from its page once it has an address. Saving a new record sends the admin
// to its page; editing stays on the same page and says "Guardado".
export async function saveBusiness(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = adminBusinessSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, owner_user_id, latitude, longitude, branches, ...values } =
    parsed.data;
  if ((latitude === "") !== (longitude === ""))
    return { error: "Marca la ubicación en el mapa o quítala por completo." };
  const db = getSupabaseAdmin();
  // A name and a phone can be anyone's: the admin confirms the account first.
  if (owner_user_id) {
    const now = id
      ? await db.from("rp_businesses").select("owner_user_id").eq("id", id).maybeSingle()
      : null;
    if (now?.error)
      return { error: "No pudimos guardar el comercio. Intenta nuevamente." };
    const problem = ownerLinkProblem(
      (now?.data?.owner_user_id as string | null | undefined) ?? null,
      owner_user_id,
      form.get("owner_confirmed"),
    );
    if (problem) return { error: problem };
  }
  const { data: savedId, error } = await db.rpc("rp_save_business", {
    p_id: id || null,
    p_values: {
      ...values,
      phone: values.phone || null,
      owner_user_id: owner_user_id || null,
    },
  });
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : "No pudimos guardar el comercio. Intenta nuevamente.",
    };
  const saved = (savedId as string | null) || id;
  const located = await db
    .from("rp_businesses")
    .update({
      latitude: latitude === "" ? null : latitude,
      longitude: longitude === "" ? null : longitude,
      branches,
      // A new business waits paused until it is ready.
      ...(id ? {} : { is_active: false }),
    })
    .eq("id", saved);
  if (located.error)
    return {
      error:
        "Guardamos el comercio, pero no su ubicación ni sus sucursales. Intenta nuevamente.",
    };
  await recordAdmin(id ? "admin.business.edit" : "admin.business.create", saved, {
    name: values.name,
    owner: owner_user_id || null,
  });
  refresh();
  if (!id) redirect("/admin/businesses/" + saved + "?nuevo=1");
  return { success: "Cambios guardados." };
}

/** Why a business can't be switched on yet, or null when it can. */
function activationProblem(b: { address: string | null; archived_at: string | null }) {
  if (b.archived_at) return "Este comercio está archivado. Restáuralo primero.";
  if (!b.address?.trim())
    return "Agrega la dirección del comercio antes de activarlo.";
  return null;
}

export async function setBusinessActive(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Comercio inválido." };
  const on = form.get("active") === "true";
  const db = getSupabaseAdmin();
  const current = await db
    .from("rp_businesses")
    .select("address,archived_at")
    .eq("id", id.data)
    .maybeSingle();
  if (current.error || !current.data)
    return { error: "Este comercio ya no existe." };
  if (on) {
    const problem = activationProblem(current.data);
    if (problem) return { error: problem };
  }
  const { error } = await db
    .from("rp_businesses")
    .update({ is_active: on })
    .eq("id", id.data);
  if (error) return { error: "No pudimos cambiar el estado." };
  await recordAdmin(on ? "admin.business.activate" : "admin.business.pause", id.data);
  refresh();
  return {
    success: on
      ? "Comercio activo: los conductores ya lo ven (si el catálogo está publicado)."
      : "Comercio en pausa: nadie lo ve ni puede usarlo.",
  };
}

export async function saveBenefit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = adminBenefitSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { id, ...v } = parsed.data;
  const data = {
    ...v,
    ...savingsColumns(v),
    monthly_limit: v.monthly_limit === "" ? null : v.monthly_limit,
    valid_from: v.valid_from || null,
    valid_until: v.valid_until || null,
  };
  const db = getSupabaseAdmin();
  const shop = await db
    .from("rp_businesses")
    .select("id,archived_at")
    .eq("id", v.business_id)
    .maybeSingle();
  if (shop.error || !shop.data || shop.data.archived_at)
    return { error: "Elige un comercio que no esté archivado." };
  const { data: saved, error } = id
    ? await db
        .from("rp_benefits")
        .update(data)
        .eq("id", id)
        .is("archived_at", null)
        .select("id")
        .maybeSingle()
    : await db.from("rp_benefits").insert(data).select("id").single();
  if (error || !saved)
    return { error: "No pudimos guardar el beneficio. Revisa sus datos." };
  await recordAdmin(id ? "admin.benefit.edit" : "admin.benefit.create", saved.id, {
    business: v.business_id,
    title: v.title,
    discount: v.discount_label,
  });
  refresh();
  if (!id) redirect("/admin/businesses/" + v.business_id + "?beneficio=1#beneficios");
  return { success: "Cambios guardados." };
}

// "Eliminar": deleted for real when nothing was ever used, otherwise
// archived with its history (202612100001_remove_businesses_benefits.sql).
export async function removeBusiness(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Comercio inválido." };
  const db = getSupabaseAdmin();
  const shop = await db
    .from("rp_businesses")
    .select("logo_path,photo_paths")
    .eq("id", id.data)
    .maybeSingle();
  const { data, error } = await db.rpc("rp_admin_remove_business", {
    p_id: id.data,
    p_actor: await auditActor(),
  });
  if (error)
    return {
      error:
        error.code === "P0001" ? error.message : "No pudimos eliminar el comercio.",
    };
  // A business deleted for real takes its logo and photos with it.
  if (data === "deleted" && shop.data) {
    const files = [shop.data.logo_path, ...(shop.data.photo_paths || [])].filter(
      Boolean,
    ) as string[];
    if (files.length) await db.storage.from(MEDIA_BUCKET).remove(files);
  }
  refresh();
  redirect(
    "/admin/businesses?aviso=" +
      (data === "deleted" ? "comercio-eliminado" : "comercio-archivado"),
  );
}

export async function restoreBusiness(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Comercio inválido." };
  const { error } = await getSupabaseAdmin().rpc("rp_admin_restore_business", {
    p_id: id.data,
    p_actor: await auditActor(),
  });
  if (error)
    return {
      error:
        error.code === "P0001" ? error.message : "No pudimos restaurar el comercio.",
    };
  refresh();
  redirect("/admin/businesses/" + id.data + "?restaurado=1");
}

export async function removeBenefit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Beneficio inválido." };
  const db = getSupabaseAdmin();
  const current = await db
    .from("rp_benefits")
    .select("business_id")
    .eq("id", id.data)
    .maybeSingle();
  const { data, error } = await db.rpc("rp_admin_remove_benefit", {
    p_id: id.data,
    p_actor: await auditActor(),
  });
  if (error)
    return {
      error:
        error.code === "P0001" ? error.message : "No pudimos eliminar el beneficio.",
    };
  refresh();
  const notice = data === "deleted" ? "beneficio-eliminado" : "beneficio-archivado";
  const shop = current.data?.business_id;
  redirect(
    form.get("back") === "business" && shop
      ? "/admin/businesses/" + shop + "?aviso=" + notice + "#beneficios"
      : "/admin/benefits?aviso=" + notice,
  );
}

export async function restoreBenefit(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Beneficio inválido." };
  const { error } = await getSupabaseAdmin().rpc("rp_admin_restore_benefit", {
    p_id: id.data,
    p_actor: await auditActor(),
  });
  if (error)
    return {
      error:
        error.code === "P0001" ? error.message : "No pudimos restaurar el beneficio.",
    };
  refresh();
  redirect("/admin/benefits/" + id.data + "?restaurado=1");
}
// Pausing a benefit here also locks it: the merchant can't reactivate it.
export async function setBenefitActive(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Beneficio inválido." };
  const on = form.get("active") === "true";
  const { data, error } = await getSupabaseAdmin()
    .from("rp_benefits")
    .update({ is_active: on, admin_paused: !on })
    .eq("id", id.data)
    .is("archived_at", null)
    .select("business_id")
    .maybeSingle();
  if (error || !data) return { error: "No pudimos cambiar el estado." };
  await recordAdmin(on ? "admin.benefit.activate" : "admin.benefit.pause", id.data, {
    business: data.business_id,
  });
  refresh();
  return { success: on ? "Beneficio publicado." : "Beneficio en pausa." };
}
export async function reviewVerification(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.uuid(),
      approved: z.enum(["true", "false"]),
      notes: z.string().trim().max(1000),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Revisa la solicitud." };
  if (parsed.data.approved === "false" && !parsed.data.notes)
    return { error: "Explica al conductor qué necesita corregir." };
  const approved = parsed.data.approved === "true";
  const request = await getSupabaseAdmin()
    .from("rp_verifications")
    .select("driver_id")
    .eq("id", parsed.data.id)
    .maybeSingle();
  const { error } = await getSupabaseAdmin().rpc("rp_review_verification", {
    p_id: parsed.data.id,
    p_approved: approved,
    p_notes: parsed.data.notes,
  });
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : "No pudimos revisar la solicitud.",
    };
  await recordAdmin("admin.verification.review", request.data?.driver_id ?? null, {
    verification: parsed.data.id,
    approved,
  });
  schedulePush();
  if (request.data && approved) track("driver_verified", request.data.driver_id);
  if (request.data) {
    await purgeVerificationPhotos(request.data.driver_id);
    await notifyVerification(
      request.data.driver_id,
      approved,
      parsed.data.notes,
    );
  }
  refresh();
  return { success: approved ? "Conductor verificado." : "Le pedimos otra captura." };
}
// Closes an account for a privacy/deletion request (see account-closure.ts).
export async function closeProfile(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  const reason = String(form.get("reason") || "").trim();
  if (!id.success) return { error: "Cuenta inválida." };
  if (reason.length < 3 || reason.length > 1000)
    return { error: "Escribe el motivo del cierre." };
  const result = await closeAccount(id.data, reason);
  if ("error" in result) return { error: result.error };
  await recordAdmin("admin.profile.close", id.data, { complete: result.complete });
  refresh();
  return {
    success: result.complete
      ? "Cuenta eliminada: ya no puede entrar y se borraron sus datos personales."
      : "La cuenta quedó cerrada y bloqueada, pero no se pudo borrar todo (datos del registro, capturas, mensajes o lista de espera). Revísalo a mano en Supabase.",
  };
}
export async function setDriverStatus(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  const status = form.get("status");
  if (!id.success || !["pending", "suspended"].includes(String(status)))
    return { error: "Estado inválido." };
  const { error } = await getSupabaseAdmin()
    .from("rp_profiles")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("role", "driver");
  if (error) return { error: "No pudimos actualizar la cuenta." };
  await recordAdmin("admin.driver.status", id.data, { status });
  refresh();
  return { success: "Cuenta actualizada." };
}
// The PIN is typed by the admin (RidePerks hands it to the business); it is
// never generated here and only its keyed hash is stored. Saving or removing
// it signs out every device that used the previous PIN.
export async function setBusinessPin(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Comercio inválido." };
  const remove = form.get("remove") === "true";
  const pin = normalizePin(form.get("pin"));
  if (!remove) {
    const problem = pinProblem(pin);
    if (problem) return { error: problem };
  }
  const { error } = await getSupabaseAdmin().rpc("rp_set_business_pin", {
    p_business: id.data,
    p_hash: remove ? null : hashPin(pin),
  });
  if (error)
    return {
      error:
        error.code === "P0001" ? error.message : "No pudimos guardar el PIN.",
    };
  await recordAdmin(remove ? "admin.business.pin_remove" : "admin.business.pin_set", id.data);
  revalidatePath("/admin", "layout");
  return {
    success: remove
      ? "PIN eliminado. Los dispositivos que lo usaban ya no pueden registrar canjes."
      : "PIN guardado: " +
        pin +
        ". Por seguridad no lo volveremos a mostrar; compártelo solo con el comercio.",
  };
}
// Logo and photos for a business (the user, December 17, 2026: RidePerks
// prepares them so the merchant doesn't have to). Same rules as the owner's
// own upload (business-media.ts); they publish at once, like the owner's.
async function mediaBusiness(form: FormData) {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("business_id"));
  if (!id.success) return null;
  const { data, error } = await getSupabaseAdmin()
    .from("rp_businesses")
    .select("id,logo_path,photo_paths,archived_at")
    .eq("id", id.data)
    .maybeSingle();
  if (error || !data || data.archived_at) return null;
  return data as Pick<Business, "id" | "logo_path" | "photo_paths">;
}

export async function adminUploadBusinessMedia(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const business = await mediaBusiness(form);
  if (!business) return { error: "Comercio inválido." };
  const kind = form.get("kind") === "logo" ? "logo" : "photo";
  const result = await addBusinessMedia(business, kind, form.get("file"));
  if (result.success) {
    await recordAdmin("admin.business.media_add", business.id, { kind });
    refresh();
  }
  return result;
}

export async function adminRemoveBusinessMedia(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const business = await mediaBusiness(form);
  if (!business) return { error: "Comercio inválido." };
  const result = await removeBusinessMediaFile(
    business,
    String(form.get("path") || ""),
  );
  if (result.success) {
    await recordAdmin("admin.business.media_remove", business.id);
    refresh();
  }
  return result;
}
// Test businesses ("[PRUEBA]") and the testers who still see them
// (202612040002_test_businesses.sql). Nothing else about them changes.
export async function setTestFlag(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({
      id: z.uuid(),
      kind: z.enum(["business", "tester"]),
      on: z.enum(["true", "false"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Solicitud inválida." };
  const { id, kind, on } = parsed.data;
  const value = on === "true";
  const db = getSupabaseAdmin();
  const { error } =
    kind === "business"
      ? await db.from("rp_businesses").update({ is_test: value }).eq("id", id)
      : await db
          .from("rp_profiles")
          .update({ is_tester: value, updated_at: new Date().toISOString() })
          .eq("id", id)
          .eq("role", "driver");
  if (error) return { error: "No pudimos guardar el cambio." };
  await recordAdmin("admin.test_flag", id, { kind, on: value });
  refresh();
  return {
    success:
      kind === "business"
        ? value
          ? "Comercio de prueba: solo lo ven los probadores."
          : "El comercio ya se muestra a todos los conductores."
        : value
          ? "Esta cuenta ahora ve los comercios de prueba."
          : "Esta cuenta ya no ve los comercios de prueba.",
  };
}
export async function setCatalogLive(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const live = form.get("live") === "true";
  const { error } = await getSupabaseAdmin()
    .from("rp_settings")
    .upsert({ key: "catalog_live", value: live });
  if (error) return { error: "No pudimos cambiar el catálogo." };
  await recordAdmin("admin.catalog", null, { live });
  refreshCatalog();
  revalidatePath("/driver", "layout");
  revalidatePath("/admin", "layout");
  return {
    success: live
      ? "Catálogo visible para los conductores."
      : "Catálogo oculto: los conductores ven «Próximamente».",
  };
}
