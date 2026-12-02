import { useState } from "react";
import { Alert, Text, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Bell, Share2 } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PressScale } from "@/components/PressScale";
import { shareServerImage } from "@/lib/share-file";
import { firstName, initials, money, MEMBERSHIP_PRICE_USD } from "@/lib/format";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { Glass } from "./Glass";
import { Silk } from "./Silk";

// Inicio's top: the landing's silk gradient edge to edge, the greeting, the
// savings as the one big number on the screen, and three glass tiles. It
// replaces the dark savings card (web: SavingsCard + DashboardView header).

type Savings = { total: number; count: number };

const WHITE = "#ffffff";
const SOFT = "rgba(255,255,255,0.78)";

export function HomeHero({
  name,
  today,
  unread,
  monthly,
  total,
  points,
}: {
  name: string;
  today: string;
  unread: number;
  monthly: Savings;
  total: Savings;
  points: number | null;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<"monthly" | "total">("monthly");
  const [sharing, setSharing] = useState(false);
  const active = tab === "monthly" ? monthly : total;
  const ratio = active.total / MEMBERSHIP_PRICE_USD;
  const pct = Math.round(Math.max(0, Math.min(ratio, 1)) * 100);
  const big = Math.round(Math.min(92, Math.max(60, width * 0.21)));

  async function share() {
    if (sharing) return;
    setSharing(true);
    try {
      await shareServerImage("/api/app/driver/share-card", "rideperks-ahorro.png", "Mi ahorro con RidePerks");
    } catch (e) {
      Alert.alert("No pudimos crear la imagen", e instanceof Error ? e.message : "Intenta nuevamente.");
    } finally {
      setSharing(false);
    }
  }

  const tiles = [
    { label: active.count === 1 ? "Beneficio" : "Beneficios", value: String(active.count) },
    ...(points === null ? [] : [{ label: points === 1 ? "Punto" : "Puntos", value: points.toLocaleString("es-PA") }]),
    { label: tab === "monthly" ? "Meta del mes" : "Membresía", value: pct + "%", bar: pct },
  ];

  return (
    <View style={{ paddingTop: insets.top + 10, paddingBottom: 30 }}>
      <Silk variant="hero" />
      <View style={{ width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 20 }}>
        {/* Greeting */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <PressScale
            onPress={() => router.navigate("/account")}
            accessibilityRole="button"
            accessibilityLabel="Tu cuenta"
          >
            <Glass tone="onColor" interactive style={{ width: 46, height: 46, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: font.semibold, fontSize: 15, letterSpacing: 0.3, color: WHITE }}>
                {initials(name)}
              </Text>
            </Glass>
          </PressScale>
          <View style={{ flexShrink: 1 }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 18.4, letterSpacing: -0.37, color: WHITE }}>
              Hola, {firstName(name)}
            </Text>
            <Text style={{ fontFamily: font.regular, fontSize: 14, color: SOFT }}>{today}</Text>
          </View>
          <PressScale
            onPress={() => router.push("/notifications")}
            accessibilityRole="button"
            accessibilityLabel={unread ? "Notificaciones, " + unread + (unread === 1 ? " nueva" : " nuevas") : "Notificaciones"}
            style={{ marginLeft: "auto" }}
          >
            <Glass tone="onColor" interactive style={{ width: 46, height: 46, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
              <Bell size={20} color={WHITE} />
            </Glass>
            {unread > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  minWidth: 20,
                  height: 20,
                  paddingHorizontal: 5,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: WHITE,
                }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 13, color: "#0058b8" }}>
                  {unread > 9 ? "9+" : unread}
                </Text>
              </View>
            )}
          </PressScale>
        </View>

        {/* Period */}
        <View style={{ alignItems: "center", marginTop: 30 }}>
          <Glass tone="onColor" style={{ borderRadius: 999 }}>
            <View accessibilityRole="tablist" accessibilityLabel="Periodo" style={{ flexDirection: "row", padding: 4, gap: 2 }}>
              {(
                [
                  { id: "monthly", label: "Este mes" },
                  { id: "total", label: "Total" },
                ] as const
              ).map((o) => {
                const selected = o.id === tab;
                return (
                  <PressScale
                    key={o.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      if (!selected) void Haptics.selectionAsync();
                      setTab(o.id);
                    }}
                    style={{
                      minHeight: 34,
                      paddingHorizontal: 18,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected ? WHITE : "transparent",
                    }}
                  >
                    <Text style={{ fontFamily: font.medium, fontSize: 14, color: selected ? "#0b1220" : WHITE }}>
                      {o.label}
                    </Text>
                  </PressScale>
                );
              })}
            </View>
          </Glass>
        </View>

        {/* The number */}
        <View accessibilityLabel={"Ahorraste " + money(active.total)} style={{ alignItems: "center", marginTop: 22 }}>
          <Text style={{ fontFamily: font.regular, fontSize: 15, color: SOFT }}>
            {tab === "monthly" ? "Ahorraste este mes" : "Ahorraste en total"}
          </Text>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{
              marginTop: 2,
              fontFamily: font.semibold,
              fontSize: big,
              lineHeight: big * 1.08,
              letterSpacing: -big * 0.05,
              fontVariant: ["tabular-nums"],
              color: WHITE,
            }}
          >
            {money(active.total)}
          </Text>
        </View>

        {/* Tiles */}
        <View style={{ flexDirection: "row", gap: 10, marginTop: 26 }}>
          {tiles.map((t) => (
            <Glass key={t.label} style={{ flex: 1, borderRadius: 22, boxShadow: c.shadow }}>
              <View style={{ alignItems: "center", paddingVertical: 14, paddingHorizontal: 8, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13, color: c.muted }}>
                  {t.label}
                </Text>
                <Text style={{ fontFamily: font.semibold, fontSize: 22, letterSpacing: -0.5, color: c.text }}>{t.value}</Text>
                {"bar" in t && (
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel="Avance hacia el precio de la membresía"
                    accessibilityValue={{ min: 0, max: 100, now: t.bar }}
                    style={{ width: "70%", height: 4, marginTop: 4, borderRadius: 999, overflow: "hidden", backgroundColor: c.surface2 }}
                  >
                    <View style={{ width: (t.bar ?? 0) + "%", height: "100%", borderRadius: 999, backgroundColor: c.chartBar }} />
                  </View>
                )}
              </View>
            </Glass>
          ))}
        </View>

        <Text style={{ marginTop: 16, maxWidth: 290, alignSelf: "center", textAlign: "center", fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: c.muted }}>
          {ratio >= 1 ? (
            <>
              Tu membresía se pagó sola{" "}
              <Text style={{ fontFamily: font.semibold, color: c.text }}>{ratio.toFixed(1)}x</Text>.
            </>
          ) : (
            <>
              Te faltan <Text style={{ fontFamily: font.semibold, color: c.text }}>{money(MEMBERSHIP_PRICE_USD - active.total)}</Text>{" "}
              para que tu membresía se pague sola.
            </>
          )}
        </Text>

        {total.total > 0 && (
          <PressScale
            onPress={() => void share()}
            accessibilityRole="button"
            accessibilityLabel="Compartir mi ahorro"
            style={{
              alignSelf: "center",
              marginTop: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              minHeight: 44,
              paddingHorizontal: 18,
              borderRadius: 999,
              backgroundColor: c.accent,
            }}
          >
            <Share2 size={16} color={c.accentFg} />
            <Text style={{ fontFamily: font.semibold, fontSize: 14.5, color: c.accentFg }}>
              {sharing ? "Creando…" : "Compartir mi ahorro"}
            </Text>
          </PressScale>
        )}
      </View>
    </View>
  );
}
