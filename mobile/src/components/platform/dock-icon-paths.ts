// The dock's icons, drawn for it on a 24px grid: rounded joins and one
// stroke weight; when the tab is active the shapes fill solid and the
// "cuts" (a ticket's perforation, a receipt's lines) show through them.
// The same file lives at mobile/src/components/platform/dock-icon-paths.ts
// (tests/dock-icons.test.mjs keeps the two identical). On iOS the app shows
// Apple's SF Symbols instead.

export type DockIconName = "home" | "benefits" | "receipt" | "chart" | "scan" | "account";

/**
 * shapes: outlined when idle, filled when active. cuts: strokes inside the
 * shapes, cut out of the fill when active. lines: strokes outside them.
 */
export const DOCK_ICON_PATHS: Record<DockIconName, { shapes: string[]; cuts?: string[]; lines?: string[] }> = {
  home: {
    shapes: [
      "M4.5 10.2 12 4.25l7.5 5.95v8.55a1.75 1.75 0 0 1-1.75 1.75H15v-4.75a1.25 1.25 0 0 0-1.25-1.25h-3.5A1.25 1.25 0 0 0 9 15.75v4.75H6.25A1.75 1.75 0 0 1 4.5 18.75z",
    ],
  },
  benefits: {
    shapes: [
      "M3.75 8A1.75 1.75 0 0 1 5.5 6.25h13A1.75 1.75 0 0 1 20.25 8v2.1a1.9 1.9 0 0 0 0 3.8V16a1.75 1.75 0 0 1-1.75 1.75h-13A1.75 1.75 0 0 1 3.75 16v-2.1a1.9 1.9 0 0 0 0-3.8z",
    ],
    cuts: ["M15 8.9v.4M15 11.8v.4M15 14.7v.4"],
  },
  receipt: {
    shapes: [
      "M6.25 5.5A1.75 1.75 0 0 1 8 3.75h8a1.75 1.75 0 0 1 1.75 1.75v14.75l-2.3-1.4-2.3 1.4-2.3-1.4-2.3 1.4-2.3-1.4z",
    ],
    cuts: ["M9.25 8.25h5.5M9.25 11.5h5.5M9.25 14.75h3"],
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
