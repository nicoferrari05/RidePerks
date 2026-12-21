import "server-only";
import { normalizePin, PIN_ENTRY } from "./pin-format";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { hashPin } from "@/lib/pinAuth";
import { rateLimit, resolveQrToken } from "./data";
import { readAmount } from "./money-input";
import { AppError } from "./app-api";
import { schedulePush } from "./push";
import { trackLater } from "@/lib/analytics";
import { schedulePinAlert } from "./pin-alert";
import type { Profile } from "./types";

// The counter: a business checks a driver's code (preview), confirms it
// (redeem), or on-site staff with the business PIN register it in one step.
// Shared by the web (/api/platform/*, /api/pin/redeem, /pin) and the phone
// app (/api/app/business/*, /api/app/pin/*).

export type CounterResult = {
  driver_name: string;
  benefit_title: string;
  discount_label: string;
  terms?: string;
  expires_at?: string;
  /** The code that was used, so the counter can note the purchase amount. */
  token?: string;
};

/** Funnel (#28): a confirmed use, and whether it was the driver's first. */
function trackUse(value: string) {
  trackLater(async () => {
    const db = getSupabaseAdmin();
    const code = await db
      .from("rp_qr_tokens")
      .select("driver_id")
      .eq("token", value)
      .maybeSingle();
    if (!code.data) return null;
    const uses = await db
      .from("rp_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("driver_id", code.data.driver_id);
    return ["benefit_used", code.data.driver_id as string, { first: (uses.count ?? 1) <= 1 }];
  });
}

function businessOnly(profile: Profile | null): asserts profile is Profile {
  if (!profile || profile.role !== "business" || profile.status === "suspended")
    throw new AppError("Inicia sesión como comercio.", 401);
}

async function limit(key: string, count: number) {
  try {
    await rateLimit(key, count, 600);
  } catch {
    throw new AppError(
      "Demasiados intentos. Espera unos minutos y vuelve a intentar.",
      429,
    );
  }
}

async function runCode(
  rpc: string,
  args: Record<string, unknown>,
): Promise<CounterResult> {
  try {
    const { data, error } = await getSupabaseAdmin().rpc(rpc, args);
    if (error)
      throw new AppError(
        error.code === "P0001" ? error.message : "No pudimos registrar el uso.",
        400,
      );
    return data as CounterResult;
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError(e instanceof Error ? e.message : "Intenta nuevamente.", 429);
  }
}

async function token(raw: unknown) {
  const value = await resolveQrToken(raw);
  if (!value) throw new AppError("Código inválido.", 400);
  return value;
}

/** Who the code belongs to and what it gives, without using it. */
export async function previewCode(profile: Profile | null, raw: unknown) {
  businessOnly(profile);
  await limit("preview:" + profile.id, 240);
  return runCode("rp_preview_token", {
    p_actor: profile.id,
    p_token: await token(raw),
  });
}

/** Registers the use; the code can't be used again. */
export async function redeemCode(profile: Profile | null, raw: unknown) {
  businessOnly(profile);
  await limit("redeem:" + profile.id, 120);
  const value = await token(raw);
  const result = await runCode("rp_redeem_token", {
    p_owner: profile.id,
    p_token: value,
  });
  schedulePush();
  trackUse(value);
  return { ...result, token: value };
}

/** A device signed in with the business PIN registers the use at once. */
export async function redeemWithPin(
  business: { id: string; version: number } | null,
  raw: unknown,
) {
  if (!business)
    throw new AppError("El PIN ya no es válido. Ingrésalo de nuevo.", 401);
  await limit("pin-redeem:" + business.id, 120);
  const value = await token(raw);
  const { data, error } = await getSupabaseAdmin().rpc("rp_redeem_token_pin", {
    p_business: business.id,
    p_version: business.version,
    p_token: value,
  });
  if (error)
    throw new AppError(
      error.code === "P0001" ? error.message : "No pudimos registrar el uso.",
      400,
    );
  schedulePush();
  trackUse(value);
  return { ...(data as CounterResult), token: value };
}

function amount(raw: unknown) {
  const value = readAmount(raw);
  if (value === null || value <= 0 || value > 100000)
    throw new AppError("Escribe un monto mayor que cero.");
  return Math.round(value * 100) / 100;
}

async function savePurchase(args: Record<string, unknown> & { p_amount: number }) {
  const { error } = await getSupabaseAdmin().rpc("rp_set_purchase_amount", args);
  if (error)
    throw new AppError(
      error.code === "P0001" ? error.message : "No pudimos guardar el monto.",
      400,
    );
  // The amount as it was read, so the screen shows what was saved.
  return { message: "Monto guardado.", amount: args.p_amount };
}

/** Optional, right after a use: what the driver spent (Actividad → Ventas). */
export async function setPurchaseAmount(
  profile: Profile | null,
  rawToken: unknown,
  rawAmount: unknown,
) {
  businessOnly(profile);
  await limit("purchase:" + profile.id, 120);
  const value = uuid(rawToken);
  return savePurchase({
    p_actor: profile.id,
    p_business: null,
    p_version: null,
    p_token: value,
    p_amount: amount(rawAmount),
  });
}

/** The same from a device signed in with the business PIN. */
export async function setPurchaseAmountWithPin(
  business: { id: string; version: number } | null,
  rawToken: unknown,
  rawAmount: unknown,
) {
  if (!business)
    throw new AppError("El PIN ya no es válido. Ingrésalo de nuevo.", 401);
  await limit("pin-purchase:" + business.id, 120);
  return savePurchase({
    p_actor: null,
    p_business: business.id,
    p_version: business.version,
    p_token: uuid(rawToken),
    p_amount: amount(rawAmount),
  });
}

function uuid(raw: unknown) {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))
    throw new AppError("Código inválido.", 400);
  return value;
}

/** Checks a business PIN; the caller issues the device session. */
export async function checkPin(raw: unknown) {
  const pin = normalizePin(raw);
  if (!PIN_ENTRY.test(pin))
    throw new AppError("Escribe el PIN de tu comercio (de 6 a 10 letras o números).");
  try {
    const ip =
      (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "unknown";
    await rateLimit("pin-ip:" + createHash("sha256").update(ip).digest("hex"), 10);
    // Fixed bucket so attempts spread across many addresses still stop.
    await rateLimit("pin:global", 200);
  } catch {
    throw new AppError(
      "Demasiados intentos. Espera unos minutos y vuelve a intentar.",
      429,
    );
  }
  let business: { id: string; pin_version: number } | null;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("rp_businesses")
      .select("id,pin_version")
      .eq("pin_hash", hashPin(pin))
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw error;
    business = data;
  } catch {
    throw new AppError("No pudimos comprobar el PIN. Intenta nuevamente.", 503);
  }
  if (!business) {
    schedulePinAlert();
    throw new AppError(
      "PIN incorrecto. Confírmalo con el responsable de tu comercio.",
      401,
    );
  }
  return business;
}
