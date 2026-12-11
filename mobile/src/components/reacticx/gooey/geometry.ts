/** Where the two pills sit at `p` (0 = search circle + tabs, 1 = search
 * field + close circle), for a row `width` wide. */
export function blobGeometry(p: number, width: number, height: number, gap: number) {
  "worklet";
  const tabsW = width - height - gap;
  const searchW = height + (tabsW - height) * p;
  const rightW = tabsW + (height - tabsW) * p;
  return { searchX: 0, searchW, rightX: width - rightW, rightW };
}

/** "#rrggbb" / "#rgb" / "rgb(a)(…)" to 0–1 channels for the shader. */
export function parseColor(input: string): [number, number, number] {
  const s = input.trim();
  if (s.startsWith("#")) {
    let hex = s.slice(1);
    if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    const n = parseInt(hex.slice(0, 6), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const m = s.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const parts = m[1].split(",").map((v) => parseFloat(v));
    return [(parts[0] || 0) / 255, (parts[1] || 0) / 255, (parts[2] || 0) / 255];
  }
  return [1, 1, 1];
}
