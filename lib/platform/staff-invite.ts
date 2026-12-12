import "server-only";
import { createHash } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { rateLimit } from "./data";
import { readInvite } from "./invite-link";
import type { Profile } from "./types";

/**
 * Joins a business as staff with the owner's invitation (one use, 48 hours).
 * Shared by the web (acceptStaffInvite) and the phone app; the database
 * checks the invitation again and only ever gives the staff role.
 */
export async function joinAsStaff(
  profile: Profile,
  pasted: unknown,
): Promise<{ error: string } | { id: string; name: string }> {
  const token = readInvite(pasted);
  if (!token)
    return {
      error: "Ese enlace no es válido. Copia completo el que te envió el responsable.",
    };
  try {
    await rateLimit("invite-accept:" + profile.id, 10);
    const db = getSupabaseAdmin();
    const { error, data } = await db.rpc("rp_accept_business_invite", {
      p_user: profile.id,
      p_hash: createHash("sha256").update(token).digest("hex"),
    });
    if (error)
      return {
        error:
          error.code === "P0001"
            ? error.message
            : "No pudimos aceptar la invitación. Intenta nuevamente.",
      };
    const id = data as string;
    const shop = await db
      .from("rp_businesses")
      .select("name")
      .eq("id", id)
      .maybeSingle();
    return { id, name: shop.data?.name || "tu comercio" };
  } catch (e) {
    return {
      error:
        e instanceof Error
          ? e.message
          : "No pudimos aceptar la invitación. Intenta nuevamente.",
    };
  }
}
