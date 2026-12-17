import { useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, View, type TextInputInstance } from "react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Enter } from "@/components/Enter";
import { Notice } from "@/components/auth";
import {
  AuthScene,
  BackButton,
  KeyboardFold,
  SceneField,
  SceneLink,
  ScenePrimary,
  SceneSecondary,
  SceneSweepTitle,
  SceneText,
  SceneTitle,
} from "@/components/auth-scene";
import { useSession } from "@/lib/session";
import { api, currentPinSession, savePinSession } from "@/lib/api";
import { APP_VARIANT, IS_BUSINESS_APP } from "@/lib/variant";

// Iniciar sesión (redesigned December 9, 2026, apps only): first a start
// screen (drivers: a rotating word on white; Comercios: the white left calm,
// at the user's request), the blue dome with the two ways in),
// then the form in the same dome. RidePerks signs in drivers only; RidePerks
// Comercios business owners and staff, plus the business PIN. The rules and
// messages are the web's (lib/platform/login-core.ts on the server).
type Stage = "start" | "form" | "pin";

const COPY = {
  driver: {
    startTitle: "Tu trabajo rinde más.",
    create: "Crear cuenta gratis",
    formTitle: "Qué bueno verte de vuelta.",
    question: "¿Nuevo aquí?",
    createLink: "Crea tu cuenta",
  },
  business: {
    startTitle: "Tu comercio, conectado.",
    startText: "Confirma descuentos y mira tus visitas.",
    create: "Registra tu comercio",
    formTitle: "Tu comercio, conectado.",
    question: "¿Tu comercio es nuevo?",
    createLink: "Regístralo",
  },
} as const;

export default function LoginScreen() {
  const { signIn, state } = useSession();
  const notice = state.status === "signedOut" ? state.notice : undefined;
  const noticeTone = state.status === "signedOut" ? state.noticeTone : undefined;
  // RidePerks starts on the onboarding (onboarding.tsx, December 17, 2026),
  // whose "Ya tengo cuenta" opens this form directly; going back returns
  // there. Comercios keeps its start screen.
  const [stage, setStage] = useState<Stage>(IS_BUSINESS_APP ? "start" : "form");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);
  const copy = COPY[APP_VARIANT];

  function go(next: Stage) {
    void Haptics.selectionAsync();
    setError(null);
    setStage(next);
  }

  // Android's back button steps back to the start screen first.
  useEffect(() => {
    if (stage === "start" || !IS_BUSINESS_APP) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setError(null);
      setStage("start");
      return true;
    });
    return () => sub.remove();
  }, [stage]);

  // A phone that entered a business PIN earlier goes straight to scanning.
  useEffect(() => {
    if (!IS_BUSINESS_APP) return;
    void currentPinSession().then((session) => {
      if (session) router.replace("/pin");
    });
  }, []);

  async function submit() {
    if (pending) return;
    if (!email.trim() || !password) {
      setError("Revisa tu correo y contraseña.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await signIn(email.trim(), password, APP_VARIANT);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPending(false);
    }
  }

  async function enterPin() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await api<{ pin_session: string }>("/api/app/pin/session", {
        method: "POST",
        body: { pin },
        auth: false,
      });
      await savePinSession(result.pin_session);
      setPin("");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/pin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos comprobar el PIN. Intenta nuevamente.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPending(false);
    }
  }

  const toOnboarding = () => (router.canGoBack() ? router.back() : router.replace("/onboarding"));
  const back =
    stage === "start" ? undefined : <BackButton onPress={() => (IS_BUSINESS_APP ? go("start") : toOnboarding())} />;
  // A new driver signs up through the onboarding's questions.
  const createAccount = () =>
    IS_BUSINESS_APP ? router.push("/register") : router.replace({ pathname: "/onboarding", params: { paso: "1" } });

  return (
    <AuthScene top={back}>
      {stage === "start" && (
        <Enter key="start" style={styles.group}>
          <View style={styles.heading}>
            <SceneSweepTitle>{copy.startTitle}</SceneSweepTitle>
            {"startText" in copy && <SceneText>{copy.startText}</SceneText>}
          </View>
          {notice && <Notice tone={noticeTone}>{notice}</Notice>}
          <View style={styles.actions}>
            <ScenePrimary label="Iniciar sesión" onPress={() => go("form")} />
            {IS_BUSINESS_APP ? (
              <SceneSecondary label="Entrar con PIN" onPress={() => go("pin")} />
            ) : (
              <SceneSecondary label={copy.create} onPress={createAccount} />
            )}
          </View>
          {IS_BUSINESS_APP && (
            <View style={styles.center}>
              <SceneLink strong={copy.createLink} onPress={createAccount}>
                {copy.question}
              </SceneLink>
            </View>
          )}
        </Enter>
      )}

      {stage === "form" && (
        <Enter key="form" style={styles.group}>
          <KeyboardFold style={styles.foldTitle}>
            <SceneTitle>{copy.formTitle}</SceneTitle>
          </KeyboardFold>
          {notice && <Notice tone={noticeTone}>{notice}</Notice>}
          <SceneField
            placeholder="Correo electrónico"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            inputMode="email"
            maxLength={254}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <SceneField
            ref={passwordRef}
            placeholder="Contraseña"
            password
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            maxLength={128}
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <View style={styles.forgot}>
            <SceneLink onPress={() => router.push("/recover")}>Olvidé mi contraseña</SceneLink>
          </View>
          {error && <Notice>{error}</Notice>}
          <ScenePrimary label="Iniciar sesión" pending={pending} onPress={submit} />
          <KeyboardFold style={styles.foldLink}>
            <SceneLink strong={copy.createLink} onPress={createAccount}>
              {copy.question}
            </SceneLink>
          </KeyboardFold>
        </Enter>
      )}

      {stage === "pin" && (
        <Enter key="pin" style={styles.group}>
          <KeyboardFold style={styles.foldTitle}>
            <SceneTitle>Escanea sin iniciar sesión.</SceneTitle>
            <SceneText>
              Escribe el PIN que RidePerks le dio a tu comercio. Después se abre la cámara para escanear el QR del
              conductor.
            </SceneText>
          </KeyboardFold>
          <SceneField
            placeholder="PIN del comercio"
            password
            secretName="PIN"
            value={pin}
            onChangeText={(v) => setPin(v.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            autoCapitalize="characters"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            textContentType="none"
            importantForAutofill="no"
            maxLength={10}
            returnKeyType="go"
            onSubmitEditing={enterPin}
          />
          {error && <Notice>{error}</Notice>}
          <ScenePrimary label="Confirmar y escanear" pending={pending} onPress={enterPin} />
        </Enter>
      )}
    </AuthScene>
  );
}

const styles = StyleSheet.create({
  group: { gap: 14 },
  heading: { gap: 10 },
  actions: { gap: 10, marginTop: 6 },
  center: { alignItems: "center", paddingTop: 4 },
  foldTitle: { gap: 10, paddingBottom: 6 },
  foldLink: { alignItems: "center", paddingTop: 4 },
  forgot: { alignItems: "flex-end", marginTop: -2 },
});
