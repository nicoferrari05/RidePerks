import { useState } from "react";
import { Text, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { router } from "expo-router";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Check } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, Message, Muted, SubHeader, useType } from "@/components/platform/ui";
import { PressScale } from "@/components/PressScale";
import { api } from "@/lib/api";
import { imagePart, pickImage, type PickedImage } from "@/lib/images";
import { invalidate, useApi } from "@/lib/use-api";
import { useSession } from "@/lib/session";
import { SettleIn } from "@/components/SettleIn";
import { VerifiedShine } from "@/components/reacticx/VerifiedShine";
import { platforms } from "@/lib/format";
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
  const { state: session, reload: reloadSession } = useSession();
  const me = session.status === "signedIn" ? session.profile : null;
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
      {verified ? (
        // Approved: the seal large, and the way on (December 22, 2026).
        <SettleIn>
          <View style={{ alignItems: "center", gap: 10, paddingTop: 36, paddingBottom: 8 }}>
            <VerifiedShine size={132} color={c.chartBar} label="Cuenta verificada" />
            <Text style={[t.h1, { marginTop: 14, textAlign: "center" }]} accessibilityRole="header">
              {title}
            </Text>
            <Muted style={{ textAlign: "center" }}>{line}</Muted>
          </View>
        </SettleIn>
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={t.h1} accessibilityRole="header">
            {title}
          </Text>
          <Muted>{line}</Muted>
        </View>
      )}
      {verified ? <Button label="Ver beneficios" onPress={() => router.dismissTo("/benefits")} /> : null}
      {data.pending && !verified && !suspended ? (
        <>
          <Progress />
          <Button label="Ver beneficios mientras tanto" variant="secondary" onPress={() => router.dismissTo("/benefits")} />
        </>
      ) : null}
      {data.rejected_note && canSend && <Message kind="error">Necesitamos otra captura. {data.rejected_note}</Message>}
      {canSend && (
        <View style={{ gap: 14 }}>
          <PressScale
            onPress={pick}
            scaleTo={0.985}
            accessibilityRole="button"
            accessibilityLabel={photo ? "Cambiar la captura" : "Elegir captura"}
            style={{
              height: photo ? 340 : 290,
              borderRadius: 24,
              overflow: "hidden",
              backgroundColor: c.surface,
              borderWidth: photo ? 0 : 1.5,
              borderStyle: "dashed",
              borderColor: c.lineStrong,
              alignItems: "center",
              justifyContent: "center",
              gap: 18,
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
                <Example name={me?.full_name || "Tu nombre"} platform={platforms[me?.platform || ""] || "Tu app"} />
                <Text style={{ fontFamily: font.semibold, fontSize: 16, color: c.greenText }}>Elegir captura</Text>
              </>
            )}
          </PressScale>
          <Muted>Que se lea tu nombre, como en el ejemplo. Oculta pasajeros y pagos.</Muted>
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

/** What a good screenshot looks like: a driver's profile with their own
 * name on it, drawn (no platform's real screen). */
function Example({ name, platform }: { name: string; platform: string }) {
  const { c } = useTheme();
  const bar = (width: number | `${number}%`) => <View style={{ width, height: 8, borderRadius: 4, backgroundColor: c.surface2 }} />;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 172,
        height: 186,
        overflow: "hidden",
        paddingTop: 22,
        paddingHorizontal: 14,
        gap: 12,
        alignItems: "center",
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderWidth: 5,
        borderBottomWidth: 0,
        borderColor: c.lineStrong,
        backgroundColor: c.raised,
      }}
    >
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.surface2 }} />
      <View
        style={{
          alignSelf: "stretch",
          alignItems: "center",
          paddingVertical: 6,
          paddingHorizontal: 6,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: c.greenLine,
        }}
      >
        <Text numberOfLines={1} allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: 13.5, color: c.text }}>
          {name}
        </Text>
      </View>
      <Text numberOfLines={1} allowFontScaling={false} style={{ fontFamily: font.regular, fontSize: 11.5, color: c.muted }}>
        {"Conductor · " + platform}
      </Text>
      <View style={{ alignSelf: "stretch", gap: 8 }}>
        {bar("100%")}
        {bar("70%")}
      </View>
    </View>
  );
}

/** Where the review is: received, being looked at, ready. */
function Progress() {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const steps = [
    { label: "Recibimos tu captura", state: "done" },
    { label: "La revisamos", state: "now" },
    { label: "Usas tus beneficios", state: "next" },
  ];
  return (
    <View style={{ paddingVertical: 4 }}>
      {steps.map((s, i) => (
        <View key={s.label} accessible accessibilityLabel={s.label + (s.state === "done" ? ", listo" : s.state === "now" ? ", en curso" : "")} style={{ flexDirection: "row", gap: 14 }}>
          <View style={{ alignItems: "center", width: 28 }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: s.state === "done" ? 0 : 2,
                borderColor: s.state === "now" ? c.greenLine : c.lineStrong,
                backgroundColor: s.state === "done" ? c.greenLine : "transparent",
              }}
            >
              {s.state === "done" ? <Check size={16} strokeWidth={3} color="#ffffff" /> : null}
              {s.state === "now" ? (
                <Animated.View
                  style={[
                    { width: 12, height: 12, borderRadius: 6, backgroundColor: c.greenLine },
                    !reduce && {
                      animationName: { "0%": { opacity: 1 }, "50%": { opacity: 0.35 }, "100%": { opacity: 1 } },
                      animationDuration: "2000ms",
                      animationIterationCount: "infinite" as const,
                    },
                  ]}
                />
              ) : null}
            </View>
            {i < steps.length - 1 ? (
              <View style={{ width: 2, height: 26, marginVertical: 5, borderRadius: 1, backgroundColor: s.state === "done" ? c.greenLine : c.lineStrong }} />
            ) : null}
          </View>
          <Text
            style={{
              paddingTop: 3,
              fontFamily: s.state === "now" ? font.semibold : font.regular,
              fontSize: 16.5,
              lineHeight: 22,
              color: s.state === "next" ? c.muted : c.text,
            }}
          >
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
