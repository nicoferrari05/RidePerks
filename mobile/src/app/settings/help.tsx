import { useState } from "react";
import { View } from "react-native";
import * as Haptics from "expo-haptics";
import { Screen } from "@/components/platform/Screen";
import { openLink } from "@/lib/open-link";
import { Button, H2, Message, Muted, Panel, SubHeader, TextLink } from "@/components/platform/ui";
import { BouncyAccordion } from "@/components/reacticx/BouncyAccordion";
import { Field, Select } from "@/components/platform/forms";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useSession } from "@/lib/session";

// Ayuda (/driver/help: HelpView + SupportForm on the web).

const FAQ = [
  [
    "¿Cómo uso un beneficio?",
    "Abre el beneficio y genera tu código cuando estés en el comercio. Vence en dos minutos y sirve una sola vez. El comercio lo escanea para confirmarlo.",
  ],
  [
    "¿Por qué no puedo generar un código?",
    "Tu cuenta debe estar verificada y tu membresía activa. También puede que el beneficio haya vencido o que llegaras al límite del mes.",
  ],
  [
    "¿Cuánto cuesta RidePerks?",
    "El registro es gratis. La membresía cuesta $15 al mes, o $150 por un año en un solo pago. Cada pago se confirma con Yappy, sin cargos automáticos.",
  ],
  [
    "¿No aparece mi ahorro?",
    "Se registra cuando el comercio confirma tu código. Los descuentos sin monto fijo aparecen como usos, sin sumar un ahorro estimado.",
  ],
];

const TOPICS = [
  { id: "benefit", label: "Un beneficio o comercio" },
  { id: "account", label: "Mi cuenta o verificación" },
  { id: "privacy", label: "Acceso o corrección de mis datos" },
  { id: "delete", label: "Eliminar mi cuenta y datos" },
] as const;
type Topic = (typeof TOPICS)[number]["id"];

export default function HelpScreen() {
  const { state } = useSession();
  const business = state.status === "signedIn" && state.profile.role === "business";
  const driverHelp = useApi<{ email: string | null; whatsapp?: string | null }>("/api/app/driver/support", !business);
  const businessHome = useApi<{ support_email: string | null }>("/api/app/business/home", business);
  const email = business ? businessHome.data?.support_email : driverHelp.data?.email;
  const whatsapp = business ? null : driverHelp.data?.whatsapp;
  const [topic, setTopic] = useState<Topic>("benefit");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function send() {
    setPending(true);
    setResult(null);
    try {
      const r = await api<{ message: string }>(business ? "/api/app/business/support" : "/api/app/driver/support", {
        method: "POST",
        body: { topic, message },
      });
      setResult({ kind: "success", text: r.message });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setResult({ kind: "error", text: e instanceof Error ? e.message : "No pudimos enviar tu solicitud." });
    } finally {
      setPending(false);
    }
  }

  const sent = result?.kind === "success";
  return (
    <Screen>
      <SubHeader title={business ? "Escríbenos" : "Ayuda"} />
      {whatsapp ? (
        // First, the way they already talk to everyone (December 22, 2026).
        <Panel>
          <H2>Habla con nosotros</H2>
          <Muted>Escríbenos por WhatsApp y te ayudamos.</Muted>
          <Button
            label="Abrir WhatsApp"
            onPress={() => openLink("https://wa.me/" + whatsapp + "?text=" + encodeURIComponent("Hola RidePerks, necesito ayuda con mi cuenta."))}
          />
        </Panel>
      ) : null}
      {!business && (
        <View>
          <H2>Preguntas frecuentes</H2>
          <BouncyAccordion.Root style={{ marginTop: 12 }}>
            {FAQ.map(([q, a]) => (
              <BouncyAccordion.Item key={q} value={q}>
                <BouncyAccordion.Trigger title={q} />
                <BouncyAccordion.Content>{a}</BouncyAccordion.Content>
              </BouncyAccordion.Item>
            ))}
          </BouncyAccordion.Root>
        </View>
      )}
      <View style={{ gap: 12 }}>
        {/* Comercios' own title already says "Escríbenos". */}
        {whatsapp || !business ? <H2>{whatsapp ? "O déjanos un mensaje" : "Escríbenos"}</H2> : null}
        <View style={{ gap: 16 }}>
          <Select<Topic> label="¿En qué podemos ayudarte?" value={topic} onChange={setTopic} options={[...TOPICS]} />
          <Field
            label="Cuéntanos qué necesitas"
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={2000}
          />
          <Muted>No incluyas contraseñas ni datos de pasajeros. Te contactaremos por el WhatsApp de tu perfil.</Muted>
          {result && <Message kind={result.kind}>{result.text}</Message>}
          <Button
            label={pending ? "Enviando…" : "Enviar solicitud"}
            variant={whatsapp ? "secondary" : "default"}
            onPress={send}
            disabled={pending || sent || !message.trim()}
          />
        </View>
      </View>
      {email && <TextLink label={email} onPress={() => openLink("mailto:" + email)} />}
    </Screen>
  );
}
