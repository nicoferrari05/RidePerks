// The two monthly emails' words and the Panama calendar math, kept free of
// server imports so the tests can check them (lib/monthly.ts sends them):
//  * summaryEmail: for drivers without membership, what members saved.
//  * recapEmail: for members, their own month ("Tu diciembre").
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

/** One member's month, from rp_recap_recipients. */
export type Recap = {
  /** At least 1: a member who used nothing gets no recap. */
  uses: number;
  saved: number;
  /** The business they used most. */
  favorite: string | null;
};

/** The monthly price in dollars (lib/payments/yappy-protocol.ts charges it). */
const MEMBERSHIP = 15;

/** $1,234.50 */
const money = (n: number) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = (n: number, one: string, many: string) => n + " " + (n === 1 ? one : many);
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("es-PA", { month: "long", timeZone: "UTC" }).format(
    new Date(month + "T12:00:00Z"),
  );

/** "ANA MARÍA PÉREZ" and "ana maría pérez" both read "Ana". */
function firstName(name: string) {
  const first = name.trim().split(/\s+/)[0] || "";
  if (first !== first.toUpperCase() && first !== first.toLowerCase()) return first;
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}
const hello = (first: string) => (first ? "Hola, " + first + "." : "Hola.");

/** For drivers without membership: what the members saved last month. */
export function summaryEmail(
  name: string,
  month: string,
  s: Stats,
  stopUrl: string,
  site: string,
) {
  const label = monthLabel(month);
  const saved = s.drivers > 0 && s.saved > 0;
  // Among those who used a benefit, which is what the emails say.
  const average = saved ? s.saved / s.drivers : 0;
  const url = site + "/driver/membership";
  const offered =
    (s.benefits === 1 ? "beneficio" : "beneficios") +
    " en " +
    count(s.businesses, "comercio aliado", "comercios aliados") +
    ".";
  const price =
    "La membresía cuesta $" +
    MEMBERSHIP +
    " al mes" +
    (average > MEMBERSHIP ? ", menos que ese ahorro promedio." : ".") +
    " Sin cargos automáticos.";
  const why = "Recibes este resumen una vez al mes por tener cuenta.";

  const blocks: EmailBlock[] = [
    saved
      ? { kind: "stat", value: money(average), label: "Ahorro promedio de los miembros que usaron sus beneficios." }
      : { kind: "stat", value: String(s.benefits), label: offered },
  ];
  if (s.top.length)
    blocks.push({ kind: "list", title: "Lo más usado", items: s.top.map((t) => ({ title: t.title, detail: t.business })) });
  blocks.push({ kind: "text", text: price });

  return {
    subject: saved ? money(average) + " de ahorro promedio en " + label : "Lo nuevo en RidePerks este mes",
    text: [
      hello(firstName(name)) +
        (saved
          ? " En " + label + ", cada miembro que usó sus beneficios ahorró " + money(average) + " en promedio."
          : " Este mes hay " + s.benefits + " " + offered),
      ...(s.top.length ? ["", "Lo más usado:", ...s.top.map((t) => "• " + t.title + " · " + t.business)] : []),
      "",
      price,
      "",
      "Activar mi membresía: " + url,
      "",
      why + " Dejar de recibirlo: " + stopUrl,
    ].join("\n"),
    html: brandEmail({
      site,
      preheader: s.top.length ? "Lo más usado: " + s.top[0].title + "." : "Los beneficios y comercios de este mes.",
      title: saved ? label.charAt(0).toUpperCase() + label.slice(1) + " en RidePerks." : "Este mes en RidePerks.",
      blocks,
      action: { label: "Activar mi membresía", url },
      footnote: why,
      footLink: { label: "Dejar de recibirlo", url: stopUrl },
    }),
  };
}

/** For members: their own month. Only what happened, never an estimate. */
export function recapEmail(name: string, month: string, r: Recap, stopUrl: string, site: string) {
  const label = monthLabel(month);
  const first = firstName(name);
  const uses = count(r.uses, "beneficio", "beneficios");
  // Whole times only, in cents: $44.99 paid for it twice, not three times.
  const times = Math.floor(Math.round(r.saved * 100) / (MEMBERSHIP * 100));
  const paid = times === 0 ? "" : times === 1 ? "Tu membresía se pagó sola." : "Tu membresía se pagó " + times + " veces.";
  const place = r.uses === 1 ? "Lo usaste en" : "Tu comercio favorito";
  const url = site + "/driver/history";
  const why = "Recibes este resumen una vez al mes por ser miembro.";

  // Some uses have no amount (the business didn't note it): the number of
  // benefits is the headline then, never "$0.00".
  const blocks: EmailBlock[] = [
    r.saved > 0
      ? { kind: "stat", value: money(r.saved), label: "Es lo que ahorraste" + (first ? ", " + first : "") + "." }
      : { kind: "stat", value: String(r.uses), label: (r.uses === 1 ? "beneficio usado" : "beneficios usados") + " con tu membresía." },
  ];
  if (paid)
    blocks.push(
      { kind: "heading", text: paid },
      {
        kind: "bars",
        bars: [
          { label: "Tu ahorro", value: money(r.saved), share: 1 },
          { label: "Un mes de membresía", value: money(MEMBERSHIP), share: MEMBERSHIP / r.saved, soft: true },
        ],
      },
    );
  const rows = [
    ...(r.saved > 0 ? [{ label: "Beneficios usados", value: String(r.uses) }] : []),
    ...(r.favorite ? [{ label: place, value: r.favorite }] : []),
  ];
  if (rows.length) blocks.push({ kind: "rows", rows });

  return {
    subject: "Tu " + label + ": " + (r.saved > 0 ? "ahorraste " + money(r.saved) : uses + (r.uses === 1 ? " usado" : " usados")),
    text: [
      hello(first) +
        " En " +
        label +
        (r.saved > 0 ? " ahorraste " + money(r.saved) + " con " + uses + "." : " usaste " + uses + "."),
      ...(paid ? [paid] : []),
      ...(r.favorite ? [place + ": " + r.favorite + "."] : []),
      "",
      "Ver mi actividad: " + url,
      "",
      why + " Dejar de recibirlo: " + stopUrl,
    ].join("\n"),
    html: brandEmail({
      site,
      preheader:
        r.saved > 0
          ? "Usaste " + uses + "." + (paid ? " " + paid : "")
          : r.favorite
            ? place + ": " + r.favorite + "."
            : "Así fue tu mes en RidePerks.",
      title: "Tu " + label + ".",
      blocks,
      action: { label: "Ver mi actividad", url },
      footnote: why,
      footLink: { label: "Dejar de recibirlo", url: stopUrl },
    }),
  };
}
