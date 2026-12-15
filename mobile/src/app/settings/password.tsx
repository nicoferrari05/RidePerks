import { useState } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { Screen } from "@/components/platform/Screen";
import { Button, Message, Muted, SubHeader } from "@/components/platform/ui";
import { PasswordField } from "@/components/platform/forms";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";

// Contraseña (/driver/password, PasswordForm on the web). The server ends
// every session of the account once the password changes, so the app signs
// out and its sign-in screen shows the server's message.
export default function PasswordScreen() {
  const { signOut } = useSession();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    setResult(null);
    try {
      const r = await api<{ message: string }>("/api/app/account/password", {
        method: "POST",
        body: { current, password, confirmation },
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await signOut(r.message, "success");
      return;
    } catch (e) {
      setResult({ kind: "error", text: e instanceof Error ? e.message : "No pudimos conectar." });
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <SubHeader title="Contraseña" />
      <Muted>Elige una contraseña larga que no uses en otros servicios.</Muted>
      <View style={{ gap: 16 }}>
        <PasswordField
          label="Contraseña actual"
          value={current}
          onChangeText={setCurrent}
        />
        <PasswordField
          label="Nueva contraseña"
          value={password}
          onChangeText={setPassword}
          newPassword
          strength
        />
        <PasswordField
          label="Repite la contraseña"
          value={confirmation}
          onChangeText={setConfirmation}
          newPassword
        />
        {result && <Message kind={result.kind}>{result.text}</Message>}
        <Button label={pending ? "Guardando…" : "Actualizar contraseña"} onPress={save} disabled={pending} />
        <Muted>¿No recuerdas la actual? Cierra sesión y toca «Olvidé mi contraseña».</Muted>
      </View>
    </Screen>
  );
}
