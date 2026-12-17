import { useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { BadgeCheck, Check, CreditCard, QrCode } from "lucide-react-native";
import { Notice } from "@/components/auth";
import { confetti } from "@/components/beui/Confetti";
import { CHECK_PATH, DrawnPath, SparkBurst } from "@/components/beui/primitives";
import { BLUE, INK, InkButton, MUTED, OnboardingScene, QuietButton, useJelly } from "@/components/onboarding";
import { openAfterWelcome } from "@/lib/after-welcome";
import { api } from "@/lib/api";
import { firstName } from "@/lib/format";
import { useSession } from "@/lib/session";
import { font } from "@/theme/tokens";

// Bienvenida (December 17, 2026): the onboarding's last screen. The account
// was the last step there, so this one celebrates it: the same blue hanging
// from the top, a check that draws itself with a ring of sparks, confetti in
// the brand's blues and a success haptic; then what comes next (verify,
// membership, the code), with "Verificar ahora" first. Shown once to a new
// driver (onboarded_at empty), before the tabs. Either button tells the
// server, so the web won't show its welcome either.

const NEXT = [
  { icon: BadgeCheck, title: "Verifícate" },
  { icon: CreditCard, title: "Activa tu membresía" },
  { icon: QrCode, title: "Usa tu primer beneficio" },
];

export default function WelcomeScreen() {
  const { height, width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const { state, markOnboarded } = useSession();
  // Less blue on small phones, so the check never sits on it.
  const jelly = useJelly(true, height * (height < 720 ? 0.2 : 0.3));
  const [pending, setPending] = useState<"skip" | "verify" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const name = state.status === "signedIn" ? firstName(state.profile.full_name) : "";
  const pop = useSharedValue(reduce ? 1 : 0);
  const draw = useSharedValue(reduce ? 1 : 0);

  // The moment: the check lands, draws, sparks; confetti from the top.
  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (reduce) return;
    pop.set(withDelay(120, withSequence(withTiming(1.12, { duration: 220 }), withSpring(1, { stiffness: 260, damping: 14 }))));
    draw.set(withDelay(320, withTiming(1, { duration: 360 })));
    const sparks = setTimeout(() => setBurst(1), 380);
    const throwIt = setTimeout(() => {
      confetti({ origin: { x: width / 2, y: height * 0.18 }, angle: 270, spread: 140, power: 0.7, count: 90 });
      confetti({ origin: { x: width * 0.15, y: height * 0.3 }, angle: 60, spread: 50, power: 1.1, count: 40 });
      confetti({ origin: { x: width * 0.85, y: height * 0.3 }, angle: 120, spread: 50, power: 1.1, count: 40 });
    }, 260);
    return () => {
      clearTimeout(sparks);
      clearTimeout(throwIt);
    };
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const badge = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 2), transform: [{ scale: pop.value }] }));

  async function finish(next: "skip" | "verify") {
    if (pending) return;
    setPending(next);
    setError(null);
    try {
      await api("/api/app/driver/onboarding", { method: "POST" });
      // The session flips to onboarded and app/_layout.tsx swaps this
      // screen for the tabs, which then open Verificación if asked.
      openAfterWelcome(next === "verify" ? "verify" : null);
      markOnboarded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      setPending(null);
    }
  }

  return (
    <OnboardingScene jelly={jelly}>
      <View style={{ gap: 22 }}>
        <View style={{ gap: 14 }}>
          <View style={{ width: 64, height: 64 }}>
            <SparkBurst id={burst} color={BLUE} count={10} distance={50} ring ringSize={64} />
            <Animated.View style={[styles.badge, badge]}>
              <DrawnPath segments={CHECK_PATH} size={34} strokeWidth={2.8} color="#ffffff" progress={draw} />
            </Animated.View>
          </View>
          <Text accessibilityRole="header" style={styles.title}>
            {name ? "¡Bienvenido, " + name + "!" : "¡Bienvenido!"}
          </Text>
          <Text style={styles.text}>Tu cuenta está lista. Lo que sigue toma pocos minutos.</Text>
        </View>

        <View style={{ gap: 2 }}>
          <View style={styles.row} accessible accessibilityLabel="Crea tu cuenta, listo">
            <View style={styles.done}>
              <Check size={13} color="#ffffff" strokeWidth={3} />
            </View>
            <Text style={[styles.rowText, { color: INK }]}>Crea tu cuenta</Text>
          </View>
          {NEXT.map((r, i) => (
            <View key={r.title} style={styles.row}>
              <r.icon size={20} color={i === 0 ? BLUE : "#9aa1ad"} strokeWidth={1.9} />
              <Text style={[styles.rowText, i === 0 && { color: INK, fontFamily: font.semibold }]}>{r.title}</Text>
            </View>
          ))}
        </View>

        {error && <Notice>{error}</Notice>}
        <View style={{ gap: 4 }}>
          <InkButton label="Verificar ahora" pending={pending === "verify"} disabled={pending !== null} onPress={() => void finish("verify")} />
          <QuietButton label={pending === "skip" ? "Un momento…" : "Explorar primero"} onPress={() => void finish("skip")} />
        </View>
      </View>
    </OnboardingScene>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 32,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 12px 26px -10px rgba(0, 102, 204, 0.7)",
  },
  title: { fontFamily: font.semibold, fontSize: 32, lineHeight: 37, letterSpacing: -1, color: INK },
  text: { fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: MUTED },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 40 },
  rowText: { fontFamily: font.medium, fontSize: 16.5, color: "#9aa1ad" },
  done: { width: 20, height: 20, borderRadius: 10, backgroundColor: BLUE, alignItems: "center", justifyContent: "center" },
});
