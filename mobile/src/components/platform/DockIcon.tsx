import { useId } from "react";
import { Platform } from "react-native";
import Svg, { Defs, G, Mask, Path, Rect } from "react-native-svg";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { DOCK_ICON_PATHS, type DockIconName } from "./dock-icon-paths";

export type { DockIconName };

// The dock's icons. On iOS: Apple's SF Symbols, outline when idle and filled
// when active, like the system's own tab bars. Elsewhere (Android, Expo web):
// the dock's drawn set, the same one the web app uses (solid when active,
// details cut out with a mask).

const SF: Record<DockIconName, [idle: SFSymbol, active: SFSymbol]> = {
  home: ["house", "house.fill"],
  benefits: ["ticket", "ticket.fill"],
  receipt: ["doc.text", "doc.text.fill"],
  chart: ["chart.bar", "chart.bar.fill"],
  scan: ["qrcode.viewfinder", "qrcode.viewfinder"],
  account: ["person.crop.circle", "person.crop.circle.fill"],
};

function Drawn({ name, active, color, size }: { name: DockIconName; active: boolean; color: string; size: number }) {
  const mask = "dock-cut-" + useId().replace(/:/g, "");
  const icon = DOCK_ICON_PATHS[name];
  const line = { stroke: color, strokeWidth: active ? 1.9 : 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const cut = active && icon.cuts;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {cut && (
        <Defs>
          <Mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
            <Rect width="24" height="24" fill="#fff" />
            {icon.cuts!.map((d) => (
              <Path key={d} d={d} {...line} stroke="#000" strokeWidth={1.9} />
            ))}
          </Mask>
        </Defs>
      )}
      <G mask={cut ? "url(#" + mask + ")" : undefined}>
        {icon.shapes.map((d) => (
          <Path key={d} d={d} {...line} fill={active ? color : "none"} />
        ))}
      </G>
      {!active && icon.cuts?.map((d) => <Path key={d} d={d} {...line} />)}
      {icon.lines?.map((d) => <Path key={d} d={d} {...line} />)}
    </Svg>
  );
}

export function DockIcon({
  name,
  active,
  color,
  size = 24,
}: {
  name: DockIconName;
  active: boolean;
  color: string;
  size?: number;
}) {
  const drawn = <Drawn name={name} active={active} color={color} size={size} />;
  if (Platform.OS !== "ios") return drawn;
  return (
    <SymbolView
      name={{ ios: SF[name][active ? 1 : 0] }}
      tintColor={color}
      size={size - 1}
      weight={active ? "semibold" : "regular"}
      type="monochrome"
      fallback={drawn}
      style={{ width: size, height: size }}
    />
  );
}
