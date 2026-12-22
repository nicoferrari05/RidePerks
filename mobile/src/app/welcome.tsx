import { useEffect, useRef, useState } from "react";
import { BackHandler, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { BadgeCheck, Check, CreditCard, QrCode } from "lucide-react-native";
import { Notice } from "@/components/auth";
import { confetti } from "@/components/beui/Confetti";
import { CHECK_PATH, DrawnPath, SparkBurst } from "@/components/beui/primitives";
import { PaywallPitch, PaywallSheet, PLAN_PILL, PushAsk } from "@/components/after-signup";
import { ACCOUNT_BAND, BLUE, CHROME, INK, InkButton, MUTED, OnboardingScene, QuietButton, useJelly } from "@/components/onboarding";
import { firstCelebration, openAfterWelcome, rememberedEstimate, rememberPlan, type AfterWelcome } from "@/lib/after-welcome";
import { OnboardingCard, onboardingCardScale } from "@/components/onboarding-card";
import { api } from "@/lib/api";
import { firstName, platforms } from "@/lib/format";
import { pushAskable, pushLater, registerForPush } from "@/lib/push";
import { useSession } from "@/lib/session";
import { font } from "@/theme/tokens";

// Bienvenida (December 17, 2026): the onboarding's last screens. The account
// was the last step there, so this one celebrates it: the same blue hanging
// from the top, a check that draws itself with a ring of sparks, confetti in
// the brand's blues and a success haptic; then what comes next (verify,
// membership, the code), with "Verificar ahora" first. Shown once to a new
// driver (onboarded_at empty), before the tabs. Either button tells the
// server, so the web won't show its welcome either.
//
// December 18, 2026 (the user's request and references): two more screens
// on the same blue before the tabs. "Activa los avisos" (our own ask; only
// its button brings up the system prompt, which iOS shows once; iPhone
// only, as push is) and the membership paywall (skipped when the account
// can't pay here: free access, payments off, Plan B on iOS, already paid).

const NEXT = [
  { icon: BadgeCheck, title: "Verifícate" },
  { icon: CreditCard, title: "Activa tu membresía" },
  { icon: QrCode, title: "Usa tu primer beneficio" },
];

type Phase = "welcome" | "push" | "paywall";

type MembershipInfo = {
  state: { status: string; lifetime: boolean };
  free: boolean;
  verified: boolean;
  payments_enabled: boolean;
  pay_in_app?: { ios: boolean; android: boolean };
  valid_until_label: string | null;
  renew_open: boolean;
};

export default function WelcomeScreen() {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { state, markOnboarded } = useSession();
  const small = height < 720;
  // Less blue on small phones, so the check never sits on it; on the rest,
  // room for their card with their name on it (December 22, 2026).
  const welcomeBand = height * (small ? 0.2 : 0.335);
  const jelly = useJelly(true, welcomeBand);
  const [phase, setPhase] = useState<Phase>("welcome");
  const [pending, setPending] = useState<"skip" | "verify" | "push" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const [membership, setMembership] = useState<MembershipInfo | null>(null);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [askPush, setAskPush] = useState(false);
  const [annual, setAnnual] = useState(false);
  const [sheet, setSheet] = useState(0);
  const [push, setPush] = useState(0);
  const choice = useRef<AfterWelcome>(null);
  const name = state.status === "signedIn" ? firstName(state.profile.full_name) : "";
  const pop = useSharedValue(reduce ? 1 : 0);
  const draw = useSharedValue(reduce ? 1 : 0);

  // What the next screens need, while the driver looks at the welcome.
  useEffect(() => {
    api<MembershipInfo>("/api/app/driver/membership")
      .then(setMembership)
      .catch(() => {});
    void rememberedEstimate().then(setEstimate);
    // The web preview shows the screen too (it has no push of its own).
    void (Platform.OS === "web" ? Promise.resolve(true) : pushAskable()).then(setAskPush);
  }, []);

  // The moment: the check lands, draws, sparks; confetti from the top. Once
  // per account (firstCelebration): if this screen ever mounts again, the
  // check is simply there.
  const userId = state.status === "signedIn" ? state.profile.id : "";
  useEffect(() => {
    let live = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    void firstCelebration(userId).then((first) => {
      if (!live) return;
      if (!first) {
        pop.set(1);
        draw.set(1);
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (reduce) return;
      pop.set(withDelay(120, withSequence(withTiming(1.12, { duration: 220 }), withSpring(1, { stiffness: 260, damping: 14 }))));
      draw.set(withDelay(320, withTiming(1, { duration: 360 })));
      timers.push(setTimeout(() => setBurst(1), 380));
      timers.push(
        setTimeout(() => {
          confetti({ origin: { x: width / 2, y: height * 0.18 }, angle: 270, spread: 140, power: 0.7, count: 90 });
          confetti({ origin: { x: width * 0.15, y: height * 0.3 }, angle: 60, spread: 50, power: 1.1, count: 40 });
          confetti({ origin: { x: width * 0.85, y: height * 0.3 }, angle: 120, spread: 50, power: 1.1, count: 40 });
        }, 260),
      );
    });
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const badge = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value * 2), transform: [{ scale: pop.value }] }));

  const paywallOn = Boolean(
    membership &&
      membership.state.status === "enabled" &&
      !membership.state.lifetime &&
      !membership.free &&
      membership.payments_enabled &&
      membership.pay_in_app?.[Platform.OS as "ios" | "android"] !== false &&
      !membership.valid_until_label,
  );
  const canPayNow = Boolean(paywallOn && membership?.verified && membership.renew_open);

  // The paywall's blue ends at the middle of the plan switch.
  const contentBottom = insets.bottom + 14;
  const paywallBand = sheet ? height - contentBottom - sheet + PLAN_PILL / 2 : height * 0.56;
  // The notifications' blue comes down to just above their title.
  const pushBand = Math.max(insets.top + ACCOUNT_BAND, push ? height - contentBottom - push - 44 : 0);

  function go(next: Phase) {
    setError(null);
    setPhase(next);
    if (next === "push") jelly.reshape(pushBand);
    else if (next === "paywall") jelly.reshape(paywallBand);
  }

  // Once a screen is measured, the blue settles on it.
  useEffect(() => {
    if (phase === "paywall" && sheet) jelly.reshape(paywallBand);
    if (phase === "push" && push) jelly.reshape(pushBand);
    // Only when a measure changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, push]);

  /** Into the tabs; `next` opens Verificación or the payment there. */
  function done(next: AfterWelcome) {
    openAfterWelcome(next);
    markOnboarded();
  }

  function after(from: Phase) {
    if (from === "welcome" && askPush) return go("push");
    if (from !== "paywall" && paywallOn) return go("paywall");
    done(choice.current);
  }

  async function finish(next: "skip" | "verify") {
    if (pending) return;
    setPending(next);
    setError(null);
    try {
      await api("/api/app/driver/onboarding", { method: "POST" });
      choice.current = next === "verify" ? "verify" : null;
      setPending(null);
      after("welcome");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      setPending(null);
    }
  }

  async function allowPush() {
    if (pending) return;
    setPending("push");
    await registerForPush({ ask: true });
    setPending(null);
    after("push");
  }

  function laterPush() {
    pushLater();
    after("push");
  }

  function continuePaywall() {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    rememberPlan(annual ? "annual" : "monthly");
    done(canPayNow ? "pay" : "verify");
  }

  // Android's back button: "Ahora no" on the notifications, closes the paywall.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (phase === "push") laterPush();
      else if (phase === "paywall") done(choice.current);
      return true;
    });
    return () => sub.remove();
  });

  // The card takes the logo's place at the top (never two on a screen).
  const cardTop = insets.top + 14;
  const pitchTop = insets.top + CHROME + 4;
  const pitchBottom = paywallBand - PLAN_PILL / 2 - 18;

  return (
    <OnboardingScene
      jelly={jelly}
      light
      card={phase === "welcome" && onboardingCardScale(welcomeBand - 24 - cardTop, width) > 0}
      onClose={phase === "paywall" ? () => done(choice.current) : undefined}
      overlay={
        <>
          <OnboardingCard
            visible={phase === "welcome"}
            top={cardTop}
            bottom={welcomeBand - 24}
            name={(state.status === "signedIn" && state.profile.full_name) || "Tu nombre"}
            detail={(state.status === "signedIn" && platforms[state.profile.platform || ""]) || "Conductor RidePerks"}
            verified={membership?.verified ?? false}
            value="Por activar"
          />
          {phase === "paywall" ? (
            <PaywallPitch top={pitchTop} bottom={pitchBottom} estimate={estimate} small={small} />
          ) : null}
        </>
      }
    >
      {phase === "welcome" && (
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
      )}

      {phase === "push" && (
        <PushAsk
          small={small}
          pending={pending === "push"}
          onAllow={() => void allowPush()}
          onLater={laterPush}
          onMeasure={(h) => setPush((old) => (Math.abs(old - h) > 1 ? h : old))}
        />
      )}

      {phase === "paywall" && (
        <PaywallSheet
          annual={annual}
          onAnnual={setAnnual}
          canPayNow={canPayNow}
          small={small}
          onContinue={continuePaywall}
          onMeasure={(h) => setSheet((old) => (Math.abs(old - h) > 1 ? h : old))}
        />
      )}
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
