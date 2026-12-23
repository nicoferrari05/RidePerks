import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Text, TextInput, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { Camera } from "lucide-react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/format";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { CHECK_PATH, DrawnPath, SparkBurst } from "@/components/beui/primitives";
import { EASE_OUT } from "@/components/motion";
import { Tray, useTray } from "@/components/reacticx/Tray";
import { OtpInput } from "@/components/reacticx/OtpInput";
import { Button, Message, Muted, Panel } from "./ui";
import { NameSeal } from "./design";
import { openPhoneSettings } from "@/lib/ask";

// The counter scanner (components/platform/BusinessScanner.tsx on the web),
// with the phone's own camera. Account mode (owner/staff): read the code,
// see who it belongs to, then confirm. PIN mode (staff without an account):
// the camera opens on arrival and a scan registers the use at once.
//
// In account mode the check happens as soon as the camera reads a code, and
// the confirmation rises in a tray (driver, benefit, discount, "Confirmar"),
// which then slides over to "Beneficio confirmado". The optional purchase
// amount stays on the page under it, where the keyboard can't cover it.

type Result = {
  driver_name: string;
  benefit_title: string;
  discount_label: string;
  terms?: string;
  /** The code that was used (newer servers), to note the purchase amount. */
  token?: string;
};

export function Scanner({ pin = false, onPinExpired }: { pin?: boolean; onPinExpired?: () => void }) {
  const { c } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [camera, setCamera] = useState(false);
  const [token, setToken] = useState("");
  // The six-character code typed in its boxes when the camera can't read.
  const [typed, setTyped] = useState("");
  const [typedWrong, setTypedWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Typed codes say what went wrong next to their boxes; the camera, next
  // to its button (the message used to sit in the card below, out of sight).
  const [errorAt, setErrorAt] = useState<"camera" | "typed">("camera");
  const [preview, setPreview] = useState<Result | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [tray, setTray] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [trayError, setTrayError] = useState("");
  const reading = useRef(false);
  // Refused for good: only the phone's settings can open it again.
  const [denied, setDenied] = useState(false);

  async function start() {
    setError("");
    setResult(null);
    const answer = permission?.granted ? permission : await requestPermission();
    setDenied(!answer.granted && !answer.canAskAgain);
    if (!answer.granted) {
      setErrorAt("camera");
      setError("No pudimos abrir la cámara. Permite el acceso o escribe el código del conductor.");
      return;
    }
    reading.current = false;
    setCamera(true);
  }

  // Another tab or screen on top: this one stays mounted underneath, and the
  // camera with it, so it is turned off here.
  useFocusEffect(useCallback(() => () => setCamera(false), []));

  useEffect(() => {
    // PIN mode opens the camera on arrival, like the web's /pin.
    if (!pin) return;
    const timer = setTimeout(() => void start(), 0);
    return () => clearTimeout(timer);
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  async function submit(value: string, from: "camera" | "typed") {
    const code = value.trim();
    if (!code) return;
    setErrorAt(from);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const path = pin ? "/api/app/pin/redeem" : "/api/app/business/preview";
      const data = await api<Result>(path, { method: "POST", body: { token: code }, pin });
      if (pin) {
        setResult(data);
        setToken("");
        setTyped("");
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setPreview(data);
        setTrayError("");
        setTray(true);
        void Haptics.selectionAsync();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos validar el código.");
      if (from === "typed") {
        setTypedWrong(true);
        setTimeout(() => {
          setTypedWrong(false);
          setTyped("");
        }, 900);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // The PIN was changed or removed: back to the PIN screen.
      if (pin && e instanceof ApiError && e.status === 401) onPinExpired?.();
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    const code = token.trim();
    if (!code) return;
    setConfirming(true);
    setTrayError("");
    try {
      const data = await api<Result>("/api/app/business/redeem", { method: "POST", body: { token: code } });
      setResult(data);
      setToken("");
      setTyped("");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setTrayError(e instanceof Error ? e.message : "No pudimos confirmar el beneficio.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setConfirming(false);
    }
  }

  function closeTray(open: boolean) {
    if (open) return;
    setTray(false);
    setPreview(null);
  }

  const done = result && (
    <Panel style={{ gap: 12 }}>
      <DrawnBadge size={56} />
      <View style={{ gap: 2 }}>
        <Muted>{pin ? "Canje registrado. Aplica:" : "Beneficio confirmado. Aplica:"}</Muted>
        <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 36, lineHeight: 42, letterSpacing: -1.3, color: c.text }}>
          {result.discount_label}
        </Text>
      </View>
      <View style={{ gap: 2 }}>
        <NameSeal
          name={result.driver_name}
          verified
          size={18}
          label="Conductor verificado"
          style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: c.text }}
        />
        <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: c.text }}>
          {result.benefit_title}
        </Text>
      </View>
      {pin && result.terms ? <Muted>{result.terms}</Muted> : null}
      <Muted>Este código quedó registrado y no se puede volver a usar.</Muted>
      {result.token ? <PurchaseAmount key={result.token} token={result.token} pin={pin} /> : null}
    </Panel>
  );

  return (
    <View style={{ gap: 28 }}>
      {!tray && done}
      {/* The main way in: a title, one line and the big button (the colour
          lives in the night band above; the user didn't like blue cards,
          December 10, 2026). Typing the code is a separate card below. */}
      <View style={{ gap: 16, padding: 20, borderRadius: 28, overflow: "hidden", backgroundColor: c.surface }}>
        <View style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 22, letterSpacing: -0.5, color: c.text }}>
            {pin ? "Escanea y listo" : "Escanea el QR"}
          </Text>
          <Text style={{ fontFamily: font.regular, fontSize: 14.7, lineHeight: 21, color: c.muted }}>
            {pin
              ? "Apunta la cámara al QR: el canje se registra al leerlo."
              : "Revisas el beneficio del conductor y lo confirmas al aplicar el descuento."}
          </Text>
        </View>
        {camera && (
          <View style={{ width: "100%", aspectRatio: 1, borderRadius: 18, overflow: "hidden", backgroundColor: "#000" }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onMountError={() => {
                setCamera(false);
                setErrorAt("camera");
                setError("No pudimos abrir la cámara. Escribe el código del conductor.");
              }}
              onBarcodeScanned={({ data }) => {
                // The camera keeps reporting until closed; act on the first read.
                if (reading.current) return;
                reading.current = true;
                setCamera(false);
                setToken(data.trim());
                setPreview(null);
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                void submit(data, "camera");
              }}
            />
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: "18%",
                top: "18%",
                right: "18%",
                bottom: "18%",
                borderRadius: 22,
                borderWidth: 3,
                borderColor: "rgba(255, 255, 255, 0.9)",
              }}
            />
          </View>
        )}
        {camera ? (
          <Button label="Cerrar cámara" variant="secondary" onPress={() => setCamera(false)} />
        ) : (
          <Button
            label={result ? "Escanear otro QR" : "Escanear QR"}
            icon={Camera}
            onPress={() => void start()}
            loading={busy && errorAt === "camera"}
            disabled={busy}
          />
        )}
        {error && errorAt === "camera" ? <Message kind="error">{error}</Message> : null}
        {denied && !camera && Platform.OS !== "web" ? (
          <Button label="Abrir ajustes" variant="secondary" size="md" onPress={openPhoneSettings} />
        ) : null}
      </View>
      <Panel>
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: font.medium, fontSize: 14.1, color: c.text }}>
            ¿Falla la cámara? Escribe el código
          </Text>
          <OtpInput
            label="¿Falla la cámara? Escribe el código"
            value={typed}
            onChange={(v) => {
              setTyped(v);
              setTypedWrong(false);
              setPreview(null);
            }}
            onComplete={(v) => {
              setToken(v);
              void submit(v, "typed");
            }}
            error={typedWrong}
            disabled={busy}
            filter={codeChars}
            colors={{
              cell: c.raised,
              cellFocused: c.raised,
              border: c.line,
              borderFocused: c.text,
              text: c.text,
              error: c.danger,
              errorBg: c.dangerBg,
            }}
            inputProps={{
              autoCapitalize: "characters",
              autoCorrect: false,
              autoComplete: "off",
              spellCheck: false,
              // Letters and digits with no suggestions bar (Android's
              // "visible-password" keyboard has none).
              keyboardType: Platform.OS === "android" ? "visible-password" : "ascii-capable",
              returnKeyType: "go",
              onSubmitEditing: () => typed.length === 6 && void submit(typed, "typed"),
            }}
          />
          {/* What went wrong takes the hint's place: under it, the message
              was hidden by the tab bar (December 22, 2026). */}
          {error && errorAt === "typed" ? (
            <Message kind="error">{error}</Message>
          ) : (
            <Muted>Son 6 letras y números, debajo del QR del conductor.</Muted>
          )}
        </View>
        <Button
          label={
            busy
              ? pin
                ? "Registrando…"
                : "Consultando…"
              : pin
                ? "Registrar canje"
                : "Consultar beneficio"
          }
          variant="secondary"
          onCard
          loading={busy}
          disabled={typed.length !== 6}
          onPress={() => {
            setToken(typed);
            void submit(typed, "typed");
          }}
        />
      </Panel>
      {!pin && (
        <Tray open={tray} onOpenChange={closeTray} defaultView="confirm" label="Confirmar beneficio" dismissible={!confirming}>
          <ConfirmViews
            preview={preview}
            result={result}
            busy={confirming}
            error={trayError}
            onConfirm={() => void confirm()}
            onDone={() => closeTray(false)}
          />
        </Tray>
      )}
    </View>
  );
}

/** The confirmation's check: it lands, draws itself and throws a ring of
 * sparks (the onboarding's welcome has the same one). */
function DrawnBadge({ size }: { size: number }) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(reduce ? 1 : 0);
  const draw = useSharedValue(reduce ? 1 : 0);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (reduce) return;
    pop.set(withDelay(80, withSequence(withTiming(1.12, { duration: 200, easing: EASE_OUT }), withSpring(1, { stiffness: 260, damping: 14 }))));
    draw.set(withDelay(240, withTiming(1, { duration: 320, easing: EASE_OUT })));
    const timer = setTimeout(() => setBurst(1), 300);
    return () => clearTimeout(timer);
  }, [draw, pop, reduce]);
  const badge = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get() * 2), transform: [{ scale: pop.get() }] }));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <SparkBurst id={burst} color="#0066cc" count={10} distance={size * 0.78} ring ringSize={size} />
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#0066cc",
            boxShadow: "0 12px 26px -10px rgba(0, 102, 204, 0.7)",
          },
          badge,
        ]}
      >
        <DrawnPath segments={CHECK_PATH} size={size * 0.54} strokeWidth={2.8} color="#ffffff" progress={draw} />
      </Animated.View>
    </View>
  );
}

/** The tray's two views: check the driver and the benefit, then the result. */
function ConfirmViews({
  preview,
  result,
  busy,
  error,
  onConfirm,
  onDone,
}: {
  preview: Result | null;
  result: Result | null;
  busy: boolean;
  error: string;
  onConfirm: () => void;
  onDone: () => void;
}) {
  const { c } = useTheme();
  const { setView, close } = useTray();
  useEffect(() => {
    if (result) setView("done");
  }, [result, setView]);
  // Keeps the last details on screen while the tray folds away.
  const [shown, setShown] = useState(preview);
  if (preview && preview !== shown) setShown(preview);
  const data = result ?? shown;
  if (!data) return null;
  const big = { fontFamily: font.bold, fontSize: 40, letterSpacing: -1, color: c.text };
  return (
    <>
      <Tray.View id="confirm">
        <Tray.Header title="¿Aplicar este beneficio?" subtitle="Revisa los datos con el conductor." />
        <Tray.Body>
          <View style={{ gap: 4 }}>
            {/* Only verified drivers can make a code, so every driver here is. */}
            <NameSeal
              name={data.driver_name}
              verified
              size={16}
              label="Conductor verificado"
              style={{ fontFamily: font.medium, fontSize: 15, lineHeight: 21, color: c.muted }}
            />
            <Text style={big} accessibilityRole="header">
              {data.discount_label}
            </Text>
            <Text style={{ fontFamily: font.semibold, fontSize: 17, lineHeight: 24, color: c.text }}>
              {data.benefit_title}
            </Text>
          </View>
          {data.terms ? <Tray.Text>{data.terms}</Tray.Text> : null}
          <Tray.Text style={{ fontSize: 13.5 }}>Acceso válido al consultar. Se comprobará nuevamente al confirmar.</Tray.Text>
          {error ? <Message kind="error">{error}</Message> : null}
          <View style={{ gap: 8, marginTop: 4 }}>
            <Button label="Confirmar y aplicar beneficio" loading={busy} onPress={onConfirm} />
            <Button label="Cancelar" variant="ghost" disabled={busy} onPress={close} />
          </View>
        </Tray.Body>
      </Tray.View>
      <Tray.View id="done">
        <Tray.Body style={{ alignItems: "center", paddingTop: 12 }}>
          <DrawnBadge size={72} />
          {/* What to do at the till, large: the discount to apply. */}
          <View style={{ alignItems: "center", gap: 2, marginTop: 6 }}>
            <Muted>Beneficio confirmado. Aplica:</Muted>
            <Text style={[big, { textAlign: "center" }]} accessibilityRole="header">
              {data.discount_label}
            </Text>
          </View>
          <View style={{ alignItems: "center", alignSelf: "stretch", gap: 2 }}>
            <NameSeal
              name={data.driver_name}
              verified
              center
              size={18}
              label="Conductor verificado"
              style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: c.text }}
            />
            <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: c.text, textAlign: "center" }}>
              {data.benefit_title}
            </Text>
          </View>
          <Tray.Text style={{ textAlign: "center" }}>Este código quedó registrado y no se puede volver a usar.</Tray.Text>
          <Button label="Listo" onPress={onDone} style={{ alignSelf: "stretch", marginTop: 4 }} />
        </Tray.Body>
      </Tray.View>
    </>
  );
}

// Optional: what the driver spent, for Actividad → Ventas con RidePerks.
function PurchaseAmount({ token, pin }: { token: string; pin: boolean }) {
  const { c } = useTheme();
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      const r = await api<{ amount?: number }>(pin ? "/api/app/pin/purchase" : "/api/app/business/purchase", {
        method: "POST",
        body: { token, amount },
        pin,
      });
      setSaved(typeof r.amount === "number" ? money(r.amount) : amount.trim());
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar el monto.");
    } finally {
      setBusy(false);
    }
  }

  if (saved) return <Muted>Monto de la compra anotado: {saved}.</Muted>;
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontFamily: font.medium, fontSize: 14.1, color: c.text }}>Monto de la compra (opcional)</Text>
      <TextInput
        value={amount}
        onChangeText={setAmount}
        accessibilityLabel="Monto de la compra (opcional)"
        keyboardType="decimal-pad"
        placeholder="Ej: 25.50"
        placeholderTextColor={c.faint}
        maxLength={10}
        style={{
          minHeight: 52,
          paddingHorizontal: 16,
          borderRadius: 16,
          backgroundColor: c.raised,
          fontFamily: font.regular,
          fontSize: 16,
          color: c.text,
        }}
      />
      <Muted>Solo lo ves tú en Actividad, para saber cuánto vendes con RidePerks.</Muted>
      {error ? <Message kind="error">{error}</Message> : null}
      <Button
        label="Guardar monto"
        variant="secondary"
        onCard
        loading={busy}
        disabled={!amount.trim()}
        onPress={() => void save()}
      />
    </View>
  );
}

/** The driver's code: six hexadecimal characters (0-9, A-F). Letters that
 * look like digits are read as the digit (O → 0, I or L → 1). */
function codeChars(value: string) {
  return value
    .toUpperCase()
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/[^0-9A-F]/g, "");
}
