import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion } from "react-native-reanimated";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { Check } from "lucide-react-native";
import { NumberTicker } from "@/components/beui/NumberTicker";
import { NativeSwitch } from "@/components/platform/NativeSwitch";
import { BLUE, INK, InkButton, MUTED, QuietButton, Stage, StepTitle } from "@/components/onboarding";
import { WEB_URL } from "@/lib/config";
import { font } from "@/theme/tokens";

// The two screens after the welcome (December 18, 2026, the user's request
// and references): our own ask for notifications, then the membership
// paywall. Both sit on the onboarding's blue, which reshapes between them
// like the rest of the onboarding.

const ICON = require("../../assets/images/icon.png");
const FAINT = "#9aa1ad";
const native = Platform.OS !== "web";

/* ------------------------------------------------------------------ */
/* Activa los avisos                                                   */
/* ------------------------------------------------------------------ */

/** Real notifications the app sends, as they show on the lock screen. */
const SAMPLES = [
  { title: "Beneficio confirmado", text: "Ahorraste $5.00 en tu lavado.", when: "ahora" },
  { title: "Tu cuenta está verificada", text: "Ya puedes activar tu membresía.", when: "2 h" },
  { title: "Tu membresía vence mañana", text: "Renueva con Yappy en dos toques.", when: "1 d" },
];
const CARD_H = 68;
const CARD_GAP = 10;
const CARDS_TOP = 58;

/**
 * Before the system prompt, which iOS shows once: what the driver gets
 * from the notifications, shown as the notifications themselves. Only
 * "Activar avisos" brings up the system prompt.
 */
export function PushAsk({
  small,
  pending,
  onAllow,
  onLater,
  onMeasure,
}: {
  small: boolean;
  pending: boolean;
  onAllow: () => void;
  onLater: () => void;
  /** Its height, so the blue can come down to just above the title. */
  onMeasure: (height: number) => void;
}) {
  return (
    <Stage key="push">
      <View style={{ gap: small ? 14 : 20 }} onLayout={(e) => onMeasure(e.nativeEvent.layout.height)}>
        <View style={{ gap: 8 }}>
          <StepTitle title="Activa los avisos" small={small} />
          <Text style={styles.lead}>Solo lo importante: tus beneficios, tu cuenta y tu membresía.</Text>
        </View>
        <NotificationPreview count={small ? 2 : 3} />
        <View style={{ gap: 2 }}>
          <InkButton label="Activar avisos" pending={pending} onPress={onAllow} />
          <QuietButton label="Ahora no" onPress={onLater} />
        </View>
      </View>
    </Stage>
  );
}

/** An outlined phone with the notifications arriving on it, one by one. */
function NotificationPreview({ count }: { count: number }) {
  const reduce = useReducedMotion();
  const height = CARDS_TOP + count * (CARD_H + CARD_GAP) + 6;
  return (
    <View
      style={{ height, marginHorizontal: -4, overflow: "hidden", paddingHorizontal: 4 }}
      accessible
      accessibilityLabel={"Ejemplos de avisos: " + SAMPLES.slice(0, count).map((s) => s.title).join(", ")}
    >
      <View style={styles.phone} pointerEvents="none">
        <View style={styles.island} />
      </View>
      <LinearGradient
        colors={["rgba(255,255,255,0)", "#ffffff"]}
        style={[styles.phoneFade, { top: height - 70 }]}
        pointerEvents="none"
      />
      {SAMPLES.slice(0, count).map((s, i) => (
        <Animated.View
          key={s.title}
          entering={
            native && !reduce
              ? FadeInDown.delay(260 + i * 220)
                  .springify()
                  .damping(16)
                  .stiffness(170)
              : undefined
          }
          style={[styles.card, { top: CARDS_TOP + i * (CARD_H + CARD_GAP) }]}
        >
          <Image source={ICON} style={styles.cardIcon} contentFit="cover" />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {s.title}
              </Text>
              <Text style={styles.cardWhen}>{s.when}</Text>
            </View>
            <Text style={styles.cardText} numberOfLines={1}>
              {s.text}
            </Text>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Paywall                                                             */
/* ------------------------------------------------------------------ */

const MONTHLY = 15;
const ANNUAL = 150;
/** 12 months at $15 against $150 at once. */
const ANNUAL_SAVES = Math.round((1 - ANNUAL / (MONTHLY * 12)) * 100);

const POINTS = [
  "Descuentos en comercios aliados",
  "Tu código listo en segundos",
  "Tu ahorro exacto en Actividad",
  "Sin cargos automáticos",
];

/**
 * The pitch on the blue: title, the driver's own estimate from the
 * onboarding, and what the membership gives, as glass pills. As many pills
 * as the blue has room for.
 */
export function PaywallPitch({
  top,
  bottom,
  estimate,
  small,
}: {
  top: number;
  /** Where the blue's content must end (points from the top). */
  bottom: number;
  estimate: number | null;
  small: boolean;
}) {
  const reduce = useReducedMotion();
  const room = bottom - top;
  const points = room >= 380 ? 4 : room >= 320 ? 3 : 2;
  const enter = (i: number) =>
    native && !reduce ? FadeInDown.delay(180 + i * 70).duration(420) : undefined;
  return (
    <View pointerEvents="none" style={[styles.pitch, { top, height: Math.max(0, room) }]}>
      <Animated.Text entering={enter(0)} accessibilityRole="header" style={[styles.pitchTitle, small && styles.pitchTitleSmall]}>
        Ahorra en cada parada.
      </Animated.Text>
      <Animated.Text entering={enter(1)} style={styles.pitchLead}>
        {estimate
          ? "Con lo que gastas, podrías ahorrar unos $" + estimate + " al mes (estimado)."
          : "Descuentos en los comercios donde paras cada día."}
      </Animated.Text>
      <View style={{ gap: 8, marginTop: small ? 14 : 22, alignItems: "center" }}>
        {POINTS.slice(0, points).map((p, i) => (
          <Animated.View key={p} entering={enter(2 + i)} style={styles.point}>
            <Check size={15} color="#ffffff" strokeWidth={2.6} />
            <Text style={styles.pointText}>{p}</Text>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

/**
 * The white part: the plan switch sitting on the blue's edge, the price,
 * the button and the legal links. An account that isn't verified yet can't
 * pay (the server's rule), so its button leads to Verificación and the
 * plan waits for later.
 */
export function PaywallSheet({
  annual,
  onAnnual,
  canPayNow,
  small,
  onContinue,
  onMeasure,
}: {
  annual: boolean;
  onAnnual: (v: boolean) => void;
  canPayNow: boolean;
  small: boolean;
  onContinue: () => void;
  /** The sheet's height, so the blue can end at the switch's middle. */
  onMeasure: (height: number) => void;
}) {
  const price = annual ? "$" + (ANNUAL / 12).toFixed(2) : "$" + MONTHLY;
  const toggle = (v: boolean) => {
    void Haptics.selectionAsync();
    onAnnual(v);
  };
  return (
    <Stage key="paywall">
      <View style={{ gap: small ? 12 : 16 }} onLayout={(e) => onMeasure(e.nativeEvent.layout.height)}>
        <Pressable
          onPress={() => toggle(!annual)}
          accessibilityRole="switch"
          accessibilityState={{ checked: annual }}
          accessibilityLabel={"Plan anual, ahorras " + ANNUAL_SAVES + "%"}
          style={styles.plan}
        >
          <Text style={styles.planText}>Plan anual</Text>
          <View style={styles.save}>
            <Text style={styles.saveText}>Ahorra {ANNUAL_SAVES}%</Text>
          </View>
          <View style={{ flex: 1 }} />
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <NativeSwitch value={annual} onChange={toggle} label="Plan anual" tint={BLUE} />
          </View>
        </Pressable>

        <View style={{ alignItems: "center", gap: 2, paddingTop: small ? 0 : 4 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
            <NumberTicker
              text={price}
              style={[styles.price, small && { fontSize: 44, lineHeight: 52 }]}
              duration={420}
              stagger={40}
              accessibilityLabel={price + " al mes"}
            />
            <Text style={styles.per}>/mes</Text>
          </View>
          <Text style={styles.note}>
            {annual ? "$" + ANNUAL + " al año, en un solo pago." : "Mes a mes. Sin cargos automáticos."}
            {canPayNow ? "" : " Pagas con Yappy cuando aprobemos tu perfil."}
          </Text>
        </View>

        <InkButton label={canPayNow ? "Pagar con Yappy" : "Verificarme y activar"} onPress={onContinue} />

        <View style={{ flexDirection: "row", gap: 10 }}>
          <LegalLink label="Términos" path="/terminos" />
          <LegalLink label="Privacidad" path="/privacidad" />
        </View>
      </View>
    </Stage>
  );
}

function LegalLink({ label, path }: { label: string; path: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void WebBrowser.openBrowserAsync(WEB_URL + path)}
      style={({ pressed }) => [styles.legal, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={styles.legalText}>{label}</Text>
    </Pressable>
  );
}

/** The switch's pill is this tall; the blue ends at its middle. */
export const PLAN_PILL = 60;

const styles = StyleSheet.create({
  lead: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: MUTED },
  phone: {
    position: "absolute",
    top: 0,
    alignSelf: "center",
    width: "70%",
    height: 420,
    borderRadius: 52,
    borderWidth: 9,
    borderColor: "#eef0f4",
    backgroundColor: "#fafbfc",
    alignItems: "center",
  },
  island: { marginTop: 12, width: 92, height: 26, borderRadius: 13, backgroundColor: "#eef0f4" },
  phoneFade: { position: "absolute", left: 0, right: 0, height: 70 },
  card: {
    position: "absolute",
    left: 4,
    right: 4,
    height: CARD_H,
    borderRadius: 22,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "rgba(11, 18, 32, 0.05)",
    boxShadow: "0 12px 28px -14px rgba(11, 18, 32, 0.28)",
  },
  cardIcon: { width: 40, height: 40, borderRadius: 10 },
  cardTitle: { flexShrink: 1, fontFamily: font.semibold, fontSize: 15, color: INK },
  cardWhen: { marginLeft: "auto", fontFamily: font.regular, fontSize: 13, color: FAINT },
  cardText: { fontFamily: font.regular, fontSize: 14, color: MUTED },

  pitch: { position: "absolute", left: 0, right: 0, paddingHorizontal: 28, alignItems: "center", justifyContent: "center" },
  pitchTitle: {
    fontFamily: font.semibold,
    fontSize: 36,
    lineHeight: 41,
    letterSpacing: -1.3,
    color: "#ffffff",
    textAlign: "center",
  },
  pitchTitleSmall: { fontSize: 30, lineHeight: 35, letterSpacing: -1 },
  pitchLead: {
    marginTop: 10,
    maxWidth: 320,
    fontFamily: font.regular,
    fontSize: 16.5,
    lineHeight: 23,
    color: "rgba(255, 255, 255, 0.88)",
    textAlign: "center",
  },
  point: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
  },
  pointText: { fontFamily: font.medium, fontSize: 15, color: "#ffffff" },

  plan: {
    height: PLAN_PILL,
    borderRadius: 999,
    paddingLeft: 22,
    paddingRight: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "rgba(11, 18, 32, 0.06)",
    boxShadow: "0 14px 34px -14px rgba(0, 38, 92, 0.45)",
  },
  planText: { fontFamily: font.semibold, fontSize: 17, color: INK },
  save: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: "#e3f6ea" },
  saveText: { fontFamily: font.semibold, fontSize: 13, color: "#137a3a" },
  price: { fontFamily: font.semibold, fontSize: 52, lineHeight: 60, letterSpacing: -2, color: INK },
  per: { fontFamily: font.medium, fontSize: 17, color: MUTED },
  note: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: MUTED, textAlign: "center" },
  legal: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e3e6ec",
    alignItems: "center",
    justifyContent: "center",
  },
  legalText: { fontFamily: font.medium, fontSize: 14, color: MUTED },
});
