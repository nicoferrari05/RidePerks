// The monthly summary email's text and the Panama calendar math, kept free
// of server imports so the tests can check them (lib/monthly.ts sends it).
import { brandEmail, type EmailBlock } from "./email-layout.ts";

/** Today in Panama, and the first day of last month (YYYY-MM-01). */
export function panamaMonth(now = new Date()) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" })
    .format(now)
    .split("-")
    .map(Number);
  const prevY = m === 1 ? y - 1 : y;
  const prevM = m === 1 ? 12 : m - 1;
  return { day: d, lastMonth: prevY + "-" + String(prevM).padStart(2, "0") + "-01" };
}

export type Stats = {
  uses: number;
  drivers: number;
  saved: number;
  benefits: number;
  businesses: number;
  top: { title: string; business: string; uses: number }[];
};

const money = (n: number) => "$" + n.toFixed(2);
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("es-PA", { month: "long", timeZone: "UTC" }).format(
    new Date(month + "T12:00:00Z"),
  );

/** The email text; exported for tests and previews. */
export function summaryEmail(
  name: string,
  month: string,
  s: Stats,
  stopUrl: string,
  site: string,
) {
  const first = name.trim().split(/\s+/)[0] || "";
  const average = s.drivers ? s.saved / s.drivers : 0;
  const lines = [
    (first ? "Hola, " + first + "." : "Hola.") + " Esto pasó en RidePerks en " + monthLabel(month) + ":",
    "",
  ];
  if (s.drivers > 0 && s.saved > 0)
    lines.push(
      "• Los conductores con membresía ahorraron " +
        money(s.saved) +
        " en total: " +
        money(average) +
        " cada uno en promedio.",
    );
  if (s.uses > 0) lines.push("• Usaron " + s.uses + (s.uses === 1 ? " beneficio." : " beneficios."));
  lines.push(
    "• Hoy hay " +
      s.benefits +
      (s.benefits === 1 ? " beneficio" : " beneficios") +
      " en " +
      s.businesses +
      (s.businesses === 1 ? " comercio aliado." : " comercios aliados."),
  );
  if (s.top.length) {
    lines.push("", "Lo más usado:");
    for (const t of s.top) lines.push("• " + t.title + " · " + t.business);
  }
  lines.push(
    "",
    "La membresía cuesta $15 al mes" +
      (average >= 15 ? ", menos de lo que ahorró en promedio cada miembro." : ".") +
      " Sin cargos automáticos: renuevas cuando quieras.",
    site + "/driver/membership",
    "",
    "¿No quieres recibir este resumen? " + stopUrl,
  );
  const saved = s.drivers > 0 && s.saved > 0;
  const subject = saved
    ? "En " + monthLabel(month) + " los miembros ahorraron " + money(average) + " en promedio"
    : "Lo nuevo en RidePerks este mes";
  const blocks: EmailBlock[] = [
    { kind: "text", text: (first ? "Hola, " + first + "." : "Hola.") + " Esto pasó en RidePerks en " + monthLabel(month) + "." },
  ];
  if (saved)
    blocks.push({
      kind: "stat",
      value: money(average),
      label: "ahorró en promedio cada conductor con membresía (" + money(s.saved) + " entre todos)",
    });
  blocks.push({
    kind: "rows",
    rows: [
      ...(s.uses > 0 ? [{ label: "Beneficios usados", value: String(s.uses) }] : []),
      { label: "Beneficios disponibles", value: String(s.benefits) },
      { label: "Comercios aliados", value: String(s.businesses) },
    ],
  });
  if (s.top.length)
    blocks.push({ kind: "rows", title: "Lo más usado", rows: s.top.map((t) => ({ label: t.title, value: t.business })) });
  blocks.push({
    kind: "text",
    text:
      "La membresía cuesta $15 al mes" +
      (average >= 15 ? ", menos de lo que ahorró en promedio cada miembro." : ".") +
      " Sin cargos automáticos: renuevas cuando quieras.",
  });
  return {
    subject,
    text: lines.join("\n"),
    html: brandEmail({
      site,
      preheader: saved ? "Lo que ahorraron los miembros y lo más usado del mes." : "Los beneficios y comercios de este mes.",
      title: "Tu resumen de " + monthLabel(month) + ".",
      blocks,
      action: { label: "Activar mi membresía", url: site + "/driver/membership" },
      footnote: "Te enviamos este resumen una vez al mes porque tienes cuenta en RidePerks.",
      footLink: { label: "Dejar de recibirlo", url: stopUrl },
    }),
  };
}

