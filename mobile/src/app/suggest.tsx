import { useState } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { Screen } from "@/components/platform/Screen";
import { Button, Message, Muted, SubHeader } from "@/components/platform/ui";
import { Field } from "@/components/platform/forms";
import { api } from "@/lib/api";

// "¿Falta un comercio?" (#12; SuggestBusiness on the web): the driver names
// a business they want, and the team sees it in admin → Ayuda.
export default function SuggestScreen() {
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function send() {
    setPending(true);
    setResult(null);
    try {
      const r = await api<{ message: string }>("/api/app/driver/suggest", {
        method: "POST",
        body: { name, area, note },
      });
      setResult({ kind: "success", text: r.message });
      setName("");
      setArea("");
      setNote("");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setResult({ kind: "error", text: e instanceof Error ? e.message : "No pudimos enviar tu pedido." });
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <SubHeader title="Pedir un comercio" />
      <Muted>Dinos dónde te gustaría ahorrar y hablamos con ese comercio.</Muted>
      <View style={{ gap: 16 }}>
        <Field label="Nombre del comercio" value={name} onChangeText={(v) => {
            setName(v);
            setResult(null);
          }} maxLength={120} autoCapitalize="words" />
        <Field label="Zona o dirección (opcional)" value={area} onChangeText={setArea} maxLength={120} />
        <Field label="Comentario (opcional)" value={note} onChangeText={setNote} multiline maxLength={500} />
        {result && <Message kind={result.kind}>{result.text}</Message>}
        <Button
          label={pending ? "Enviando…" : "Enviar pedido"}
          onPress={send}
          disabled={pending || name.trim().length < 2}
        />
      </View>
    </Screen>
  );
}
