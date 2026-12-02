import { z } from "zod";
import { uuidSchema } from "./validation";
const category = z.enum([
  "combustible",
  "comida",
  "mantenimiento",
  "salud",
  "otros",
]);
const optionalId = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || uuidSchema.safeParse(v).success,
    "Selecciona una cuenta responsable válida de la lista.",
  );
// One branch, as the admin's branch editor sends it (same rules as
// rp_valid_branches in 202612020001_business_branches.sql).
const branchSchema = z
  .object({
    label: z
      .string()
      .trim()
      .max(60, "El nombre de la sucursal es demasiado largo.")
      .nullable()
      .default(null)
      .transform((v) => v || null),
    address: z
      .string()
      .trim()
      .min(3, "Escribe la dirección de cada sucursal.")
      .max(250, "La dirección de la sucursal es demasiado larga."),
    latitude: z.number().min(7).max(9.8).nullable().default(null),
    longitude: z.number().min(-83.2).max(-77.1).nullable().default(null),
  })
  .refine((v) => (v.latitude === null) === (v.longitude === null), {
    message: "Marca la sucursal en el mapa o quita su ubicación.",
  });
const branchesField = z
  .string()
  .default("[]")
  .transform((s, ctx) => {
    try {
      return JSON.parse(s) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "Revisa las sucursales." });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(branchSchema, { error: "Revisa las sucursales." })
      .max(10, "Un comercio puede tener hasta 10 sucursales."),
  );
export const businessSchema = z.object({
  id: optionalId,
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000),
  address: z.string().trim().min(3).max(250),
  phone: z
    .string()
    .trim()
    .max(24)
    .regex(/^[+0-9 ()-]*$/),
  category,
  owner_user_id: optionalId,
  // The map point: both empty (no point) or both inside Panama, like the
  // database check (202611200001_business_location.sql).
  latitude: z.union([z.literal(""), z.coerce.number().min(7).max(9.8)]).default(""),
  longitude: z.union([z.literal(""), z.coerce.number().min(-83.2).max(-77.1)]).default(""),
  branches: branchesField,
});
export const benefitSchema = z
  .object({
    id: optionalId,
    business_id: z.uuid(),
    title: z.string().trim().min(2).max(140),
    description: z.string().trim().min(5).max(3000),
    discount_label: z.string().trim().min(2).max(100),
    terms: z.string().trim().min(5).max(3000),
    category,
    savings_amount: z.union([
      z.literal(""),
      z.coerce.number().min(0).max(999999),
    ]),
    monthly_limit: z.union([
      z.literal(""),
      z.coerce.number().int().min(1).max(1000),
    ]),
    valid_from: z.union([z.literal(""), z.iso.date()]),
    valid_until: z.union([z.literal(""), z.iso.date()]),
  })
  .refine(
    (v) => !v.valid_from || !v.valid_until || v.valid_until >= v.valid_from,
    { message: "La fecha final debe ser posterior a la inicial." },
  );
