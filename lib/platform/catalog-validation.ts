import { z } from "zod";
import { uuidSchema } from "./validation.ts";
import { savingsFields, savingsProblem } from "./savings.ts";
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
// Everything a merchant may change from "Información" (web and app), and
// nothing else: the map point, the branches and the owner belong to the
// admin, so a tampered request can't publish them without review.
export const merchantInfoSchema = businessSchema.pick({
  name: true,
  description: true,
  address: true,
  phone: true,
  category: true,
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
    ...savingsFields,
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
  )
  .superRefine((v, ctx) => {
    const problem = savingsProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });

// The admin builds a business up over time (December 10, 2026, the user's
// request): only the name is needed to save it. A new business starts
// paused, and it can only be switched on once it has an address
// (activationProblem in admin-actions.ts). Merchants keep the stricter
// schemas above for their own changes.
// The owners have their own form: a save here must never change them.
export const adminBusinessSchema = businessSchema.omit({ owner_user_id: true }).extend({
  name: z
    .string()
    .trim()
    .min(2, "Escribe el nombre del comercio (al menos 2 letras).")
    .max(120, "El nombre es demasiado largo."),
  description: z.string().trim().max(2000, "La descripción es demasiado larga.").default(""),
  address: z.string().trim().max(250, "La dirección es demasiado larga.").default(""),
  phone: z
    .string()
    .trim()
    .max(24, "El teléfono es demasiado largo.")
    .regex(/^[+0-9 ()-]*$/, "El teléfono solo puede tener números, espacios, + y guiones.")
    .default(""),
  category: category.default("otros"),
  id: optionalId.default(""),
});
// A benefit needs a name, the discount and its business; the rest can wait.
export const adminBenefitSchema = z
  .object({
    id: optionalId.default(""),
    business_id: z.uuid("Elige el comercio de este beneficio."),
    title: z
      .string()
      .trim()
      .min(2, "Escribe el nombre del beneficio.")
      .max(140, "El nombre es demasiado largo."),
    description: z.string().trim().max(3000, "La descripción es demasiado larga.").default(""),
    discount_label: z
      .string()
      .trim()
      .min(1, "Escribe el descuento (por ejemplo 10% o $5).")
      .max(100, "El descuento es demasiado largo."),
    terms: z.string().trim().max(3000, "Las condiciones son demasiado largas.").default(""),
    category: category.default("otros"),
    ...savingsFields,
    monthly_limit: z
      .union([z.literal(""), z.coerce.number().int().min(1).max(1000)], {
        error: "El máximo de usos al mes debe ser un número entero de 1 a 1000.",
      })
      .default(""),
    valid_from: z.union([z.literal(""), z.iso.date()]).default(""),
    valid_until: z.union([z.literal(""), z.iso.date()]).default(""),
  })
  .refine(
    (v) => !v.valid_from || !v.valid_until || v.valid_until >= v.valid_from,
    { message: "La fecha final debe ser posterior a la inicial." },
  )
  .superRefine((v, ctx) => {
    const problem = savingsProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });
