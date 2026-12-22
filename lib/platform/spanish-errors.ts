import { z } from "zod";

// Zod's own messages are in English ("Too small: expected string to have >=2
// characters"), and a rule without its own message showed them to merchants
// and drivers. This is what any rule without one says instead; a rule's own
// message still wins. validation.ts loads it, so every form's schema gets it.

const FIELDS: Record<string, string> = {
  title: "Nombre del beneficio",
  discount_label: "Descuento",
  description: "Descripción",
  terms: "Condiciones",
  category: "Categoría",
  monthly_limit: "Usos al mes",
  valid_from: "Fecha de inicio",
  valid_until: "Fecha final",
  name: "Nombre",
  address: "Dirección",
  phone: "Teléfono",
  email: "Correo",
  platform: "Plataforma",
  message: "Mensaje",
  body: "Mensaje",
  reason: "Motivo",
  notes: "Comentario",
  comment: "Comentario",
  latitude: "Ubicación en el mapa",
  longitude: "Ubicación en el mapa",
};

type Issue = {
  code?: string;
  origin?: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
  path?: PropertyKey[];
};

export function spanishError(issue: Issue) {
  const field = FIELDS[String(issue.path?.[0] ?? "")];
  const start = field ? field + ": " : "";
  const say = (text: string) => (start ? start + text : text[0].toUpperCase() + text.slice(1)) + ".";
  if (issue.code === "too_small" && issue.origin === "string")
    return Number(issue.minimum) <= 1
      ? say("completa este dato")
      : say("escribe al menos " + issue.minimum + " letras");
  if (issue.code === "too_big" && issue.origin === "string")
    return say("usa un máximo de " + issue.maximum + " letras");
  if (issue.code === "too_small" && issue.origin === "number") return say("el mínimo es " + issue.minimum);
  if (issue.code === "too_big" && issue.origin === "number") return say("el máximo es " + issue.maximum);
  return field ? say("revisa este dato") : "Revisa los datos del formulario.";
}

z.config({ customError: (issue) => spanishError(issue as Issue) });
