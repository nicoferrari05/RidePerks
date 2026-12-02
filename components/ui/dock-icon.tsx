import { useId } from "react";
import { DOCK_ICON_PATHS, type DockIconName } from "./dock-icon-paths";

export type { DockIconName };

/**
 * A dock icon: outlined when idle; solid when active, with its inner details
 * cut out through a mask so they show whatever is behind the dock.
 */
export function DockIcon({
  name,
  active,
  className,
}: {
  name: DockIconName;
  active: boolean;
  className?: string;
}) {
  const mask = useId();
  const icon = DOCK_ICON_PATHS[name];
  const stroke = active ? 1.9 : 1.6;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {active && icon.cuts && (
        <defs>
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <rect width="24" height="24" fill="#fff" stroke="none" />
            {icon.cuts.map((d) => (
              <path key={d} d={d} stroke="#000" strokeWidth={1.9} />
            ))}
          </mask>
        </defs>
      )}
      <g mask={active && icon.cuts ? `url(#${mask})` : undefined}>
        {icon.shapes.map((d) => (
          <path key={d} d={d} fill={active ? "currentColor" : "none"} />
        ))}
      </g>
      {!active && icon.cuts?.map((d) => <path key={d} d={d} />)}
      {icon.lines?.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
