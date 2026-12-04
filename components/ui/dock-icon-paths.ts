// The dock's icons, drawn for it on a 24px grid: rounded joins and one
// stroke weight; when the tab is active the shapes fill solid and the
// "cuts" (a tag's hole, a clock's hands) show through them.
// The same file lives at mobile/src/components/platform/dock-icon-paths.ts
// (tests/dock-icons.test.mjs keeps the two identical). On iOS the app shows
// Apple's SF Symbols instead.

export type DockIconName = "home" | "benefits" | "history" | "chart" | "scan" | "account";

/**
 * shapes: outlined when idle, filled when active. cuts: strokes inside the
 * shapes, cut out of the fill when active. lines: strokes outside them.
 */
export const DOCK_ICON_PATHS: Record<DockIconName, { shapes: string[]; cuts?: string[]; lines?: string[] }> = {
  // Inicio: a car seen from the front (RidePerks is the driver's app).
  home: {
    shapes: [
      "M4 13.25a2.25 2.25 0 0 1 1.3-2.04l1.33-3.67A2.25 2.25 0 0 1 8.75 6h6.5a2.25 2.25 0 0 1 2.12 1.54l1.33 3.67A2.25 2.25 0 0 1 20 13.25v3a1 1 0 0 1-1 1h-.75v1.25a1.25 1.25 0 0 1-2.5 0v-1.25h-7.5v1.25a1.25 1.25 0 0 1-2.5 0v-1.25H5a1 1 0 0 1-1-1z",
    ],
    cuts: ["M6.9 11h10.2", "M7.75 14h.01M16.25 14h.01"],
  },
  // Beneficios: a price tag, the sign for a discount.
  benefits: {
    shapes: [
      "M4.25 5.75a1.5 1.5 0 0 1 1.5-1.5h5.6a1.5 1.5 0 0 1 1.06.44l7.4 7.4a1.75 1.75 0 0 1 0 2.47l-5.35 5.35a1.75 1.75 0 0 1-2.47 0l-7.3-7.3a1.5 1.5 0 0 1-.44-1.06z",
    ],
    cuts: ["M9.5 8.25a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0z"],
  },
  // Actividad: a clock, the history of uses.
  history: {
    shapes: ["M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z"],
    cuts: ["M12 7.75V12l2.75 1.75"],
  },
  chart: {
    shapes: [
      "M5 13.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6H5z",
      "M10 9a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v10.5h-4z",
      "M15 5.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v14h-4z",
    ],
    lines: ["M3.75 19.5h16.5"],
  },
  scan: {
    shapes: ["M8.25 9.75a1.5 1.5 0 0 1 1.5-1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-4.5a1.5 1.5 0 0 1-1.5-1.5z"],
    lines: [
      "M4 9V6.75A2.75 2.75 0 0 1 6.75 4H9M15 4h2.25A2.75 2.75 0 0 1 20 6.75V9M20 15v2.25A2.75 2.75 0 0 1 17.25 20H15M9 20H6.75A2.75 2.75 0 0 1 4 17.25V15",
    ],
  },
  account: {
    shapes: [
      "M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z",
      "M5 19.25c.9-3.2 3.7-5.25 7-5.25s6.1 2.05 7 5.25a.9.9 0 0 1-.87 1.15H5.87A.9.9 0 0 1 5 19.25z",
    ],
  },
};
