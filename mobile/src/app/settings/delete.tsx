import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Trash2 } from "lucide-react-native";
import { PressScale } from "@/components/PressScale";
import { Screen } from "@/components/platform/Screen";
import { Message, SubHeader, useType } from "@/components/platform/ui";
import { PasswordField } from "@/components/platform/forms";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Eliminar cuenta (/account/delete on the web). Asks for the password, then
// the system alert "¿Eliminar tu cuenta para siempre?" is the confirmation.

const DELETED = "Tu cuenta fue eliminada. Gracias por haber sido parte de RidePerks.";

export default function DeleteScreen() {
  const t = useType();
  const { c } = useTheme();
  const { endSession, state } = useSession();
  const business = state.status === "signedIn" && state.profile.role === "business";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function remove() {
    setPending(true);
    setError(null);
    try {
      await api("/api/app/account/delete", { method: "POST", body: { password, confirm: true } });
      await endSession(DELETED, "success");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar.");
      setPending(false);
    }
  }

  function ask() {
    if (!password) return setError("Escribe tu contraseña.");
    Alert.alert("¿Eliminar tu cuenta para siempre?", "No se puede deshacer.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Eliminar", style: "destructive", onPress: () => void remove() },
    ], { cancelable: true });
  }

  // Short on purpose (the user, December 17, 2026: too much text; Apple's
  // HIG: say what happens in a few words, confirm a destructive action
  // once). The confirmation is the system alert, so there's no checkbox.
  const bullet = { fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: c.text };
  const bullets = [
    "No podrás volver a entrar con este correo.",
    "Borramos tus datos personales.",
    "Tus usos y pagos se guardan sin tu nombre.",
    business ? "Tu comercio sigue publicado hasta que lo demos de baja." : "Tu membresía no se reembolsa.",
  ];
  return (
    <Screen>
      <SubHeader title="Eliminar cuenta" />
      <View style={{ gap: 6 }}>
        <Text style={t.h1} accessibilityRole="header">
          ¿Eliminar tu cuenta?
        </Text>
        <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: c.muted }}>
          Esto no se puede deshacer.
        </Text>
      </View>
      <View style={{ gap: 10 }}>
        {bullets.map((b) => (
          <View key={b} style={{ flexDirection: "row", gap: 10 }}>
            <Text style={[bullet, { color: c.muted }]}>•</Text>
            <Text style={[bullet, { flex: 1 }]}>{b}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 16 }}>
        <PasswordField label="Tu contraseña" value={password} onChangeText={setPassword} />
        {error && <Message kind="error">{error}</Message>}
        <PressScale
          onPress={ask}
          disabled={pending}
          accessibilityRole="button"
          accessibilityState={{ disabled: pending, busy: pending }}
          style={{
            minHeight: 52,
            borderRadius: 999,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            backgroundColor: c.danger,
            opacity: pending ? 0.45 : 1,
          }}
        >
          <Trash2 size={16} color="#ffffff" />
          <Text style={{ fontFamily: font.medium, fontSize: 15, color: "#ffffff" }}>
            {pending ? "Eliminando…" : "Eliminar mi cuenta"}
          </Text>
        </PressScale>
      </View>
    </Screen>
  );
}
