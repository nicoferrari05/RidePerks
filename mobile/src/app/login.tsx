import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { Enter } from "@/components/Enter";
import {
  AccentTitle,
  AudienceSwitch,
  type AccessTab,
  BrandLockup,
  Field,
  GlowFooter,
  Notice,
  PrimaryButton,
  TextLink,
  useFitScroll,
} from "@/components/auth";
import { useSession, type Audience } from "@/lib/session";
import { api, currentPinSession, savePinSession } from "@/lib/api";
import { router } from "expo-router";
import { auth, font } from "@/theme/tokens";
import { APP_VARIANT, IS_BUSINESS_APP } from "@/lib/variant";

// Same screen as the web's /login and /business/login
// (components/platform/AuthPage.tsx + components/ui/sign-in.tsx). Each app
// signs in its own kind of account: RidePerks only drivers; RidePerks
// Comercios business owners and staff, plus the business PIN tab.
const COPY = {
  driver: {
    lead: "Qué bueno verte",
    accent: "de vuelta.",
    lede: "Tus descuentos te esperan en cada parada.",
    question: "¿Nuevo aquí?",
    create: "Crea tu cuenta",
  },
  business: {
    lead: "Tu comercio,",
    accent: "conectado.",
    lede: "Confirma descuentos y mira tus visitas.",
    question: "¿Tu comercio es nuevo?",
    create: "Regístralo",
  },
} as const;

export default function LoginScreen() {
  const { signIn, state } = useSession();
  const fit = useFitScroll();
  const insets = useSafeAreaInsets();
  const notice = state.status === "signedOut" ? state.notice : undefined;
  const [tab, setTab] = useState<AccessTab>(APP_VARIANT);
  const audience: Audience = tab === "business" ? "business" : "driver";
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);
  const copy = COPY[audience];

  async function submit() {
    if (pending) return;
    if (!email.trim() || !password) {
      setError("Revisa tu correo y contraseña.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await signIn(email.trim(), password, audience);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No pudimos conectar. Intenta nuevamente.",
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPending(false);
    }
  }

  // A phone that entered a business PIN earlier goes straight to scanning.
  useEffect(() => {
    if (!IS_BUSINESS_APP) return;
    void currentPinSession().then((session) => {
      if (session) router.replace("/pin");
    });
  }, []);

  async function enterPin() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await api<{ pin_session: string }>(
        "/api/app/pin/session",
        {
          method: "POST",
          body: { pin },
          auth: false,
        },
      );
      await savePinSession(result.pin_session);
      setPin("");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/pin");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No pudimos comprobar el PIN. Intenta nuevamente.",
      );
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPending(false);
    }
  }

  function switchTo(next: AccessTab) {
    setTab(next);
    setError(null);
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          {...fit}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <View style={[styles.column, { paddingTop: insets.top + 18 }]}>
            <Enter delay={50}>
              <BrandLockup />
            </Enter>
            <View style={styles.main}>
              {IS_BUSINESS_APP && (
                <Enter delay={120}>
                  <AudienceSwitch
                    tabs={["business", "pin"]}
                    value={tab}
                    onChange={switchTo}
                  />
                </Enter>
              )}
              {tab === "pin" ? (
                <>
                  <Enter delay={200} style={styles.heading}>
                    <AccentTitle lead="Escanea sin" accent="iniciar sesión." />
                    <Text style={styles.lede}>
                      Escribe el PIN que RidePerks le dio a tu comercio. Después
                      se abre la cámara para escanear el QR del conductor.
                    </Text>
                  </Enter>
                  <View style={styles.form}>
                    <Enter delay={320}>
                      <Field
                        label="PIN del comercio"
                        password
                        secretName="PIN"
                        value={pin}
                        onChangeText={(v) => setPin(v.replace(/\D/g, ""))}
                        keyboardType="number-pad"
                        autoComplete="off"
                        maxLength={8}
                        placeholder="••••••"
                        returnKeyType="go"
                        onSubmitEditing={enterPin}
                      />
                    </Enter>
                    {error && <Notice>{error}</Notice>}
                    <Enter delay={420}>
                      <PrimaryButton
                        label="Confirmar y escanear"
                        pending={pending}
                        onPress={enterPin}
                      />
                    </Enter>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.heading}>
                    <AccentTitle lead={copy.lead} accent={copy.accent} />
                    <Text style={styles.lede}>{copy.lede}</Text>
                  </View>
                  {notice && <Notice>{notice}</Notice>}

                  <View style={styles.form}>
                    <Enter delay={320}>
                      <Field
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
                        submitBehavior="submit"
                        onSubmitEditing={() => passwordRef.current?.focus()}
                      />
                    </Enter>
                    <Enter delay={400}>
                      <Field
                        ref={passwordRef}
                        label="Contraseña"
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
                    </Enter>
                    <Enter delay={460} style={styles.forgot}>
                      <TextLink onPress={() => router.push("/recover")}>
                        Olvidé mi contraseña
                      </TextLink>
                    </Enter>
                    {error && <Notice>{error}</Notice>}
                    <Enter delay={540}>
                      <PrimaryButton
                        label="Iniciar sesión"
                        pending={pending}
                        onPress={submit}
                      />
                    </Enter>
                  </View>
                </>
              )}
            </View>
          </View>
          <Enter delay={700}>
            {tab === "pin" ? (
              <GlowFooter
                question="¿Tienes cuenta?"
                action="Inicia sesión"
                onPress={() => switchTo("business")}
              />
            ) : (
              <GlowFooter
                question={copy.question}
                action={copy.create}
                onPress={() => router.push("/register")}
              />
            )}
          </Enter>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: auth.bg },
  flex: { flex: 1 },
  // Natural heights; on a tall phone the spare room goes above the footer.
  scroll: { flexGrow: 1, justifyContent: "space-between" },
  column: {
    width: "100%",
    maxWidth: 496,
    alignSelf: "center",
    paddingHorizontal: 24,
  },
  // RidePerks Comercios adds the Comercio / PIN switch: a little less air
  // so the whole screen still fits on a 6.1" iPhone without scrolling.
  main: { gap: IS_BUSINESS_APP ? 18 : 22, paddingTop: IS_BUSINESS_APP ? 22 : 32 },
  heading: { gap: 10 },
  lede: { fontFamily: font.regular, fontSize: 16, lineHeight: 24, color: auth.muted },
  form: { gap: 16 },
  forgot: { alignItems: "flex-end" },
});
