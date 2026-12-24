import * as Haptics from "expo-haptics";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Badge, Button, Message, Muted, SubHeader } from "@/components/platform/ui";
import { Field, FieldLabel, Select } from "@/components/platform/forms";
import { MANAGE_PATH, type Manage } from "@/components/platform/manage";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/lib/use-api";
import { categories } from "@/lib/format";
import { useLeaveGuard } from "@/lib/use-leave-guard";
import { placeName } from "@/lib/map-area";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Información del comercio (MerchantInfo on the web).
function InfoForm({ data, onSaved }: { data: Manage; onSaved: () => void }) {
  const { c } = useTheme();
  const { branches = [], ...info } = data.info;
  const [form, setForm] = useState(info);
  // The screen opens with what was saved on the phone: the server's answer
  // replaces it, unless something was already typed.
  const [shown, setShown] = useState(data);
  const [edited, setEdited] = useState(false);
  if (data !== shown) {
    setShown(data);
    if (!edited) setForm(info);
  }
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  useLeaveGuard(edited && !pending);
  // What is typed while a save is on its way isn't saved yet.
  const typed = useRef(0);
  const set = (key: keyof typeof info) => (value: string) => {
    typed.current++;
    setEdited(true);
    setForm((f) => ({ ...f, [key]: value }));
  };

  async function save() {
    const sent = typed.current;
    setPending(true);
    setResult(null);
    try {
      const r = await api<{ message: string }>("/api/app/business/info", {
        method: "POST",
        body: form,
        business: data.business_id,
      });
      setResult({ kind: "success", text: r.message });
      if (typed.current === sent) setEdited(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidate("/api/app/business/home");
      invalidate(MANAGE_PATH);
      onSaved();
    } catch (e) {
      setResult({ kind: "error", text: e instanceof Error ? e.message : "No pudimos guardar los datos." });
    } finally {
      setPending(false);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <Muted>
        Descripción y teléfono se actualizan al instante. Los cambios de nombre, dirección o categoría los revisa
        RidePerks antes de publicarlos.
      </Muted>
      {data.pending_change && <Badge label="Tienes un cambio pendiente de aprobación" tone="plain" />}
      <Field label="Nombre" value={form.name} onChangeText={set("name")} maxLength={120} />
      <Field label="Descripción" value={form.description} onChangeText={set("description")} multiline maxLength={2000} />
      <Field label="Dirección" value={form.address} onChangeText={set("address")} maxLength={250} grow />
      {branches.length > 0 && (
        <View style={{ gap: 8 }}>
          <FieldLabel>Sucursales</FieldLabel>
          {branches.map((r, i) => (
            <View key={i}>
              <Text style={{ fontFamily: font.semibold, fontSize: 15, color: c.text }}>
                {placeName({ label: r.label, main: false })}
              </Text>
              <Muted>{r.address}</Muted>
            </View>
          ))}
          <Muted>Para agregar o cambiar sucursales, escríbenos desde Ayuda.</Muted>
        </View>
      )}
      <Field label="Teléfono" value={form.phone} onChangeText={set("phone")} keyboardType="phone-pad" maxLength={24} />
      <Select
        label="Categoría"
        value={form.category}
        onChange={set("category")}
        options={Object.entries(categories).map(([id, label]) => ({ id, label }))}
      />
      {result && <Message kind={result.kind}>{result.text}</Message>}
      <Button label={pending ? "Guardando…" : "Guardar información"} onPress={save} disabled={pending} />
    </View>
  );
}

export default function InfoScreen() {
  const { data, error, reload, refresh } = useApi<Manage>(MANAGE_PATH);
  return (
    <Screen>
      <SubHeader title="Información del comercio" />
      {!data ? (
        error ? (
          <LoadError message={error} onRetry={reload} />
        ) : (
          <Loading />
        )
      ) : (
        <InfoForm data={data} onSaved={() => void refresh()} />
      )}
    </Screen>
  );
}
