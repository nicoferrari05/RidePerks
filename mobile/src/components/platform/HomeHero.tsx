import { Fragment, useState } from "react";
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
import { NumberTicker } from "@/components/beui/NumberTicker";
import { Silk } from "./Silk";

// Inicio's top: the landing's silk gradient edge to edge. Three groups with
// room between them: who you are (greeting), what you saved (the one big
// number, its payoff line and "Compartir"), and the details (one glass bar).
// It replaces the dark savings card (web: SavingsCard + DashboardView header).

type Savings = { total: number; count: number };

const WHITE = "#ffffff";
const SOFT = "rgba(255,255,255,0.94)";

export function HomeHero({
  name,
  today,
  unread,
  monthly,
  total,
  points,
  member = true,
}: {
  name: string;
  today: string;
  unread: number;
  monthly: Savings;
  total: Savings;
  points: number | null;
  /** False until they pay for the first time: there's no membership to talk about. */
  member?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<"monthly" | "total">("monthly");
  const [sharing, setSharing] = useState(false);
  const active = tab === "monthly" ? monthly : total;
  const ratio = active.total / MEMBERSHIP_PRICE_USD;
  const pct = Math.round(Math.max(0, Math.min(ratio, 1)) * 100);
  const big = Math.round(Math.min(76, Math.max(56, width * 0.17)));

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

  const stats: { label: string; value: string; bar?: number }[] = [
    { label: active.count === 1 ? "Beneficio" : "Beneficios", value: String(active.count) },
    ...(points === null ? [] : [{ label: points === 1 ? "Punto" : "Puntos", value: points.toLocaleString("es-PA") }]),
    { label: tab === "monthly" ? "Meta del mes" : "Membresía", value: pct + "%", bar: pct },
  ];

  return (
    <View style={{ paddingTop: insets.top + 14, paddingBottom: 8 }}>
      <Silk variant="hero" melt={0.74} />
      <View style={{ width: "100%", maxWidth: 760, alignSelf: "center", paddingHorizontal: 20 }}>
        {/* Greeting */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <PressScale onPress={() => router.navigate("/account")} accessibilityRole="button" accessibilityLabel="Tu cuenta">
            <Glass tone="onColor" interactive style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: font.semibold, fontSize: 14.5, letterSpacing: 0.3, color: WHITE }}>{initials(name)}</Text>
            </Glass>
          </PressScale>
          <View style={{ flexShrink: 1 }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 17.5, letterSpacing: -0.35, color: WHITE }}>
              Hola, {firstName(name)}
            </Text>
            <Text style={{ fontFamily: font.regular, fontSize: 13.5, color: SOFT }}>{today.charAt(0).toUpperCase() + today.slice(1)}</Text>
          </View>
          <PressScale
            onPress={() => router.push("/notifications")}
            accessibilityRole="button"
            accessibilityLabel={unread ? "Notificaciones, " + unread + (unread === 1 ? " nueva" : " nuevas") : "Notificaciones"}
            style={{ marginLeft: "auto" }}
          >
            <Glass tone="onColor" interactive style={{ width: 44, height: 44, borderRadius: 999, alignItems: "center", justifyContent: "center" }}>
              <Bell size={19} color={WHITE} />
            </Glass>
            {unread > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  minWidth: 19,
                  height: 19,
                  paddingHorizontal: 5,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: WHITE,
                }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 13, color: "#0058b8" }}>{unread > 9 ? "9+" : unread}</Text>
              </View>
            )}
          </PressScale>
        </View>

        {/* What you saved */}
        <View style={{ alignItems: "center", marginTop: 40 }}>
          <Glass tone="onColor" style={{ borderRadius: 999 }}>
            <View accessibilityRole="tablist" accessibilityLabel="Periodo" style={{ flexDirection: "row", padding: 3 }}>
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
                      minHeight: 32,
                      paddingHorizontal: 16,
                      borderRadius: 999,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected ? WHITE : "transparent",
                    }}
                  >
                    <Text style={{ fontFamily: font.medium, fontSize: 13.5, color: selected ? "#0b1220" : WHITE }}>{o.label}</Text>
                  </PressScale>
                );
              })}
            </View>
          </Glass>

          <View accessibilityLabel={"Ahorraste " + money(active.total)} style={{ alignItems: "center", marginTop: 28 }}>
            <Text style={{ fontFamily: font.regular, fontSize: 14.5, color: SOFT }}>
              {tab === "monthly" ? "Ahorraste este mes" : "Ahorraste en total"}
            </Text>
            {/* beUI's Number (December 17, 2026): each digit rolls to its
                value, on opening and when Este mes / Total switches. */}
            <NumberTicker
              text={money(active.total)}
              accessibilityLabel={money(active.total)}
              containerStyle={{ marginTop: 4 }}
              style={{
                fontFamily: font.semibold,
                fontSize: money(active.total).length > 8 ? big * 0.82 : big,
                lineHeight: big * 1.1,
                letterSpacing: -big * 0.045,
                color: WHITE,
              }}
            />
          </View>

          {/* Always two lines tall, so switching Este mes / Total moves nothing. */}
          <Text
            numberOfLines={2}
            style={{ marginTop: 10, minHeight: 40, maxWidth: 280, textAlign: "center", fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: SOFT }}
          >
            {!member && active.total === 0 ? (
              "Aquí verás lo que ahorras\ncon tu membresía."
            ) : ratio >= 1 ? (
              <>
                Tu membresía se pagó sola <Text style={{ fontFamily: font.semibold, color: WHITE }}>{ratio.toFixed(1)}x</Text>.
              </>
            ) : (
              <>
                Te faltan <Text style={{ fontFamily: font.semibold, color: WHITE }}>{money(MEMBERSHIP_PRICE_USD - active.total)}</Text> para
                que tu membresía se pague sola.
              </>
            )}
          </Text>

          {total.total > 0 && (
            <PressScale
              onPress={() => void share()}
              accessibilityRole="button"
              accessibilityLabel="Compartir mi ahorro"
              style={{ marginTop: 18 }}
            >
              {/* White with ink: reads on any part of the gradient. */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 7,
                  minHeight: 38,
                  paddingHorizontal: 16,
                  borderRadius: 999,
                  backgroundColor: WHITE,
                  boxShadow: "0 8px 20px -10px rgba(0, 40, 100, 0.55)",
                }}
              >
                <Share2 size={15} color="#0b1220" />
                <Text style={{ fontFamily: font.semibold, fontSize: 13.5, color: "#0b1220" }}>{sharing ? "Creando…" : "Compartir"}</Text>
              </View>
            </PressScale>
          )}
        </View>

        {/* The details: one glass bar, not three blocks */}
        <Glass style={{ marginTop: 40, borderRadius: 24, boxShadow: c.shadow }}>
          <View style={{ flexDirection: "row", alignItems: "stretch", paddingVertical: 14 }}>
            {stats.map((s, i) => (
              <Fragment key={s.label}>
                {i > 0 && <View style={{ width: 1, marginVertical: 4, backgroundColor: c.line }} />}
                <View style={{ flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 6 }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 19, letterSpacing: -0.4, color: c.text }}>{s.value}</Text>
                  <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12.5, color: c.muted }}>
                    {s.label}
                  </Text>
                  {s.bar !== undefined && (
                    <View
                      accessibilityRole="progressbar"
                      accessibilityLabel="Avance hacia el precio de la membresía"
                      accessibilityValue={{ min: 0, max: 100, now: s.bar }}
                      style={{ width: 44, height: 3, marginTop: 4, borderRadius: 999, overflow: "hidden", backgroundColor: c.surface2 }}
                    >
                      <View style={{ width: s.bar + "%", height: "100%", borderRadius: 999, backgroundColor: c.chartBar }} />
                    </View>
                  )}
                </View>
              </Fragment>
            ))}
          </View>
        </Glass>
      </View>
    </View>
  );
}
