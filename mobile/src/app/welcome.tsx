import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Enter } from "@/components/Enter";
import { Notice } from "@/components/auth";
import { PressScale } from "@/components/PressScale";
import { AuthScene, HeroTitle, ScenePrimary, SceneText, SceneTitle, StepBars, scene } from "@/components/auth-scene";
import { openAfterWelcome } from "@/lib/after-welcome";
import { api } from "@/lib/api";
import { firstName } from "@/lib/format";
import { useSession } from "@/lib/session";
import { font } from "@/theme/tokens";

// Bienvenida: the web's /driver/welcome (components/platform/Welcome.tsx),
// in the sign-in screens' design since December 9, 2026: the greeting big
// on white, each step's words in the blue dome (no icons: the user's call). Shown once to a new driver
// (onboarded_at empty), before the tabs. Skipping or finishing tells the
// server, so the web won't show it again either.
const STEPS = [
  {
    title: "Verifica que eres conductor",
    text: "Sube una captura de tu perfil en Uber, inDrive o PedidosYa. El equipo la revisa a mano.",
  },
  {
    title: "Activa tu membresía",
    text: "$15 al mes o $150 al año con Yappy. Sin cargos automáticos: tú decides cuándo renovar.",
  },
  {
    title: "Ahorra en cada parada",
    text: "En el comercio, abre el beneficio y muestra tu código. Tu ahorro queda registrado.",
  },
];

export default function WelcomeScreen() {
  const { state, markOnboarded } = useSession();
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState<"skip" | "verify" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = state.status === "signedIn" ? firstName(state.profile.full_name) : "conductor";
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  async function finish(next: "skip" | "verify") {
    if (pending) return;
    setPending(next);
    setError(null);
    try {
      await api("/api/app/driver/onboarding", { method: "POST" });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      // The session flips to onboarded and app/_layout.tsx swaps this
      // screen for the tabs, which then open Verificación if asked.
      openAfterWelcome(next === "verify" ? "verify" : null);
      markOnboarded();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      setPending(null);
    }
  }

  return (
    <AuthScene
      keepHero
      top={
        <>
          <StepBars count={STEPS.length} index={index} />
          <PressScale
            accessibilityRole="button"
            accessibilityLabel="Saltar la bienvenida"
            disabled={pending !== null}
            onPress={() => void finish("skip")}
            style={styles.skip}
          >
            <Text style={styles.skipText}>{pending === "skip" ? "Un momento…" : "Saltar"}</Text>
          </PressScale>
        </>
      }
      hero={<HeroTitle title={"Hola, " + name + "."} text="Tres pasos y empiezas a ahorrar." />}
    >
      <Enter key={"text-" + index} style={styles.group}>
        <SceneText>
          Paso {index + 1} de {STEPS.length}
        </SceneText>
        <SceneTitle>{step.title}</SceneTitle>
        <SceneText>{step.text}</SceneText>
      </Enter>
      {error && <Notice>{error}</Notice>}
      <View style={styles.actions}>
        {last ? (
          <ScenePrimary
            label="Empezar"
            pending={pending === "verify"}
            disabled={pending !== null}
            onPress={() => void finish("verify")}
          />
        ) : (
          <ScenePrimary
            label="Siguiente"
            onPress={() => {
              void Haptics.selectionAsync();
              setIndex(index + 1);
            }}
          />
        )}
      </View>
    </AuthScene>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  actions: { marginTop: 8 },
  skip: { minHeight: 44, paddingHorizontal: 16, justifyContent: "center", borderRadius: 999, backgroundColor: "#f3f5f9" },
  skipText: { fontFamily: font.medium, fontSize: 15, color: scene.ink },
});
