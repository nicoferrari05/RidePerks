import { useEffect, useRef, useState } from "react";
import { AppState, Platform, Text, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withTiming, Easing, ReduceMotion } from "react-native-reanimated";
import { router } from "expo-router";
import * as Brightness from "expo-brightness";
import { useKeepAwake } from "expo-keep-awake";
import { api, ApiError } from "@/lib/api";
import { invalidate } from "@/lib/use-api";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { EASE_OUT, SWAP_IN } from "@/components/motion";
import { QrMorph } from "@/components/reacticx/QrMorph";
import type { Reward } from "./Celebration";
import { Button, CopyButton, H2, Message, Muted } from "./ui";

/** The timer and the spoken code arrive just after the QR has opened. */
const CODE_IN = FadeIn.duration(240).delay(180).easing(EASE_OUT);

// The one-time code a driver shows at the counter (components/platform/
// BenefitCode.tsx on the web): makes it as the screen opens, shows the QR
// and the six-letter fallback, counts down two minutes, and tells the screen
// when the counter confirms it (app/code/[id].tsx opens "Ahorraste").
// While the code is on screen the phone stays awake, at full brightness
// (#7: the cashier's scanner reads a bright screen faster), and the
// brightness goes back to what it was as soon as the code leaves the screen
// or the app goes to the background.

type Code = {
  token: string;
  short_code?: string;
  expires_at: string;
  /** Seconds left by the server's clock (missing from older servers). */
  expires_in?: number;
  /** When it ends by this phone's clock, whatever time the phone thinks it is. */
  deadline: number;
  status: string;
  tier?: string | null;
};

/** What the counter's confirmation brings. */
export type Confirmed = { amount: number | null; first: boolean; reward: Reward | null };

/** A code's whole life, for the bar that runs out. */
const LIFE_MS = 120000;

/** The counter may confirm in the last second: keep asking a little longer. */
const LATE_MS = 20000;

const deadlineOf = (code: { expires_at: string; expires_in?: number }) =>
  typeof code.expires_in === "number" ? Date.now() + code.expires_in * 1000 : new Date(code.expires_at).getTime();
const secondsTo = (deadline: number) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

function KeepAwake() {
  useKeepAwake();
  return null;
}

function FullBrightness() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    let previous: number | null = null;
    let raised = false;
    const raise = async () => {
      try {
        if (previous === null) previous = await Brightness.getBrightnessAsync();
        await Brightness.setBrightnessAsync(1);
        raised = true;
      } catch {
        /* Not allowed on this phone: the code still shows. */
      }
    };
    const restore = () => {
      if (!raised) return;
      raised = false;
      // Android only changed this app's window; iOS changed the screen
      // itself, so it gets its old level back.
      const done =
        Platform.OS === "android"
          ? Brightness.restoreSystemBrightnessAsync()
          : previous === null
            ? Promise.resolve()
            : Brightness.setBrightnessAsync(previous);
      done.catch(() => {});
    };
    void raise();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void raise();
      else restore();
    });
    return () => {
      sub.remove();
      restore();
    };
  }, []);
  return null;
}

/** The time left as a bar that runs out under the QR, blue and then red in
 * the last twenty seconds. It slides inside its track: only transform moves. */
function TimeBar({ deadline, width, late }: { deadline: number; width: number; late: boolean }) {
  const { c } = useTheme();
  const left = useSharedValue(1);
  useEffect(() => {
    const ms = Math.max(0, deadline - Date.now());
    left.set(Math.min(1, ms / LIFE_MS));
    // It tells the time, so it runs with reduced motion too.
    left.set(withTiming(0, { duration: ms, easing: Easing.linear, reduceMotion: ReduceMotion.Never }));
  }, [deadline, left]);
  const run = useAnimatedStyle(() => ({ transform: [{ translateX: (left.get() - 1) * width }] }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height: 5, borderRadius: 999, overflow: "hidden", backgroundColor: c.surface2 }}
    >
      <Animated.View style={[{ width, height: 5, borderRadius: 999, backgroundColor: late ? c.danger : c.chartBar }, run]} />
    </View>
  );
}

export function BenefitCode({
  benefitId,
  verified,
  inReview = false,
  atHome = false,
  maxQr,
  onConfirmed,
}: {
  benefitId: string;
  verified: boolean;
  /** Already sent their data: they wait, there is nothing to do. */
  inReview?: boolean;
  /** The business goes to the driver: there is no counter to be at. */
  atHome?: boolean;
  /** The QR's side, as big as the screen allows. */
  maxQr: number;
  onConfirmed: (result: Confirmed) => void;
}) {
  const { c } = useTheme();
  const [code, setCode] = useState<Code | null>(null);
  const [busy, setBusy] = useState(verified);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [needsMembership, setNeedsMembership] = useState(false);

  useEffect(() => {
    if (!code) return;
    const tick = () => setSeconds(secondsTo(code.deadline));
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [code]);

  useEffect(() => {
    if (!code || code.status === "used") return;
    const poll = async () => {
      if (AppState.currentState !== "active" || code.deadline + LATE_MS <= Date.now()) return;
      try {
        const data = await api<{
          status: string;
          use?: { id: string; savings_amount: number | null };
          first_use?: boolean;
          reward?: Reward | null;
        }>("/api/app/driver/codes/" + code.token);
        if (data.status === "used") {
          setCode((current) => (current ? { ...current, status: "used" } : current));
          setError("");
          for (const screen of ["home", "history", "account", "rewards"]) invalidate("/api/app/driver/" + screen);
          onConfirmed({
            amount: data.use?.savings_amount ?? null,
            first: Boolean(data.first_use),
            reward: data.reward ?? null,
          });
        }
      } catch {
        /* A temporary network failure does not invalidate the QR. */
      }
    };
    const timer = setInterval(poll, 2500);
    return () => clearInterval(timer);
  }, [code, onConfirmed]);

  const started = useRef(false);
  useEffect(() => {
    if (!verified || started.current) return;
    started.current = true;
    void generate();
    // generate() only reads benefitId, which is fixed for this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verified]);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const next = await api<Omit<Code, "deadline">>("/api/app/driver/codes", {
        method: "POST",
        body: { benefit_id: benefitId },
      });
      const deadline = deadlineOf(next);
      setSeconds(secondsTo(deadline));
      setCode({ ...next, deadline });
    } catch (e) {
      // 402: no active membership. Offer to pay right here instead of a
      // bare error (December 18, 2026, the user's request).
      if (e instanceof ApiError && e.status === 402) {
        // An expired code still on screen would hide the offer.
        setCode(null);
        setNeedsMembership(true);
      }
      else setError(e instanceof Error ? e.message : "No pudimos generar el código.");
    } finally {
      setBusy(false);
    }
  }

  const box = { alignItems: "center" as const, gap: 16 };
  const center = { textAlign: "center" as const };

  if (!verified)
    return (
      <View style={box}>
        <H2 style={center}>{inReview ? "Estamos revisando tu perfil" : "Verifica tu cuenta para usarlo"}</H2>
        <Muted style={center}>
          {inReview
            ? "Te avisamos apenas esté listo. Mientras tanto puedes explorar los beneficios."
            : "Mientras revisamos tu perfil puedes explorar los beneficios."}
        </Muted>
        <Button
          label={inReview ? "Ver estado" : "Verificar mi cuenta"}
          onPress={() => router.replace("/settings/verify")}
          style={{ alignSelf: "stretch" }}
        />
      </View>
    );

  if (needsMembership && !code)
    return (
      <View style={box}>
        <H2 style={center}>Activa tu membresía para usarlo</H2>
        <Muted style={center}>$15 al mes, o $150 por un año. Pagas con Yappy y lo usas al momento.</Muted>
        <Button
          label="Activar membresía"
          onPress={() => router.replace("/settings/membership?pagar=1")}
          style={{ alignSelf: "stretch" }}
        />
      </View>
    );

  // Trying again can't work until next month: say so and lead somewhere.
  if (error && !code && /límite de usos de este mes/i.test(error))
    return (
      <View style={box}>
        <H2 style={center}>Ya lo usaste todo este mes</H2>
        <Muted style={center}>Este beneficio tiene un máximo de usos por mes. Vuelve a estar disponible el día 1.</Muted>
        <Button
          label="Ver otros beneficios"
          onPress={() => router.dismissTo("/benefits")}
          style={{ alignSelf: "stretch" }}
        />
      </View>
    );

  const used = code?.status === "used";
  const showing = Boolean(code && !used && seconds > 0);
  const qrSize = Math.round(Math.max(170, Math.min(300, maxQr)));
  const shortCode = code?.short_code || code?.token || "";
  const late = seconds <= 20;

  return (
    <View style={box} accessibilityLiveRegion="polite">
      {showing && Platform.OS !== "web" ? <KeepAwake /> : null}
      {showing ? <FullBrightness /> : null}
      <Animated.View key={showing || used ? "show" : code ? "expired" : "ask"} entering={SWAP_IN} style={{ gap: 4 }}>
        <Text style={{ textAlign: "center", fontFamily: font.medium, fontSize: 17, lineHeight: 24, color: c.text }}>
          {showing || used
            ? atHome
              ? "Muéstralo a quien te atiende"
              : "Muéstralo en la caja"
            : code
              ? "Tu código venció"
              : busy
                ? "Creando tu código"
                : "Tu código dura dos minutos"}
        </Text>
        {code && !showing && !used ? <Muted style={center}>Genera uno nuevo cuando te atiendan.</Muted> : null}
      </Animated.View>
      <View style={{ alignSelf: "stretch", borderRadius: 24 }}>
        <QrMorph
          // The QR stays while "Ahorraste" opens over it.
          value={(showing || used) && code ? code.token : null}
          size={qrSize}
          label={code ? "Generar nuevo código" : busy ? "Un momento…" : "Generar mi código"}
          busy={busy}
          onPress={generate}
        />
      </View>
      {(showing || used) && code ? (
        <Animated.View entering={CODE_IN} style={{ alignItems: "center", gap: 14, alignSelf: "stretch" }}>
          <TimeBar deadline={code.deadline} width={qrSize + 32} late={late} />
          <Text
            style={{ fontFamily: font.regular, fontSize: 15, color: late ? c.dangerFg : c.muted, fontVariant: ["tabular-nums"] }}
          >
            Vence en{" "}
            <Text style={{ fontFamily: font.semibold, color: late ? c.dangerFg : c.text }}>
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            </Text>
          </Text>
          <View style={{ alignItems: "center", gap: 2, marginTop: 4 }}>
            <Text style={{ fontFamily: font.regular, fontSize: 14, color: c.muted }}>Si no lo pueden escanear, dicta</Text>
            <Text
              selectable
              accessibilityLabel={shortCode.split("").join(" ")}
              style={{ fontFamily: "JetBrainsMono_600SemiBold", fontSize: 30, letterSpacing: 5.4, marginLeft: 5.4, color: c.text }}
            >
              {shortCode}
            </Text>
            <CopyButton text={shortCode} label="Copiar código" copiedLabel="Código copiado" variant="ghost" />
          </View>
        </Animated.View>
      ) : null}
      {error ? (
        <View style={{ alignSelf: "stretch" }}>
          <Message kind="error">{error}</Message>
        </View>
      ) : null}
    </View>
  );
}
