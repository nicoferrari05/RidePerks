"use server";
import { revalidatePath } from "next/cache";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { recordAdmin } from "./admin-audit";
import { auditActor } from "./admin-identity";
import { requireAdmin } from "./data";
import { ownerLinkProblem } from "./owner-link";
import type { ActionState } from "./types";
import { uuidSchema } from "./validation";

// Who runs a business (Admin → the business → Personas). Several people can,
// all with the same rights; the database keeps the first one as contact and
// passes the place on when that person leaves (rp_set_business_owner).

async function setOwner(form: FormData, on: boolean): Promise<ActionState> {
  const business = uuidSchema.safeParse(form.get("id"));
  const user = uuidSchema.safeParse(form.get("user_id"));
  if (!business.success) return { error: "Comercio inválido." };
  if (!user.success) return { error: "Elige una cuenta." };
  // A name and a phone can be anyone's: the admin confirms the account first.
  const problem = on ? ownerLinkProblem(null, user.data, form.get("owner_confirmed")) : null;
  if (problem) return { error: problem };
  const { error } = await getSupabaseAdmin().rpc("rp_set_business_owner", {
    p_business: business.data,
    p_user: user.data,
    p_on: on,
    p_actor: await auditActor(),
  });
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : "No pudimos guardar el cambio. Intenta nuevamente.",
    };
  await recordAdmin(on ? "admin.business.owner.add" : "admin.business.owner.remove", business.data, {
    user_id: user.data,
  });
  revalidatePath("/admin", "layout");
  revalidatePath("/business", "layout");
  return {
    success: on
      ? "Responsable agregado. Ya puede entrar a su comercio."
      : "Ya no es responsable de este comercio.",
  };
}

export async function addOwner(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  return setOwner(form, true);
}

export async function removeOwner(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  return setOwner(form, false);
}
