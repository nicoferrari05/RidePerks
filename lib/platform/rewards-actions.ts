"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit, requireDriver } from "./data";
import { personMarks } from "./returning";
import type { ActionState } from "./types";

// Recompensas: the driver's own actions (web forms; the app runs the same
// ones through /api/app/driver/rewards).

const dateFormat = new Intl.DateTimeFormat("es-PA", {
  dateStyle: "long",
  timeZone: "America/Panama",
});

function done() {
  revalidatePath("/driver", "layout");
}

async function limited(key: string): Promise<string | null> {
  try {
    await rateLimit(key, 20, 600);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Intenta más tarde.";
  }
}

export async function redeemPoints(_: ActionState, form: FormData): Promise<ActionState> {
  const profile = await requireDriver();
  const days = z.enum(["7", "30"]).safeParse(form.get("days"));
  if (!days.success) return { error: "Elige 7 o 30 días." };
  const busy = await limited("rewards:" + profile.id);
  if (busy) return { error: busy };
  const { data, error } = await getSupabaseAdmin().rpc("rp_redeem_points", {
    p_driver: profile.id,
    p_days: Number(days.data),
  });
  if (error)
    return {
      error: error.code === "P0001" ? error.message : "No pudimos hacer el canje. Intenta nuevamente.",
    };
  done();
  const until = dateFormat.format(new Date(data as string));
  return {
    success: "Listo: sumamos " + days.data + " días. Tu membresía ahora vence el " + until + ".",
    redeemed: { days: Number(days.data), until },
  };
}

export async function setRankingVisibility(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const profile = await requireDriver();
  const show = form.get("show") === "true";
  const { error } = await getSupabaseAdmin()
    .from("rp_profiles")
    .update({ show_in_ranking: show })
    .eq("id", profile.id);
  if (error) return { error: "No pudimos guardar tu preferencia. Intenta nuevamente." };
  done();
  return {
    success: show
      ? "Si ganas, mostraremos tu nombre y la inicial de tu apellido."
      : "Si ganas, no mostraremos tu nombre.",
  };
}

export async function addReferralCode(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const profile = await requireDriver();
  const code = z.string().trim().min(1, "Escribe el código.").max(20).safeParse(form.get("code"));
  if (!code.success) return { error: "Escribe el código de invitación." };
  const busy = await limited("referral:" + profile.id);
  if (busy) return { error: busy };
  const db = getSupabaseAdmin();
  const login = await db.auth.admin.getUserById(profile.id);
  if (login.error) return { error: "No pudimos guardar el código. Intenta nuevamente." };
  const { error } = await db.rpc("rp_set_referral", {
    p_driver: profile.id,
    p_code: code.data,
    p_marks: personMarks({ email: login.data.user?.email, phone: profile.phone }),
  });
  if (error)
    return {
      error: error.code === "P0001" ? error.message : "No pudimos guardar el código. Intenta nuevamente.",
    };
  done();
  return { success: "Guardamos quién te invitó. Gracias por sumarte." };
}
