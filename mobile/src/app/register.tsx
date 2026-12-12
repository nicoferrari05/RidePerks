import { useEffect, useRef, useState } from "react";
import { BackHandler, StyleSheet, Text, View, type TextInputInstance } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import { Enter } from "@/components/Enter";
import { Notice } from "@/components/auth";
import {
  AuthScene,
  BackButton,
  HeroTitle,
  SceneCheckbox,
  SceneField,
  SceneLink,
  ScenePills,
  ScenePrimary,
  StepBars,
  scene,
} from "@/components/auth-scene";
import { IOS_PASSWORD_RULES, PasswordStrength } from "@/components/PasswordStrength";
import { passwordProblem, PASSWORD_MAX } from "@/lib/password-rules";
import { useSession, type Audience } from "@/lib/session";
import { platforms } from "@/lib/format";
import { WEB_URL } from "@/lib/config";
import { APP_VARIANT } from "@/lib/variant";
import { font } from "@/theme/tokens";

// Crear cuenta (redesigned December 9, 2026, apps only): the web's
// /register and /business/register fields and rules, one short step at a
// time so nothing scrolls, in the sign-in screens' design (a question on
// white, the fields in the blue dome). The server checks everything again
// (lib/platform/validation.ts). A new driver lands on the welcome screens; a
// new business account on "Falta vincular tu comercio", where an employee
// pastes their invitation (JoinAsStaff).
type PlatformId = keyof typeof platforms;
const PLATFORM_OPTIONS = Object.entries(platforms).map(([id, label]) => ({ id: id as PlatformId, label }));

type Step = "who" | "password" | "work" | "finish";
const STEPS: Record<Audience, Step[]> = {
  driver: ["who", "password", "work", "finish"],
  business: ["who", "password", "finish"],
};

const TITLES: Record<Audience, Record<Step, { title: string; text?: string }>> = {
  driver: {
    who: { title: "Tu próximo ahorro empieza aquí.", text: "Crea tu cuenta gratis y entra directamente." },
    password: { title: "Elige una contraseña." },
    work: { title: "¿Dónde trabajas?" },
    finish: { title: "Último paso.", text: "Acepta los términos y tu cuenta queda lista." },
  },
  business: {
    who: {
      title: "Suma tu comercio a RidePerks.",
      text: "Crea la cuenta del responsable. El equipo de RidePerks la vinculará a tu comercio.",
    },
    password: { title: "Elige una contraseña." },
    work: { title: "" },
    finish: { title: "Último paso.", text: "Tu WhatsApp, para avisarte cuando tu comercio quede vinculado." },
  },
};

const openWeb = (path: string) => void WebBrowser.openBrowserAsync(WEB_URL + path);
const toLogin = () => (router.canGoBack() ? router.back() : router.replace("/login"));

export default function RegisterScreen() {
  const { register, endSession } = useSession();
  // Each app signs up its own kind of account.
  const audience: Audience = APP_VARIANT;
  const driver = audience === "driver";
  const steps = STEPS[audience];
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [platform, setPlatform] = useState<PlatformId | "">("");
  const [terms, setTerms] = useState(false);
  const [referral, setReferral] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);

  function back() {
    setError(null);
    if (index === 0) toLogin();
    else setIndex(index - 1);
  }

  // Android's back button walks back through the steps.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (index === 0) return false;
      setError(null);
      setIndex(index - 1);
      return true;
    });
    return () => sub.remove();
  }, [index]);

  // Each step's quick checks, with the web's messages.
  function problem(s: Step) {
    if (s === "who") {
      if (name.trim().length < 2) return "Escribe tu nombre completo.";
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "Escribe un correo válido.";
    }
    if (s === "password") return passwordProblem(password);
    if (s === "work" || (s === "finish" && !driver)) {
      if (!/^\+?[0-9 ()-]{8,20}$/.test(phone.trim())) return "Escribe un teléfono válido con código de país.";
      if (driver && !platform) return "Selecciona tu plataforma.";
    }
    if (s === "finish" && !terms) return "Acepta los términos y la política de privacidad.";
    return null;
  }

  function next() {
    const local = problem(step);
    if (local) {
      setError(local);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setError(null);
    if (!last) {
      void Haptics.selectionAsync();
      setIndex(index + 1);
      return;
    }
    void submit();
  }

  async function submit() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const message = await register({
        audience,
        full_name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        platform: driver ? platform : "multiple",
        terms,
        referral_code: driver ? referral.trim() : "",
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // Signed in: the session switches the app to the account's screens.
      // Otherwise the account exists; sign in from the login screen.
      if (message) {
        await endSession(message);
        router.replace("/login");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPending(false);
    }
  }

  const heading = TITLES[audience][step];
  const phoneField = (
    <SceneField
      label="WhatsApp (con código de país)"
      value={phone}
      onChangeText={setPhone}
      placeholder="+507 6000 0000"
      autoComplete="tel"
      textContentType="telephoneNumber"
      keyboardType="phone-pad"
      inputMode="tel"
      maxLength={20}
    />
  );

  return (
    <AuthScene
      keepHero
      top={
        <>
          <BackButton onPress={back} label={index === 0 ? "Volver a iniciar sesión" : "Paso anterior"} />
          <StepBars count={steps.length} index={index} />
        </>
      }
      hero={
        <Enter key={step + "-hero"}>
          <HeroTitle title={heading.title} text={heading.text} />
        </Enter>
      }
    >
      <Enter key={step} style={styles.group}>
        {step === "who" && (
          <>
            <SceneField
              label={driver ? "Nombre completo" : "Nombre del responsable"}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              maxLength={100}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
            <SceneField
              ref={emailRef}
              label="Correo electrónico"
              value={email}
              onChangeText={setEmail}
              placeholder="tu@correo.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              inputMode="email"
              maxLength={254}
              returnKeyType="next"
              onSubmitEditing={next}
            />
          </>
        )}

        {step === "password" && (
          <View>
            <SceneField
              label="Contraseña"
              password
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              passwordRules={IOS_PASSWORD_RULES}
              maxLength={PASSWORD_MAX}
              returnKeyType="next"
              onSubmitEditing={next}
            />
            <PasswordStrength value={password} onBrand />
          </View>
        )}

        {step === "work" && (
          <>
            {phoneField}
            <ScenePills
              label="¿En qué plataforma trabajas?"
              value={platform}
              options={PLATFORM_OPTIONS}
              onChange={(v) => {
                setPlatform(v);
                setError(null);
              }}
            />
          </>
        )}

        {step === "finish" && (
          <>
            {driver ? (
              <SceneField
                label="Código de invitación (opcional)"
                value={referral}
                onChangeText={(v) => {
                  setReferral(v);
                  setError(null);
                }}
                placeholder="Si otro conductor te invitó"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={12}
              />
            ) : (
              phoneField
            )}
            <SceneCheckbox
              checked={terms}
              onChange={(v) => {
                setTerms(v);
                setError(null);
              }}
              label="Acepto los términos de uso y la política de privacidad"
            >
              Acepto los{" "}
              <Text style={styles.inline} onPress={() => openWeb("/terminos")} suppressHighlighting>
                términos de uso
              </Text>{" "}
              y la{" "}
              <Text style={styles.inline} onPress={() => openWeb("/privacidad")} suppressHighlighting>
                política de privacidad
              </Text>
              .
            </SceneCheckbox>
          </>
        )}

        {error && <Notice>{error}</Notice>}
        <ScenePrimary
          label={last ? (driver ? "Crear mi cuenta gratis" : "Crear cuenta de comercio") : "Continuar"}
          pending={pending}
          onPress={next}
        />
        {index === 0 && (
          <View style={styles.center}>
            <SceneLink strong="Inicia sesión" onPress={toLogin}>
              ¿Ya tienes cuenta?
            </SceneLink>
          </View>
        )}
      </Enter>
    </AuthScene>
  );
}

const styles = StyleSheet.create({
  group: { gap: 14 },
  center: { alignItems: "center", paddingTop: 2 },
  inline: { color: scene.white, fontFamily: font.semibold, textDecorationLine: "underline" },
});
