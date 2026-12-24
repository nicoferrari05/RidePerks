import { Text, View } from "react-native";
import type { Profile } from "@/lib/session";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Business portal pieces: the shape of /api/app/business/home and the
// column chart (components/platform/BarChart.tsx on the web).

export type BusinessHome = {
  profile: Profile;
  /** logo and photo: missing on older servers. */
  business: { id: string; name: string; address: string; logo?: string | null; photo?: string | null } | null;
  role: "owner" | "staff" | null;
  businesses: { id: string; name: string }[];
  unread: number;
  support_email: string | null;
};

export type Tone = "good" | "pending" | "plain";
export type BenefitForm = {
  title: string;
  discount_label: string;
  description: string;
  category: string;
  terms: string;
  /** Exact savings (December 18, 2026): "" on a benefit from before. */
  savings_kind: string;
  savings_amount: string;
  regular_price: string;
  special_price: string;
  savings_percent: string;
  savings_cap: string;
  monthly_limit: string;
  valid_from: string;
  valid_until: string;
};
export type BusinessBenefits = {
  /** Which business this is. Missing from older servers. */
  business_id?: string;
  revisions: {
    id: string;
    benefit_id: string | null;
    editable: boolean;
    payload: BenefitForm;
    title: string;
    status: string;
    tone: Tone;
    notes: string | null;
  }[];
  benefits: {
    id: string;
    title: string;
    discount_label: string;
    status: string;
    tone: Tone;
    admin_paused: boolean;
    is_active: boolean;
    has_revision: boolean;
    /** A pause, reactivation or removal waiting for RidePerks. */
    request: { id: string; action: "pause" | "resume" | "remove"; label: string } | null;
    payload: BenefitForm;
  }[];
};


export type Bar = { label: string; value: number; tip?: string };

/**
 * One series of rounded columns, the latest one (this week, this day) in the
 * brand blue with its value over it and the rest in ink, so "now" stands out
 * against the past (December 10, 2026, after the user's reference). Empty
 * periods keep a short stub, so the rhythm of the series still reads.
 */
export function BarChart({ title, bars, unit }: { title: string; bars: Bar[]; unit: string }) {
  const { c, mode } = useTheme();
  const max = Math.max(...bars.map((b) => b.value), 0);
  const last = bars.length - 1;
  const past = mode === "dark" ? "rgba(255, 255, 255, 0.32)" : c.text;
  // Every label fits up to 8 columns; past that, first, middle and last.
  const shown = new Set(
    bars.length <= 8 ? bars.map((_, i) => i) : [0, Math.floor((bars.length - 1) / 2), bars.length - 1],
  );
  const total = bars.reduce((s, b) => s + b.value, 0);
  return (
    <View
      accessible
      accessibilityLabel={title + ": " + total + " " + unit}
      style={{ gap: 14, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 14, borderRadius: 24, backgroundColor: c.surface }}
    >
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: font.regular, fontSize: 13.6, color: c.muted }}>{title}</Text>
        <Text style={{ fontFamily: font.semibold, fontSize: 24, letterSpacing: -0.7, color: c.text, fontVariant: ["tabular-nums"] }}>
          {total} {unit}
        </Text>
      </View>
      <View style={{ height: 150, paddingTop: 22, flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
        {bars.map((b, i) => {
          const now = i === last;
          const empty = b.value === 0;
          return (
            <View key={b.label + i} style={{ flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" }}>
              {now && !empty && (
                <Text
                  style={{ position: "absolute", top: -20, fontFamily: font.semibold, fontSize: 12.5, color: c.greenText }}
                >
                  {b.value}
                </Text>
              )}
              <View
                style={{
                  width: "100%",
                  maxWidth: 30,
                  minHeight: 8,
                  height: max && !empty ? (b.value / max) * 100 + "%" : 8,
                  borderRadius: 999,
                  backgroundColor: empty ? c.surface2 : now ? c.chartBar : past,
                }}
              />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {bars.map((b, i) => (
          <Text
            key={b.label + i}
            numberOfLines={1}
            style={{
              flex: 1,
              textAlign: "center",
              fontFamily: i === last ? font.semibold : font.regular,
              fontSize: 11.5,
              color: i === last ? c.text : c.muted,
              overflow: "visible",
            }}
          >
            {shown.has(i) ? b.label : ""}
          </Text>
        ))}
      </View>
    </View>
  );
}
