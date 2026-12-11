import { useState } from "react";
import { Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { Loading, Screen } from "@/components/platform/Screen";
import { Button, Message, Muted, SubHeader } from "@/components/platform/ui";
import { Checkbox, Field, Select } from "@/components/platform/forms";
import { DateField } from "@/components/platform/DateField";
import { WEB_URL } from "@/lib/config";
import { useTheme } from "@/theme/theme";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/lib/use-api";
import { categories } from "@/lib/format";
import type { BenefitForm, BusinessBenefits } from "@/components/platform/business";

// Crear un beneficio / Editar propuesta / Proponer cambios
// (MerchantBenefitForm on the web): save a draft or send it for approval.

// Same words as COMPLIANCE_CHECKBOX in lib/platform/compliance.ts (checked
// by tests/compliance-copy.test.mjs). Sending for approval needs it ticked.
const COMPLIANCE_CHECKBOX =
  "Confirmo que mi comercio cumplirá este beneficio tal como está publicado, según el Contrato de Afiliación con RidePerks y las Normas de cumplimiento para comercios.";
const COMPLIANCE_PATH = "/normas-comercios";

/** Today as "YYYY-MM-DD" (local): a benefit can't start or end in the past. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const EMPTY: BenefitForm = {
  title: "",
  discount_label: "",
  description: "",
  category: "otros",
  terms: "",
  savings_amount: "",
  monthly_limit: "",
  valid_from: "",
  valid_until: "",
};

const REVIEWED = [
  "discount_label",
  "terms",
  "category",
  "savings_amount",
  "monthly_limit",
  "valid_from",
  "valid_until",
] as const satisfies readonly (keyof BenefitForm)[];

function Editor({
  initial,
  benefitId,
  revisionId: initialRevision,
  title,
}: {
  initial: BenefitForm;
  benefitId: string;
  revisionId: string;
  title: string;
}) {
  const [form, setForm] = useState(initial);
  const [revisionId, setRevisionId] = useState(initialRevision);
  const [result, setResult] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const { c } = useTheme();
  const set = (key: keyof BenefitForm) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  // A published benefit (December 12, 2026, cláusula CUARTA): the name and
  // the description publish at once; the offer, conditions, category, limit
  // and dates still go to RidePerks, and only those need the checkbox.
  const live = Boolean(benefitId && !initialRevision);
  const reviewed = !live || REVIEWED.some((k) => form[k].trim() !== initial[k].trim());

  async function save(submit: "draft" | "review") {
    setPending(true);
    setResult(null);
    try {
      const r = await api<{ message: string; revision_id: string; submitted: boolean }>(
        "/api/app/business/benefits/save",
        {
          method: "POST",
          body: {
            ...form,
            benefit_id: benefitId,
            revision_id: revisionId,
            submit,
            compliance: submit === "review" && reviewed && accepted,
          },
        },
      );
      setRevisionId(r.revision_id);
      setSubmitted(r.submitted);
      setResult({ kind: "success", text: r.message });
      invalidate("/api/app/business/benefits");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setResult({ kind: "error", text: e instanceof Error ? e.message : "No pudimos guardar." });
    } finally {
      setPending(false);
    }
  }

  return (
    <Screen>
      <SubHeader title={title} />
      <View style={{ gap: 16 }}>
        <Field label="Nombre del beneficio" value={form.title} onChangeText={set("title")} maxLength={140} />
        <Field
          label="Descuento o beneficio ofrecido"
          value={form.discount_label}
          onChangeText={set("discount_label")}
          maxLength={100}
        />
        <Field label="Descripción" value={form.description} onChangeText={set("description")} multiline maxLength={3000} />
        <Select
          label="Categoría"
          value={form.category}
          onChange={set("category")}
          options={Object.entries(categories).map(([id, label]) => ({ id, label }))}
        />
        <Field
          label="Términos, condiciones y restricciones"
          value={form.terms}
          onChangeText={set("terms")}
          multiline
          maxLength={3000}
        />
        <Field
          label="Ahorro fijo por uso, USD (opcional)"
          value={form.savings_amount}
          onChangeText={set("savings_amount")}
          keyboardType="decimal-pad"
          maxLength={9}
          hint="Déjalo vacío si el ahorro depende del consumo o es un porcentaje."
        />
        <Field
          label="Máximo de usos por conductor al mes (opcional)"
          value={form.monthly_limit}
          onChangeText={set("monthly_limit")}
          keyboardType="number-pad"
          maxLength={4}
        />
        <DateField
          label="Disponible desde (opcional)"
          value={form.valid_from}
          onChange={set("valid_from")}
          placeholder="Desde que se publique"
          min={today()}
        />
        <DateField
          label="Disponible hasta (opcional)"
          value={form.valid_until}
          onChange={set("valid_until")}
          placeholder="Sin fecha límite"
          min={form.valid_from > today() ? form.valid_from : today()}
        />
        {live && (
          <Muted>
            El nombre y la descripción se publican al instante. Los cambios al descuento, las condiciones, la
            categoría, el límite o las fechas los aprueba RidePerks.
          </Muted>
        )}
        {reviewed && (
        <Checkbox checked={accepted} onChange={setAccepted} disabled={submitted}>
          {COMPLIANCE_CHECKBOX}{" "}
          <Text
            accessibilityRole="link"
            onPress={() => void WebBrowser.openBrowserAsync(WEB_URL + COMPLIANCE_PATH)}
            style={{ color: c.text, textDecorationLine: "underline" }}
          >
            Leer las normas
          </Text>
        </Checkbox>
        )}
        {result && <Message kind={result.kind}>{result.text}</Message>}
        <View style={{ gap: 10 }}>
          <Button
            label={reviewed ? "Enviar a aprobación" : "Guardar cambios"}
            onPress={() => void save("review")}
            disabled={pending || submitted || (reviewed && !accepted)}
            loading={pending}
          />
          {reviewed && (
            <Button
              label="Guardar borrador"
              variant="secondary"
              size="md"
              onPress={() => void save("draft")}
              disabled={pending || submitted}
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

export default function BenefitEditorScreen() {
  const params = useLocalSearchParams<{ new?: string; benefit?: string; revision?: string }>();
  const { data } = useApi<BusinessBenefits>("/api/app/business/benefits", !params.new);
  if (params.new) return <Editor initial={EMPTY} benefitId="" revisionId="" title="Crear un beneficio" />;
  if (!data)
    return (
      <Screen>
        <SubHeader title="Beneficio" />
        <Loading />
      </Screen>
    );
  if (params.revision) {
    const r = data.revisions.find((x) => x.id === params.revision);
    if (r)
      return <Editor initial={r.payload} benefitId={r.benefit_id || ""} revisionId={r.id} title="Editar propuesta" />;
  }
  const b = data.benefits.find((x) => x.id === params.benefit);
  if (b) return <Editor initial={b.payload} benefitId={b.id} revisionId="" title="Editar beneficio" />;
  return (
    <Screen>
      <SubHeader title="Beneficio" />
      <Message kind="error">Este beneficio ya no está disponible.</Message>
    </Screen>
  );
}
