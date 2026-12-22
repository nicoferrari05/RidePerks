// "Logros" (December 22, 2026): the marks a driver passes by using benefits.
// Worked out from two totals the server already has (what they have saved
// and how many times), so there is nothing to store and nobody loses one.
// They give no points and change no price: they only celebrate. One list for
// the API, the app and the tests; no server imports here.
import { MEMBERSHIP_PRICE_USD } from "./types.ts";

export type MilestoneRule = {
  id: string;
  kind: "uses" | "saved";
  at: number;
  /** What the medal says. */
  face: string;
  title: string;
};

export const MILESTONES: readonly MilestoneRule[] = [
  { id: "uses-1", kind: "uses", at: 1, face: "1", title: "Primer beneficio" },
  { id: "saved-15", kind: "saved", at: 15, face: "$15", title: "Un mes pagado" },
  { id: "uses-10", kind: "uses", at: 10, face: "10", title: "10 beneficios" },
  { id: "saved-50", kind: "saved", at: 50, face: "$50", title: "$50 ahorrados" },
  { id: "saved-100", kind: "saved", at: 100, face: "$100", title: "$100 ahorrados" },
  { id: "uses-50", kind: "uses", at: 50, face: "50", title: "50 beneficios" },
  { id: "saved-250", kind: "saved", at: 250, face: "$250", title: "$250 ahorrados" },
  { id: "uses-100", kind: "uses", at: 100, face: "100", title: "100 beneficios" },
  { id: "saved-500", kind: "saved", at: 500, face: "$500", title: "$500 ahorrados" },
  { id: "saved-1000", kind: "saved", at: 1000, face: "$1,000", title: "$1,000 ahorrados" },
];

type Totals = { total: number; count: number };

const cents = (n: number) => Math.round(n * 100);
const usd = (n: number) => "$" + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const valueOf = (m: MilestoneRule, t: Totals) => (m.kind === "uses" ? t.count : t.total);
const reached = (m: MilestoneRule, t: Totals) => cents(valueOf(m, t)) >= cents(m.at);

/** What it means, in one line. */
export function milestoneLine(m: MilestoneRule) {
  if (m.id === "uses-1") return "Tu primer ahorro con RidePerks.";
  if (m.kind === "uses") return "Usaste " + m.at + " beneficios.";
  const months = Math.floor(m.at / MEMBERSHIP_PRICE_USD);
  return months === 1
    ? "Ahorraste lo que cuesta un mes de membresía."
    : "Ahorraste lo que cuestan " + months + " meses de membresía.";
}

/** What's missing: "Te faltan $12.50" / "Te faltan 3 usos". */
export function milestoneLeft(m: MilestoneRule, t: Totals) {
  if (m.kind === "uses") {
    const n = m.at - t.count;
    return n === 1 ? "Te falta 1 uso" : "Te faltan " + n + " usos";
  }
  return "Te faltan " + usd((cents(m.at) - cents(t.total)) / 100);
}

export type Milestone = {
  id: string;
  face: string;
  title: string;
  line: string;
  reached: boolean;
  /** 0 to 1. */
  progress: number;
  /** Until it's reached. */
  left: string | null;
};

const shape = (m: MilestoneRule, t: Totals): Milestone => {
  const done = reached(m, t);
  return {
    id: m.id,
    face: m.face,
    title: m.title,
    line: milestoneLine(m),
    reached: done,
    progress: done ? 1 : Math.max(0, Math.min(1, valueOf(m, t) / m.at)),
    left: done ? null : milestoneLeft(m, t),
  };
};

/** Every mark, in order, with how far this driver is. */
export function milestones(t: Totals): Milestone[] {
  return MILESTONES.map((m) => shape(m, t));
}

/** The one they're closest to, or null when they have them all. */
export function nextMilestone(t: Totals): Milestone | null {
  const open = MILESTONES.filter((m) => !reached(m, t));
  if (!open.length) return null;
  return shape(open.reduce((a, b) => (valueOf(b, t) / b.at > valueOf(a, t) / a.at ? b : a)), t);
}

/**
 * What one use changed: the mark it passed (the highest, if several) and the
 * savings mark it moved closer to, with the progress before and after, so
 * the app can move the bar.
 */
export function milestonesPassed(after: Totals, saved: number | null) {
  const before: Totals = {
    total: Math.max(0, (cents(after.total) - cents(saved ?? 0)) / 100),
    count: Math.max(0, after.count - 1),
  };
  // The first use is its own moment, even if it also passed $15.
  const passed = MILESTONES.filter((m) => reached(m, after) && !reached(m, before));
  const top = passed.find((m) => m.id === "uses-1") ?? passed[passed.length - 1] ?? null;
  const goal = MILESTONES.find((m) => m.kind === "saved" && !reached(m, after)) ?? null;
  return {
    milestone: top ? shape(top, after) : null,
    next: goal ? { ...shape(goal, after), from: shape(goal, before).progress } : null,
  };
}
