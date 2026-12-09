import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { Enter } from "@/components/Enter";
import { Notice } from "@/components/auth";
import { AuthScene, BackButton, HeroTitle, SceneField, SceneLink, ScenePrimary } from "@/components/auth-scene";
import { api } from "@/lib/api";

// Recuperar acceso: the web's /recover, in the sign-in screens' design. The
// email's link opens the web, where the person picks the new password; then
// they sign in here again.
const backToLogin = () => (router.canGoBack() ? router.back() : router.replace("/login"));

export default function RecoverScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    if (pending) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Escribe un correo válido.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await api<{ message: string }>("/api/app/auth/recover", {
        method: "POST",
        body: { email: email.trim() },
        auth: false,
      });
      setSent(result.message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthScene
      keepHero
      top={<BackButton onPress={backToLogin} label="Volver a iniciar sesión" />}
      hero={
        <Enter>
          <HeroTitle
            title="Recupera tu acceso."
            text="Te enviaremos un enlace para elegir una nueva contraseña."
          />
        </Enter>
      }
    >
      <Enter delay={120} style={styles.group}>
        <SceneField
          label="Correo electrónico"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setSent(null);
          }}
          placeholder="tu@correo.com"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          inputMode="email"
          maxLength={254}
          returnKeyType="send"
          onSubmitEditing={submit}
        />
        {error && <Notice>{error}</Notice>}
        {sent && <Notice tone="success">{sent}</Notice>}
        <ScenePrimary label={sent ? "Enviar de nuevo" : "Enviar enlace"} pending={pending} onPress={submit} />
        <View style={styles.center}>
          <SceneLink strong="Inicia sesión" onPress={backToLogin}>
            ¿La recordaste?
          </SceneLink>
        </View>
      </Enter>
    </AuthScene>
  );
}

const styles = StyleSheet.create({
  group: { gap: 14 },
  center: { alignItems: "center", paddingTop: 2 },
});
