import { useEffect, useState } from "react";
import { BackHandler, Dimensions, Keyboard, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { BadgeCheck, CreditCard, QrCode, UserRound } from "lucide-react-native";
import { Notice } from "@/components/auth";
import { ScenePrimary, SceneSecondary, SceneShade, SceneSweepTitle } from "@/components/auth-scene";
import { REVEAL_OUT, SWAP_IN } from "@/components/motion";
import { CheckBox } from "@/components/reacticx/CheckBox";
import { NumberTicker } from "@/components/beui/NumberTicker";
import { IOS_PASSWORD_RULES, PasswordStrength } from "@/components/PasswordStrength";
import {
  ACCOUNT_BAND,
  BLUE,
  ChoiceRow,
  INK,
  InkButton,
  MUTED,
  OnboardField,
  OnboardingScene,
  QuietButton,
  Stage,
  StepList,
  StepTitle,
  domeEdgeFor,
  useJelly,
  type StepRow,
} from "@/components/onboarding";
import { OnboardingCard, onboardingCardScale } from "@/components/onboarding-card";
import { passwordProblem, PASSWORD_MAX } from "@/lib/password-rules";
import { useSession } from "@/lib/session";
import { rememberEstimate } from "@/lib/after-welcome";
import { MEMBERSHIP_PRICE_USD, platforms } from "@/lib/format";
import { WEB_URL } from "@/lib/config";
import { font } from "@/theme/tokens";

// The driver's way in (December 17, 2026, the user's request: sign-up near
// the end, like the apps that convert best). First the start screen (the
// old sign-in start, its rotating words removed: the white stays empty);
// then two quick questions, a personal estimate (the "aha"), how it works
// in three rows, and the account last, one question per screen. A new
// account lands on the welcome screen (welcome.tsx), which celebrates it.
// Comercios keeps its own start (login.tsx). Short titles, no subtitles
// (the user, December 17, 2026).

type PlatformId = keyof typeof platforms;
const PLATFORM_OPTIONS = Object.entries(platforms).map(([id, label]) => ({ id: id as PlatformId, label }));

const ORDER = ["platform", "spend", "estimate", "how0", "how1", "how2", "name", "email", "password", "contact"] as const;
/** "code" (who invited you) opens from the WhatsApp step and returns there. */
type Step = "start" | "code" | (typeof ORDER)[number];
const ACCOUNT: Step[] = ["name", "email", "password", "contact", "code"];

/** The step a server message is about, or null to leave it where it is. */
function stepFor(message: string): Step | null {
  if (/invitación/i.test(message)) return "code";
  if (/correo|registrado/i.test(message)) return "email";
  if (/nombre/i.test(message)) return "name";
  if (/contraseña/i.test(message)) return "password";
  return null;
}

/** The estimate assumes the driver saves this share of what they spend.
 * Not taken from the catalog (the user chose on December 19, 2026 to keep
 * it), so the screen and the paywall say plainly it's an estimate. */
const SAVE_RATE = 0.1;
const SPEND = { min: 20, max: 300, step: 10, initial: 100 };

const openWeb = (path: string) => void WebBrowser.openBrowserAsync(WEB_URL + path);

function howRows(platform: PlatformId | ""): StepRow[] {
  const app = platform && platform !== "multiple" ? platforms[platform] : "la app donde manejas";
  return [
    { icon: BadgeCheck, title: "Verifícate", text: "Sube una captura de tu perfil en " + app + "." },
    { icon: CreditCard, title: "Activa tu membresía", text: "$" + MEMBERSHIP_PRICE_USD + " al mes con Yappy. Sin cargos automáticos." },
    { icon: QrCode, title: "Muestra tu código", text: "El comercio lo escanea y tu descuento queda aplicado." },
    { icon: UserRound, title: "Crea tu cuenta", text: "Gratis." },
  ];
}

export default function OnboardingScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ paso?: string }>();
  const { register, state } = useSession();
  const notice = state.status === "signedOut" ? state.notice : undefined;
  const noticeTone = state.status === "signedOut" ? state.noticeTone : undefined;
  // Sized by the phone's screen, which the keyboard never changes.
  const screenH = Dimensions.get("screen").height;
  const small = screenH < 720;
  // iPhone X to 13 mini (812) and smaller: the strength meter is tall, so
  // there the password field asks the question itself.
  const short = screenH < 830;
  const band = (s: Step) => {
    // Small phones keep less blue so the field fits above the keyboard.
    if (ACCOUNT.includes(s)) return insets.top + (small ? ACCOUNT_BAND - 6 : ACCOUNT_BAND);
    const k = small ? 0.9 : 1;
    if (s === "estimate") return height * 0.5 * k;
    // Room on the blue for the driver's card (OnboardingCard); the five
    // apps are a tall list, so less there.
    if (s === "platform") return small ? height * 0.32 : Math.min(height * 0.45, height - 462);
    return height * (small ? 0.4 : 0.45);
  };
  const startAtQuestions = params.paso === "1";
  const [step, setStep] = useState<Step>(startAtQuestions ? "platform" : "start");
  const jelly = useJelly(startAtQuestions, band("platform"));

  const [platform, setPlatform] = useState<PlatformId | "">("");
  const [spend, setSpend] = useState(SPEND.initial);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [terms, setTerms] = useState(false);
  const [referral, setReferral] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** The first step's content, so its shade covers just that. */
  const [startHeight, setStartHeight] = useState(0);
  const [pending, setPending] = useState(false);

  const monthly = Math.round(((spend * 52) / 12) * SAVE_RATE);

  function go(next: Step) {
    setError(null);
    const from = step;
    if (!ACCOUNT.includes(next)) Keyboard.dismiss();
    setStep(next);
    if (from === "start" && next !== "start") jelly.raise(band(next));
    else if (next === "start") jelly.lower();
    else if (Math.abs(band(next) - band(from)) > 1) jelly.reshape(band(next));
  }

  function back() {
    if (step === "start") return;
    if (step === "code") return go("contact");
    const i = ORDER.indexOf(step);
    if (i <= 0) {
      if (startAtQuestions && router.canGoBack()) router.back();
      else go("start");
      return;
    }
    go(ORDER[i - 1]);
  }

  // Android's back button walks back through the steps.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step === "start") return false;
      back();
      return true;
    });
    return () => sub.remove();
  });

  function problem(s: Step) {
    if (s === "platform" && !platform) return "Elige una opción.";
    if (s === "name" && name.trim().length < 2) return "Escribe tu nombre completo.";
    if (s === "email" && !/^\S+@\S+\.\S+$/.test(email.trim())) return "Escribe un correo válido.";
    if (s === "password") return passwordProblem(password);
    if (s === "contact") {
      if (!/^\+?[0-9 ()-]{8,20}$/.test(phone.trim())) return "Escribe tu WhatsApp con el código de país.";
      if (!terms) return "Acepta los términos para continuar.";
    }
    return null;
  }

  function next() {
    if (step === "start") return go("platform");
    if (step === "code") return go("contact");
    const local = problem(step);
    if (local) {
      setError(local);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const i = ORDER.indexOf(step);
    if (i < ORDER.length - 1) go(ORDER[i + 1]);
    else void submit();
  }

  async function submit() {
    if (pending) return;
    Keyboard.dismiss();
    setPending(true);
    setError(null);
    try {
      const message = await register({
        audience: "driver",
        full_name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        platform: platform || "multiple",
        terms,
        referral_code: referral.trim(),
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // The paywall after the welcome repeats the driver's own estimate.
      rememberEstimate(monthly);
      // Signed in: the session swaps this screen for the welcome. If the
      // server only created the account, sign in from the login screen.
      if (message) router.replace({ pathname: "/login", params: { form: "1" } });
    } catch (e) {
      const message = e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.";
      // The server's answer shows on the step it talks about: "ya estás
      // registrado" under the WhatsApp left nothing to correct there.
      const where = stepFor(message);
      if (where) go(where);
      setError(message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPending(false);
    }
  }

  const group = [styles.group, small && { gap: 14 }];
  // The account steps sit above the keyboard: tighter, smaller titles.
  const tight = [styles.group, { gap: small ? 10 : 12 }];
  const index = step === "start" ? -1 : step === "code" ? ORDER.indexOf("contact") : ORDER.indexOf(step);
  const rows = howRows(platform);
  // The driver's card: its room on the blue, under the bar. It carries the
  // logo, so the scene's own steps aside.
  const cardStep = step === "platform" || step === "spend" || step.startsWith("how");
  const cardTop = insets.top + 66;
  const cardBottom = band(step === "platform" ? "platform" : "spend") - (small ? 18 : 28);
  const how = step === "how0" ? 0 : step === "how1" ? 1 : 2;
  // The three "how" steps share one view, so the list itself animates.
  const stageKey = step.startsWith("how") ? "how" : step;
  const clear = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setError(null);
  };

  return (
    <OnboardingScene
      jelly={jelly}
      card={cardStep && onboardingCardScale(cardBottom - cardTop, width) > 0}
      onBack={step === "start" ? undefined : back}
      steps={step === "start" ? undefined : { count: ORDER.length, index }}
      overlay={
        <>
          {step === "start" && startHeight > 0 ? (
            <Animated.View
              entering={SWAP_IN}
              exiting={REVEAL_OUT}
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: startHeight + insets.bottom + 14 + 44 }}
            >
              <SceneShade style={StyleSheet.absoluteFill} />
            </Animated.View>
          ) : null}
          <OnboardingCard
            visible={cardStep}
            top={cardTop}
            bottom={cardBottom}
            name="Tu nombre"
            detail={platform ? (platform === "multiple" ? "Conductor RidePerks" : platforms[platform]) : "Tu app"}
            // Each step does its part to the card: seal, membership, code.
            verified={step.startsWith("how")}
            active={step === "how1" || step === "how2"}
            turned={step === "how2"}
            value={step === "how1" || step === "how2" ? "Activa" : "Por activar"}
          />
          {step === "estimate" ? <EstimateFigure monthly={monthly} top={insets.top + 96} bottom={band("estimate")} /> : null}
        </>
      }
    >
      {step === "start" && (
        <Stage key="start">
          <View
            style={{ gap: 14 }}
            onLayout={(e) => {
              setStartHeight(e.nativeEvent.layout.height);
              jelly.setDome(domeEdgeFor(height, insets.bottom, e.nativeEvent.layout.height));
            }}
          >
            <SceneSweepTitle>Tu trabajo rinde más.</SceneSweepTitle>
            {notice && <Notice tone={noticeTone}>{notice}</Notice>}
            <View style={{ gap: 10, marginTop: 6 }}>
              <ScenePrimary label="Empezar" onPress={next} />
              <SceneSecondary label="Ya tengo cuenta" onPress={() => router.push({ pathname: "/login", params: { form: "1" } })} />
            </View>
          </View>
        </Stage>
      )}

      {step === "platform" && (
        <Stage key="platform" style={group}>
          <StepTitle title="¿En qué app manejas?" small={small} />
          <View style={{ gap: 10 }} accessibilityRole="radiogroup">
            {PLATFORM_OPTIONS.map((o) => (
              <ChoiceRow
                key={o.id}
                label={o.label}
                selected={platform === o.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPlatform(o.id);
                  setError(null);
                }}
              />
            ))}
          </View>
          <InkButton label="Continuar" disabled={!platform} onPress={next} />
        </Stage>
      )}

      {step === "spend" && (
        <Stage key="spend" style={group}>
          <StepTitle title="¿Cuánto gastas a la semana?" small={small} />
          <View style={{ alignItems: "center", gap: 14, paddingTop: 4 }}>
            <NumberTicker
              text={"$" + spend}
              style={styles.amount}
              duration={260}
              stagger={0}
              accessibilityLabel={"$" + spend + " a la semana"}
            />
            <SpendSlider value={spend} onChange={setSpend} />
          </View>
          <InkButton label="Continuar" onPress={next} />
        </Stage>
      )}

      {step === "estimate" && (
        <Stage key="estimate" style={group}>
          <StepTitle
            title={monthly >= MEMBERSHIP_PRICE_USD ? "Tu membresía se pagaría sola." : "Cada parada suma."}
            small={small}
          />
          <Text style={styles.fine}>
            Es un estimado: supone un 10 % de ahorro en lo que gastas y depende de dónde compres. La membresía
            cuesta ${MEMBERSHIP_PRICE_USD} al mes.
          </Text>
          <InkButton label="Ver cómo funciona" onPress={next} />
        </Stage>
      )}

      {stageKey === "how" && (
        <Stage key="how" style={group}>
          <StepList rows={rows} index={how} />
          <InkButton label="Siguiente" onPress={next} />
        </Stage>
      )}

      {step === "name" && (
        <Stage key="name" style={tight}>
          <StepTitle title="¿Cómo te llamas?" small />
          <OnboardField
            label="Nombre y apellido"
            placeholder="Nombre y apellido"
            value={name}
            onChangeText={clear(setName)}
            autoFocus
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            maxLength={100}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={next}
          />
          <FieldError text={error} />
          <InkButton label="Continuar" onPress={next} />
        </Stage>
      )}

      {step === "email" && (
        <Stage key="email" style={tight}>
          <StepTitle title="¿Cuál es tu correo?" small />
          <OnboardField
            label="Correo"
            placeholder="tu@correo.com"
            value={email}
            onChangeText={clear(setEmail)}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            inputMode="email"
            maxLength={254}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={next}
          />
          <FieldError text={error} />
          <InkButton label="Continuar" onPress={next} />
        </Stage>
      )}

      {step === "password" && (
        <Stage key="password" style={tight}>
          {/* The usual strength meter (PasswordStrength) is tall: on shorter
              phones the field asks the question itself, so it all fits above
              the keyboard. */}
          {short ? null : <StepTitle title="Crea una contraseña" small />}
          <View style={{ gap: 12 }}>
            <OnboardField
              label="Contraseña"
              placeholder={short ? "Crea una contraseña" : "Contraseña"}
              password
              value={password}
              onChangeText={clear(setPassword)}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              passwordRules={IOS_PASSWORD_RULES}
              maxLength={PASSWORD_MAX}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={next}
            />
            <PasswordStrength value={password} />
          </View>
          <FieldError text={error} />
          <InkButton label="Continuar" onPress={next} />
        </Stage>
      )}

      {step === "contact" && (
        <Stage key="contact" style={tight}>
          <StepTitle title="¿Cuál es tu WhatsApp?" small />
          {/* No returnKeyType: on a number pad React Native would add its own
              "Done" bar on top of the app's "Listo" one. */}
          <OnboardField
            label="WhatsApp"
            placeholder="+507 6000 0000"
            value={phone}
            onChangeText={clear(setPhone)}
            autoFocus
            autoComplete="tel"
            textContentType="telephoneNumber"
            keyboardType="phone-pad"
            inputMode="tel"
            maxLength={20}
          />
          <Terms
            checked={terms}
            onChange={(v) => {
              void Haptics.selectionAsync();
              setTerms(v);
              setError(null);
            }}
          />
          {error ? (
            <FieldError text={error} />
          ) : (
            <QuietButton
              label={referral ? "Te invitó: " + referral + " · Cambiar" : "¿Te invitó otro conductor?"}
              onPress={() => go("code")}
            />
          )}
          <InkButton label="Crear mi cuenta gratis" pending={pending} onPress={next} />
        </Stage>
      )}

      {step === "code" && (
        <Stage key="code" style={tight}>
          <StepTitle title="Código de invitación" small />
          <OnboardField
            label="Código de invitación"
            placeholder="Ej. ANA7Q2"
            value={referral}
            onChangeText={(v) => clear(setReferral)(v.toUpperCase())}
            autoFocus
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            returnKeyType="done"
            onSubmitEditing={next}
          />
          <FieldError text={error} />
          <InkButton label="Listo" onPress={next} />
        </Stage>
      )}
    </OnboardingScene>
  );
}

/** A problem with the field, in one red line (a box would push the button
 * under the keyboard). */
function FieldError({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text accessibilityRole="alert" style={styles.error}>
      {text}
    </Text>
  );
}

function Terms({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel="Acepto los términos de uso y la política de privacidad"
        onPress={() => onChange(!checked)}
        hitSlop={12}
        style={{ marginTop: 1 }}
      >
        <CheckBox checked={checked} size={24} color={BLUE} tickColor="#ffffff" borderColor="#c9ced8" />
      </Pressable>
      <Text style={styles.terms} onPress={() => onChange(!checked)} suppressHighlighting>
        Acepto los{" "}
        <Text style={styles.termsLink} onPress={() => openWeb("/terminos")} suppressHighlighting>
          términos
        </Text>{" "}
        y la{" "}
        <Text style={styles.termsLink} onPress={() => openWeb("/privacidad")} suppressHighlighting>
          política de privacidad
        </Text>
        .
      </Text>
    </View>
  );
}

/** The estimate's big number, white on the blue. */
function EstimateFigure({ monthly, top, bottom }: { monthly: number; top: number; bottom: number }) {
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withDelay(200, withTiming(1, { duration: 360 })));
  }, [shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateY: (1 - shown.get()) * 10 }] }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", left: 0, right: 0, top, height: Math.max(120, bottom - top - 30), alignItems: "center", justifyContent: "center" },
        style,
      ]}
    >
      <Text style={styles.estimateLabel}>Podrías ahorrar</Text>
      <NumberTicker
        text={"$" + monthly}
        style={styles.estimate}
        duration={1100}
        stagger={90}
        accessibilityLabel={"Podrías ahorrar $" + monthly + " al mes"}
      />
      <Text style={styles.estimateLabel}>al mes</Text>
    </Animated.View>
  );
}

const THUMB = 30;

/**
 * The weekly spend: the thumb follows the finger on the UI thread (no jumps
 * from step to step); the value moves in $10 steps with a tick each, and the
 * thumb settles on the step when let go.
 */
function SpendSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const reduce = useReducedMotion();
  const span = SPEND.max - SPEND.min;
  const width = useSharedValue(0);
  const f = useSharedValue((value - SPEND.min) / span);
  const last = useSharedValue(value);
  const grabbed = useSharedValue(0);

  const emit = (v: number) => {
    void Haptics.selectionAsync();
    onChange(v);
  };
  const moveTo = (x: number) => {
    "worklet";
    const w = width.get();
    if (!w) return;
    const frac = Math.min(1, Math.max(0, x / w));
    f.set(frac);
    const v = Math.round((SPEND.min + frac * span) / SPEND.step) * SPEND.step;
    if (v !== last.get()) {
      last.set(v);
      scheduleOnRN(emit, v);
    }
  };
  const pan = Gesture.Pan()
    .minDistance(0)
    .hitSlop({ vertical: 12 })
    .onBegin((e) => {
      grabbed.set(withTiming(1, { duration: 120 }));
      moveTo(e.x);
    })
    .onUpdate((e) => moveTo(e.x))
    .onFinalize(() => {
      grabbed.set(withTiming(0, { duration: 180 }));
      const snapped = (last.get() - SPEND.min) / span;
      f.set(reduce ? snapped : withSpring(snapped, { stiffness: 380, damping: 32 }));
    });

  // Slid, not stretched, so the fill keeps its round end.
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: (f.get() - 1) * width.get() }] }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: f.get() * width.get() - THUMB / 2 }, { scale: 1 + grabbed.get() * 0.12 }],
  }));

  const nudge = (d: number) => {
    const v = Math.min(SPEND.max, Math.max(SPEND.min, value + d));
    last.set(v);
    f.set(withTiming((v - SPEND.min) / span, { duration: 160 }));
    onChange(v);
  };

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Gasto semanal"
        accessibilityValue={{ min: SPEND.min, max: SPEND.max, now: value, text: "$" + value }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? SPEND.step : -SPEND.step)}
        onLayout={(e) => width.set(e.nativeEvent.layout.width)}
        style={styles.slider}
      >
        <View style={styles.sliderTrack}>
          <Animated.View style={[styles.sliderFill, fill]} />
        </View>
        <Animated.View style={[styles.sliderThumb, thumb]} />
        <View style={styles.sliderScale} pointerEvents="none">
          <Text style={styles.scale}>${SPEND.min}</Text>
          <Text style={styles.scale}>${SPEND.max}+</Text>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  group: { gap: 18 },
  amount: { fontFamily: font.semibold, fontSize: 64, lineHeight: 72, letterSpacing: -2.4, color: INK },
  scale: { fontFamily: font.regular, fontSize: 12.5, color: MUTED },
  fine: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: MUTED, marginTop: -8 },
  error: { fontFamily: font.medium, fontSize: 14, lineHeight: 19, color: "#c0360f", marginTop: -8 },
  estimateLabel: { fontFamily: font.medium, fontSize: 17, color: "rgba(255, 255, 255, 0.86)" },
  estimate: { fontFamily: font.semibold, fontSize: 88, lineHeight: 98, letterSpacing: -3.6, color: "#ffffff" },
  terms: { flex: 1, fontFamily: font.regular, fontSize: 14.5, lineHeight: 21, color: MUTED },
  termsLink: { fontFamily: font.semibold, color: INK, textDecorationLine: "underline" },
  slider: { width: "100%", height: 64, justifyContent: "flex-start", paddingTop: 11 },
  sliderTrack: { height: 8, marginTop: 0, borderRadius: 999, overflow: "hidden", backgroundColor: "#e7ebf2" },
  sliderFill: { width: "100%", height: "100%", borderRadius: 999, backgroundColor: BLUE },
  sliderThumb: {
    position: "absolute",
    left: 0,
    top: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "rgba(11, 18, 32, 0.08)",
    boxShadow: "0 4px 12px rgba(0, 38, 92, 0.22)",
  },
  sliderScale: { position: "absolute", left: 0, right: 0, top: 40, flexDirection: "row", justifyContent: "space-between" },
});
