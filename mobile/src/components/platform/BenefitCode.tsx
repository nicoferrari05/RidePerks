import { useEffect, useRef, useState } from "react";
import { AppState, Platform, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Brightness from "expo-brightness";
import { useKeepAwake } from "expo-keep-awake";
import { CheckCircle2, QrCode } from "lucide-react-native";
import { api, ApiError } from "@/lib/api";
import { invalidate } from "@/lib/use-api";
import { askForReviewOnce } from "@/lib/review";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { DONE_IN, EASE_OUT, SWAP_IN } from "@/components/motion";
import { QrMorph } from "@/components/reacticx/QrMorph";
import { Button, CopyButton, H2, Message, Muted } from "./ui";

/** The timer and the spoken code arrive just after the QR has opened. */
const CODE_IN = FadeIn.duration(240).delay(180).easing(EASE_OUT);

// The one-time code a driver shows at the counter (components/platform/
// BenefitCode.tsx on the web): generate, show the QR and the six-letter
// fallback, count down two minutes, and notice when the counter confirms it.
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
  /** Once confirmed: the use's saving. */
  use?: { id: string; savings_amount: number | null };
};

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

export function BenefitCode({
  benefitId,
  verified,
  autoStart = false,
}: {
  benefitId: string;
  verified: boolean;
  /** Generate the code right away (the app icon's "Mostrar mi código"). */
  autoStart?: boolean;
}) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [code, setCode] = useState<Code | null>(null);
  const [busy, setBusy] = useState(false);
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
        const data = await api<{ status: string; use?: Code["use"]; first_use?: boolean }>(
          "/api/app/driver/codes/" + code.token,
        );
        if (data.status === "used") {
          setCode((current) => (current ? { ...current, status: "used", use: data.use } : current));
          setError("");
          invalidate("/api/app/driver/home");
          invalidate("/api/app/driver/history");
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          // The first benefit ever: the store's rating prompt, once the
          // "Beneficio confirmado" has had a moment on screen.
          if (data.first_use) setTimeout(() => void askForReviewOnce(), 1800);
        }
      } catch {
        /* A temporary network failure does not invalidate the QR. */
      }
    };
    const timer = setInterval(poll, 4000);
    return () => clearInterval(timer);
  }, [code]);

  const started = useRef(false);
  useEffect(() => {
    if (!autoStart || !verified || started.current) return;
    started.current = true;
    void generate();
    // generate() only reads benefitId, which is fixed for this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, verified]);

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
      if (e instanceof ApiError && e.status === 402) setNeedsMembership(true);
      else setError(e instanceof Error ? e.message : "No pudimos generar el código.");
    } finally {
      setBusy(false);
    }
  }

  const box = {
    alignItems: "center" as const,
    gap: 14,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 28,
    backgroundColor: c.surface,
  };
  const center = { textAlign: "center" as const };

  if (!verified)
    return (
      <View style={box}>
        <QrCode size={32} color={c.text} />
        <H2 style={center}>Verifica tu cuenta para usarlo</H2>
        <Muted style={center}>Mientras revisamos tu perfil puedes explorar los beneficios.</Muted>
        <Button label="Verificar mi cuenta" onPress={() => router.push("/settings/verify")} style={{ alignSelf: "stretch" }} />
      </View>
    );

  if (needsMembership && !code)
    return (
      <View style={box}>
        <QrCode size={32} color={c.text} />
        <H2 style={center}>Activa tu membresía para usarlo</H2>
        <Muted style={center}>$15 al mes, o $150 por un año. Pagas con Yappy y lo usas al momento.</Muted>
        <Button
          label="Activar membresía"
          onPress={() => router.push("/settings/membership?pagar=1")}
          style={{ alignSelf: "stretch" }}
        />
      </View>
    );

  const showing = Boolean(code && code.status !== "used" && seconds > 0);
  // As big as the card allows (screen and card padding, white quiet zone).
  const qrSize = Math.max(180, Math.min(300, width - 112));
  const shortCode = code?.short_code || code?.token || "";

  return (
    <View style={box} accessibilityLiveRegion="polite">
      {code?.status === "used" ? (
        <Animated.View entering={DONE_IN} style={{ alignItems: "center", gap: 14, alignSelf: "stretch" }}>
          <CheckCircle2 size={48} color={c.greenText} />
          <H2 style={center}>Beneficio confirmado</H2>
          <Muted style={center}>
            {code.use?.savings_amount
              ? "Ahorraste $" + code.use.savings_amount.toFixed(2) + ". Ya está en tu actividad."
              : "El comercio lo registró en tu actividad."}
          </Muted>
          <Button
            label="Ver actividad"
            variant="secondary"
            onCard
            onPress={() => router.navigate("/history")}
            style={{ alignSelf: "stretch" }}
          />
        </Animated.View>
      ) : (
        <>
          {showing ? <KeepAwake /> : null}
          {showing ? <FullBrightness /> : null}
          <Animated.View key={showing ? "show" : code ? "expired" : "ask"} entering={SWAP_IN} style={{ gap: 6 }}>
            <H2 style={center}>
              {showing ? "Muéstralo en el comercio" : code ? "Tu código venció" : "¿Ya estás en el comercio?"}
            </H2>
            {showing ? null : (
              <Muted style={center}>
                {code
                  ? "Genera uno nuevo cuando te atiendan."
                  : "Genera tu código cuando te atiendan. Dura dos minutos y sirve una sola vez."}
              </Muted>
            )}
          </Animated.View>
          <QrMorph
            value={showing && code ? code.token : null}
            size={qrSize}
            label={code ? "Generar nuevo código" : "Generar mi código"}
            busy={busy}
            onPress={generate}
          />
          {showing ? (
            <Animated.View entering={CODE_IN} style={{ alignItems: "center", gap: 14, alignSelf: "stretch" }}>
              <Muted style={center}>
                Vence en{" "}
                <Text style={{ fontFamily: font.semibold, color: c.text, fontVariant: ["tabular-nums"] }}>
                  {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                </Text>
                . Si la cámara falla, dicta este código:
              </Muted>
              <Text
                selectable
                style={{ fontFamily: "JetBrainsMono_600SemiBold", fontSize: 32, letterSpacing: 5.8, color: c.text }}
              >
                {shortCode}
              </Text>
              <CopyButton text={shortCode} label="Copiar código" copiedLabel="Código copiado" variant="ghost" />
            </Animated.View>
          ) : null}
        </>
      )}
      {error ? (
        <View style={{ alignSelf: "stretch" }}>
          <Message kind="error">{error}</Message>
        </View>
      ) : null}
    </View>
  );
}
