import { z } from "zod";
import "./spanish-errors.ts";
import { passwordProblem } from "./password-rules.ts";
export const platformSchema = z.enum([
  "uber",
  "indrive",
  "pedidosya",
  "multiple",
]);
export const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Escribe tu nombre completo.")
    .max(100, "El nombre es demasiado largo."),
  phone: z
    .string()
    .trim()
    .regex(
      /^\+?[0-9 ()-]{8,20}$/,
      "Escribe un teléfono válido con código de país.",
    )
    .refine((v) => {
      const digits = v.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15;
    }, "Escribe un teléfono válido con código de país."),
  platform: platformSchema,
});
export const emailSchema = z
  .string()
  .trim()
  .pipe(z.email("Escribe un correo válido.").max(254))
  .transform((v) => v.toLowerCase());
// A new password (sign-up, change, recovery); sign-in never uses this, so
// older passwords keep working. Rules in password-rules.ts.
export const passwordSchema = z.string().superRefine((value, ctx) => {
  const problem = passwordProblem(value);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});
export const signupSchema = profileSchema.extend({
  email: emailSchema,
  password: passwordSchema,
  terms: z.literal("on", {
    error: "Acepta los términos y la política de privacidad.",
  }),
});
export const uuidSchema = z.uuid();
export function safeNext(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    /[\\\r\n]/.test(value)
  )
    return "/driver/dashboard";
  try {
    const url = new URL(value, "https://rideperks.app");
    if (url.origin !== "https://rideperks.app") return "/driver/dashboard";
    if (
      /^\/(driver|business)(\/|$)/.test(url.pathname) ||
      url.pathname === "/account/password"
    )
      return url.pathname + url.search;
  } catch {}
  return "/driver/dashboard";
}
/** Where the admin's sign-in may send someone: only a page of the admin. */
export function safeAdminNext(value: unknown) {
  const home = "/admin/verifications";
  if (typeof value !== "string" || !value.startsWith("/") || /[\\\r\n]/.test(value))
    return home;
  try {
    // Read as the browser will, so "/admin/../..//other.com" isn't one.
    const url = new URL(value, "https://rideperks.app");
    return url.origin === "https://rideperks.app" && /^\/admin(\/|$)/.test(url.pathname)
      ? url.pathname + url.search
      : home;
  } catch {
    return home;
  }
}
export function firstError(error: z.ZodError) {
  return error.issues[0]?.message || "Revisa los datos del formulario.";
}
