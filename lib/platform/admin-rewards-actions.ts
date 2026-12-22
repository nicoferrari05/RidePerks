"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { recordAdmin } from "./admin-audit";
import { requireAdmin } from "./data";
import { firstError, uuidSchema } from "./validation";
import type { ActionState } from "./types";

// Admin → Recompensas: challenges for drivers (rp_challenges).

const challengeSchema = z
  .object({
    title: z.string().trim().min(3, "Escribe un título de al menos 3 letras.").max(80),
    description: z.string().trim().max(300, "La descripción es demasiado larga."),
    kind: z.enum(["uses", "businesses", "category", "referrals"], {
      error: "Elige qué cuenta para el reto.",
    }),
    category: z.string().trim(),
    target: z.coerce.number().int().min(1, "La meta va de 1 a 100.").max(100, "La meta va de 1 a 100."),
    points: z.coerce
      .number()
      .int()
      .min(10, "Los puntos van de 10 a 5000.")
      .max(5000, "Los puntos van de 10 a 5000."),
    starts_on: z.iso.date({ error: "Elige la fecha de inicio." }),
    ends_on: z.iso.date({ error: "Elige la fecha final." }),
  })
  .refine((v) => v.ends_on >= v.starts_on, {
    message: "La fecha final debe ser igual o posterior a la inicial.",
  })
  .refine(
    (v) =>
      v.kind !== "category" ||
      ["combustible", "comida", "mantenimiento", "salud", "otros"].includes(v.category),
    { message: "Elige la categoría del reto." },
  );

export async function saveChallenge(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = challengeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const v = parsed.data;
  const { data, error } = await getSupabaseAdmin()
    .from("rp_challenges")
    .insert({ ...v, category: v.kind === "category" ? v.category : null })
    .select("id")
    .single();
  if (error) return { error: "No pudimos crear el reto. Revisa los datos." };
  await recordAdmin("admin.challenge.create", data.id, {
    title: v.title,
    points: v.points,
    starts_on: v.starts_on,
    ends_on: v.ends_on,
  });
  revalidatePath("/admin", "layout");
  revalidatePath("/driver", "layout");
  return { success: "Reto creado. Los conductores ya lo ven en Recompensas." };
}

export async function toggleChallenge(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = uuidSchema.safeParse(form.get("id"));
  if (!id.success) return { error: "Reto inválido." };
  const active = form.get("active") === "true";
  const { error } = await getSupabaseAdmin()
    .from("rp_challenges")
    .update({ is_active: active })
    .eq("id", id.data);
  if (error) return { error: "No pudimos cambiar el reto. Intenta nuevamente." };
  await recordAdmin(active ? "admin.challenge.activate" : "admin.challenge.pause", id.data);
  revalidatePath("/admin", "layout");
  revalidatePath("/driver", "layout");
  return { success: active ? "Reto activo otra vez." : "Reto en pausa." };
}
