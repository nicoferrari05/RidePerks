import { useRef, useState } from "react";
import { Text, View, type TextInputInstance } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, Message, Muted, SubHeader } from "@/components/platform/ui";
import { Checkbox, Field, Select } from "@/components/platform/forms";
import { DateField } from "@/components/platform/DateField";
import { WEB_URL } from "@/lib/config";
import { useTheme } from "@/theme/theme";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/lib/use-api";
import { offerPush } from "@/lib/push";
import { useLeaveGuard } from "@/lib/use-leave-guard";
import { categories } from "@/lib/format";
import type { BenefitForm, BusinessBenefits } from "@/components/platform/business";
import { SAVINGS_KINDS, SAVINGS_KIND_LABELS, percentSaving, readAmount, savingsProblem, type SavingsKind } from "@/lib/savings";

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
  savings_kind: "",
  savings_amount: "",
  regular_price: "",
  special_price: "",
  savings_percent: "",
  savings_cap: "",
  monthly_limit: "",
  valid_from: "",
  valid_until: "",
};

/** What a benefit can't go without, in the order of the page, and the shortest the server takes. */
const NEEDED = [
  ["title", 2, "Escribe el nombre del beneficio."],
  ["discount_label", 2, "Escribe qué ofreces, por ejemplo 10% de descuento."],
  ["description", 5, "Cuenta en qué consiste."],
  ["terms", 5, "Escribe las condiciones, por ejemplo: no aplica con otras promociones."],
] as const;
type Needed = (typeof NEEDED)[number][0];

const AMOUNTS = ["savings_amount", "regular_price", "special_price", "savings_percent", "savings_cap"] as const;

/** What was typed as a number; NaN (which no rule accepts) when it isn't one. */
const num = (s: string) => (s.trim() === "" ? "" : (readAmount(s) ?? NaN));

const REVIEWED = [
  "discount_label",
  "terms",
  "category",
  "savings_kind",
  "savings_amount",
  "regular_price",
  "special_price",
  "savings_percent",
  "savings_cap",
  "monthly_limit",
  "valid_from",
  "valid_until",
] as const satisfies readonly (keyof BenefitForm)[];

/**
 * "¿Cómo ahorra el conductor?" (exact savings, December 18, 2026): the kind,
 * then only the fields it needs, and the saving drivers will see. Same
 * fields and rules as SavingsFields on the web.
 */
function SavingsEditor({
  form,
  set,
}: {
  form: BenefitForm;
  set: (key: keyof BenefitForm) => (value: string) => void;
}) {
  // Before exact savings, a fixed saving meant a dollar discount.
  const kind = (SAVINGS_KINDS as readonly string[]).includes(form.savings_kind)
    ? (form.savings_kind as SavingsKind)
    : form.savings_amount
      ? "amount"
      : "";
  const money = (key: keyof BenefitForm, label: string, hint?: string) => (
    <Field
      label={label}
      value={form[key]}
      onChangeText={(v) => set(key)(v.replace(/[^\d.,]/g, ""))}
      keyboardType="decimal-pad"
      maxLength={12}
      hint={hint}
    />
  );
  const problem = kind
    ? savingsProblem({
        savings_kind: kind,
        savings_amount: num(form.savings_amount),
        regular_price: num(form.regular_price),
        special_price: num(form.special_price),
        savings_percent: num(form.savings_percent),
        savings_cap: num(form.savings_cap),
      })
    : null;
  const usd = (v: number | "") => "$" + Number(v).toFixed(2);
  const summary =
    !kind || problem
      ? null
      : "Cada uso suma " +
        usd(
          kind === "amount"
            ? num(form.savings_amount)
            : kind === "free"
              ? num(form.regular_price)
              : kind === "percent"
                ? (percentSaving(
                    Number(num(form.regular_price)),
                    Number(num(form.savings_percent)),
                    form.savings_cap.trim() ? Number(num(form.savings_cap)) : null,
                  ) ?? 0)
                : Number(num(form.regular_price)) - Number(num(form.special_price)),
        ) +
        " al ahorro del conductor.";
  const typed = [form.savings_amount, form.regular_price, form.special_price, form.savings_percent].some((x) =>
    x.trim(),
  );
  return (
    <View style={{ gap: 16 }}>
      <Select
        label="¿Cómo ahorra el conductor?"
        value={kind}
        onChange={(v) => set("savings_kind")(v)}
        placeholder="Elige una opción"
        options={SAVINGS_KINDS.map((id) => ({ id, label: SAVINGS_KIND_LABELS[id] }))}
      />
      {kind === "amount" && money("savings_amount", "Descuento por uso, USD", "Lo que el conductor deja de pagar cada vez.")}
      {kind === "free" &&
        money(
          "regular_price",
          "¿Cuánto costaría sin el beneficio? USD",
          "El precio regular de lo que se regala. Es el ahorro del conductor.",
        )}
      {kind === "price" && (
        <>
          {money("regular_price", "Precio regular, USD")}
          {money("special_price", "Precio con RidePerks, USD")}
        </>
      )}
      {kind === "percent" && (
        <>
          {money("regular_price", "Precio regular, USD", "El precio real sin descuento, por ejemplo lo que cuesta la alineación.")}
          {money("savings_percent", "Porcentaje de descuento", "Por ejemplo, 10 para un 10%.")}
          {money("savings_cap", "Tope de ahorro por uso, USD (opcional)", "Si el descuento tiene un máximo.")}
        </>
      )}
      {problem && typed ? <Muted>{problem}</Muted> : summary ? <Message kind="success">{summary}</Message> : null}
    </View>
  );
}

function Editor({
  initial,
  benefitId,
  revisionId: initialRevision,
  title,
  business,
}: {
  initial: BenefitForm;
  benefitId: string;
  revisionId: string;
  title: string;
  /** The business it belongs to. */
  business?: string;
}) {
  // EMPTY first: a server from before exact savings sends no savings fields.
  const [form, setForm] = useState<BenefitForm>({ ...EMPTY, ...initial });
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
  const start = { ...EMPTY, ...initial };
  const reviewed = !live || REVIEWED.some((k) => form[k].trim() !== start[k].trim());

  // Unsaved changes are asked about before leaving; what was sent isn't.
  const [kept, setKept] = useState(JSON.stringify(form));
  useLeaveGuard(!submitted && !pending && JSON.stringify(form) !== kept);
  // After a try, each empty field says so itself and the first one opens:
  // the message at the foot was two screens below them.
  const [tried, setTried] = useState(false);
  const fields = useRef<Partial<Record<Needed, TextInputInstance | null>>>({});
  const missing = (key: Needed) => {
    const [, least, text] = NEEDED.find(([k]) => k === key)!;
    return tried && form[key].trim().length < least ? text : null;
  };

  async function save(submit: "draft" | "review") {
    const first = NEEDED.find(([key, least]) => form[key].trim().length < least);
    if (first) {
      setTried(true);
      setResult(null);
      fields.current[first[0]]?.focus();
      return;
    }
    setPending(true);
    setResult(null);
    try {
      const r = await api<{ message: string; revision_id: string; submitted: boolean }>(
        "/api/app/business/benefits/save",
        {
          method: "POST",
          business,
          body: {
            ...form,
            // As plain numbers; one that can't be read goes as typed, and the
            // server says which field it is.
            ...Object.fromEntries(AMOUNTS.map((key) => [key, String(readAmount(form[key]) ?? form[key])])),
            // A benefit from before exact savings with a fixed saving.
            savings_kind: form.savings_kind || (form.savings_amount ? "amount" : ""),
            benefit_id: benefitId,
            revision_id: revisionId,
            submit,
            compliance: submit === "review" && reviewed && accepted,
          },
        },
      );
      setKept(JSON.stringify(form));
      setRevisionId(r.revision_id);
      setSubmitted(r.submitted);
      setResult({ kind: "success", text: r.message });
      invalidate("/api/app/business/benefits");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (r.submitted) void offerPush();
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
        <Field
          ref={(el) => void (fields.current.title = el)}
          label="Nombre del beneficio"
          value={form.title}
          onChangeText={set("title")}
          maxLength={140}
          error={missing("title")}
        />
        <Field
          label="Descuento o beneficio ofrecido"
          value={form.discount_label}
          onChangeText={set("discount_label")}
          maxLength={100}
          ref={(el) => void (fields.current.discount_label = el)}
          error={missing("discount_label")}
        />
        <Field
          ref={(el) => void (fields.current.description = el)}
          label="Descripción"
          value={form.description}
          onChangeText={set("description")}
          multiline
          maxLength={3000}
          error={missing("description")}
        />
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
          ref={(el) => void (fields.current.terms = el)}
          error={missing("terms")}
        />
        <SavingsEditor form={form} set={set} />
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
            El nombre y la descripción se publican al instante. Los cambios al descuento, el ahorro, las
            condiciones, la categoría, el límite o las fechas los aprueba RidePerks.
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
  const params = useLocalSearchParams<{ new?: string; benefit?: string; revision?: string; business?: string }>();
  const { data, error, reload } = useApi<BusinessBenefits>("/api/app/business/benefits", !params.new);
  if (params.new) return <Editor initial={EMPTY} benefitId="" revisionId="" title="Crear un beneficio" business={params.business} />;
  if (!data)
    return (
      <Screen>
        <SubHeader title="Beneficio" />
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );
  if (params.revision) {
    const r = data.revisions.find((x) => x.id === params.revision);
    if (r)
      return <Editor initial={r.payload} benefitId={r.benefit_id || ""} revisionId={r.id} title="Editar propuesta" business={data.business_id} />;
  }
  const b = data.benefits.find((x) => x.id === params.benefit);
  if (b) return <Editor initial={b.payload} benefitId={b.id} revisionId="" title="Editar beneficio" business={data.business_id} />;
  return (
    <Screen>
      <SubHeader title="Beneficio" />
      <Message kind="error">Este beneficio ya no está disponible.</Message>
    </Screen>
  );
}
