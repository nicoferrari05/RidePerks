import { useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { ImagePlus } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, Message, Muted, SubHeader, useType } from "@/components/platform/ui";
import { PressScale } from "@/components/PressScale";
import { api } from "@/lib/api";
import { imagePart, pickImage, type PickedImage } from "@/lib/images";
import { invalidate, useApi } from "@/lib/use-api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Verificación (/driver/verify, VerifyView + VerificationForm on the web).
// The screenshot is shrunk on the phone before it goes up (long side 1600px,
// JPEG), so it uploads fast on mobile data and stays well under the 5 MB cap.
// Redesigned December 17, 2026 (the user: too much text): a title, one line,
// a big place for the screenshot (tap to pick, it shows there), one button.

type State = {
  status: "pending" | "verified" | "rejected" | "suspended";
  pending: boolean;
  rejected_note: string | null;
};

export default function VerifyScreen() {
  const t = useType();
  const { c } = useTheme();
  const { reload: reloadSession } = useSession();
  const { data, error, reload } = useApi<State>("/api/app/driver/verification");
  const [photo, setPhoto] = useState<PickedImage | null>(null);
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function pick() {
    setResult(null);
    try {
      const image = await pickImage("verificacion.jpg");
      if (image) {
        void Haptics.selectionAsync();
        setPhoto(image);
      }
    } catch {
      setResult({ kind: "error", text: "No pudimos leer esa imagen. Prueba con otra captura." });
    }
  }

  async function send() {
    if (!photo) return;
    setPending(true);
    setResult(null);
    try {
      const form = new FormData();
      form.append("photo", await imagePart(photo));
      const r = await api<{ message: string }>("/api/app/driver/verification", {
        method: "POST",
        body: form,
        timeoutMs: 60000,
      });
      setResult({ kind: "success", text: r.message });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidate("/api/app/driver/home");
      void reloadSession();
      await reload();
    } catch (e) {
      setResult({ kind: "error", text: e instanceof Error ? e.message : "No pudimos enviar la imagen." });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPending(false);
    }
  }

  if (!data)
    return (
      <Screen>
        <SubHeader title="Verificación" />
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const verified = data.status === "verified";
  const suspended = data.status === "suspended";
  const canSend = !verified && !suspended && !data.pending;
  const title = verified
    ? "Estás verificado"
    : suspended
      ? "Cuenta suspendida"
      : data.pending
        ? "La estamos revisando"
        : "Verifícate";
  const line = verified
    ? "Ya puedes usar los beneficios."
    : suspended
      ? "Escríbenos desde Ayuda para revisar tu caso."
      : data.pending
        ? "Te avisamos por correo, normalmente en un día."
        : "Una captura de tu perfil en la app donde manejas.";

  return (
    <Screen>
      <SubHeader title="Verificación" />
      <View style={{ gap: 8 }}>
        <Text style={t.h1} accessibilityRole="header">
          {title}
        </Text>
        <Muted>{line}</Muted>
      </View>
      {data.rejected_note && canSend && <Message kind="error">Necesitamos otra captura. {data.rejected_note}</Message>}
      {result?.kind === "success" && <Message kind="success">{result.text}</Message>}
      {canSend && (
        <View style={{ gap: 14 }}>
          <PressScale
            onPress={pick}
            scaleTo={0.985}
            accessibilityRole="button"
            accessibilityLabel={photo ? "Cambiar la captura" : "Elegir captura"}
            style={{
              height: photo ? 340 : 220,
              borderRadius: 24,
              overflow: "hidden",
              backgroundColor: c.surface,
              borderWidth: photo ? 0 : 1.5,
              borderStyle: "dashed",
              borderColor: c.lineStrong,
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            {photo ? (
              <>
                <Image
                  source={{ uri: photo.uri }}
                  contentFit="cover"
                  contentPosition="top"
                  accessibilityLabel="Captura elegida"
                  style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                />
                <View
                  style={{
                    position: "absolute",
                    right: 12,
                    bottom: 12,
                    paddingHorizontal: 14,
                    height: 36,
                    borderRadius: 999,
                    justifyContent: "center",
                    backgroundColor: "rgba(11, 18, 32, 0.72)",
                  }}
                >
                  <Text style={{ fontFamily: font.semibold, fontSize: 14, color: "#ffffff" }}>Cambiar</Text>
                </View>
              </>
            ) : (
              <>
                <ImagePlus size={28} color={c.greenText} strokeWidth={1.8} />
                <Text style={{ fontFamily: font.semibold, fontSize: 16, color: c.text }}>Elegir captura</Text>
              </>
            )}
          </PressScale>
          <Muted>Que se lea tu nombre. Oculta pasajeros y pagos.</Muted>
          {result?.kind === "error" && <Message kind="error">{result.text}</Message>}
          <Button label={pending ? "Enviando…" : "Enviar"} onPress={send} disabled={pending || !photo} />
          <Text style={{ textAlign: "center", fontFamily: font.regular, fontSize: 13, color: c.faint }}>
            Tu captura es privada y se borra después de la revisión.
          </Text>
        </View>
      )}
    </Screen>
  );
}
