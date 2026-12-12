import { useState } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { Button, H2, Message, Muted, Panel } from "@/components/platform/ui";
import { Field } from "@/components/platform/forms";
import { api, chooseBusiness } from "@/lib/api";
import { forgetCachedData } from "@/lib/use-api";

/**
 * For someone whose account has no business yet (JoinAsStaff on the web):
 * paste the owner's invitation and start scanning, without leaving the app.
 */
export function JoinAsStaff({ onJoined }: { onJoined: () => Promise<unknown> | void }) {
  const [invite, setInvite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function join() {
    if (pending) return;
    if (!invite.trim()) return setError("Pega el enlace de invitación.");
    setPending(true);
    setError(null);
    try {
      const r = await api<{ business_id: string }>("/api/app/business/staff/join", {
        method: "POST",
        body: { invite: invite.trim() },
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await chooseBusiness(r.business_id);
      forgetCachedData();
      await onJoined();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos conectar. Intenta nuevamente.");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPending(false);
    }
  }

  return (
    <Panel style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <H2>¿Trabajas en un comercio?</H2>
        <Muted>Pega el enlace que te envió el responsable para entrar como personal.</Muted>
      </View>
      <Field
        label="Enlace de invitación"
        value={invite}
        onChangeText={(v) => {
          setInvite(v);
          setError(null);
        }}
        onCard
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        maxLength={2000}
        returnKeyType="done"
        onSubmitEditing={() => void join()}
      />
      {error && <Message kind="error">{error}</Message>}
      <Button label={pending ? "Vinculando…" : "Unirme al comercio"} onPress={() => void join()} disabled={pending} />
    </Panel>
  );
}
