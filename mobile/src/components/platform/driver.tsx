import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronRight, Circle, CircleCheck } from "lucide-react-native";
import { FavoriteHeart, StarRating } from "@/components/beui/Controls";
import { PressScale } from "@/components/PressScale";
import { api } from "@/lib/api";
import { invalidate } from "@/lib/use-api";
import { appRoute } from "@/lib/routes";
import { money } from "@/lib/format";
import { Collapse } from "@/components/reacticx/BouncyAccordion";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { Button, Empty, Message, useType } from "./ui";
import { Field } from "./forms";
import { parseAmount, percentSavings } from "@/lib/savings";

// Driver pieces: the setup checklist (components/ui/setup-progress), the
// savings card (SavingsCard), a use row with its rating form (UseRow +
// FeedbackForm) and the favorite heart (FavoriteButton).

export type SetupStep = {
  label: string;
  completed: boolean;
  note?: string;
  href?: string;
  action?: string;
};

/** The catalog is still switched off (catalog_live). */
export function ComingSoon() {
  return (
    <Empty title="Próximamente">
      Estamos cerrando los últimos detalles con los comercios aliados. Muy pronto vas a encontrar aquí
      descuentos en combustible, comida y taller.
    </Empty>
  );
}

function go(href?: string) {
  const to = appRoute(href);
  if (to) router.push(to);
}

export function SetupProgress({ steps }: { steps: SetupStep[] }) {
  const { c } = useTheme();
  const done = steps.filter((s) => s.completed).length;
  const next = steps.find((s) => !s.completed);
  return (
    <View
      accessibilityLabel="Configura tu cuenta"
      style={{ gap: 14, padding: 20, borderRadius: 24, backgroundColor: c.surface }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <Text
          accessibilityRole="header"
          style={{ fontFamily: font.semibold, fontSize: 18, letterSpacing: -0.36, color: c.text }}
        >
          Configura tu cuenta
        </Text>
        <Text style={{ fontFamily: font.regular, fontSize: 13, color: c.muted }}>
          {done} de {steps.length} pasos
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: steps.length, now: done, text: done + " de " + steps.length + " pasos" }}
        style={{ height: 8, borderRadius: 999, overflow: "hidden", backgroundColor: c.surface2 }}
      >
        <View
          style={{
            width: (done / steps.length) * 100 + "%",
            height: "100%",
            borderRadius: 999,
            backgroundColor: c.greenLine,
          }}
        />
      </View>
      <View>
        {steps.map((step) => {
          const current = step === next;
          const link = Boolean(step.href && !step.completed && appRoute(step.href));
          const body = (
            <>
              {step.completed ? (
                <CircleCheck size={20} color={c.greenText} />
              ) : (
                <Circle size={20} color={c.muted} />
              )}
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: current ? font.semibold : font.regular,
                    fontSize: 16,
                    lineHeight: 22,
                    color: step.completed || current ? c.text : c.muted,
                  }}
                >
                  {step.label}
                </Text>
                {step.note && (
                  <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.muted }}>
                    {step.note}
                  </Text>
                )}
              </View>
              {link && <ChevronRight size={20} color={c.faint} />}
            </>
          );
          const row = {
            flexDirection: "row" as const,
            alignItems: "center" as const,
            gap: 12,
            minHeight: 44,
            paddingVertical: 6,
          };
          return link ? (
            <PressScale key={step.label} onPress={() => go(step.href)} accessibilityRole="link" style={row}>
              {body}
            </PressScale>
          ) : (
            <View key={step.label} style={row}>
              {body}
            </View>
          );
        })}
      </View>
      {next?.href && next.action && appRoute(next.href) && (
        <Button label={next.action} onPress={() => go(next.href)} />
      )}
    </View>
  );
}

export type Use = {
  id: string;
  benefit_title: string;
  business_name: string;
  savings_amount: number | null;
  date_label: string;
  can_rate: boolean;
  /** A percentage use waiting for "¿Cuánto pagaste?" (missing from older servers). */
  paid?: { percent: number; cap: number | null } | null;
};

/**
 * "¿Cuánto pagaste?" after a percentage benefit (exact savings, December 18,
 * 2026): the driver writes what they paid with the discount, sees the exact
 * saving as they type, and saves it. The counter never has to.
 */
export function PaidForm({
  id,
  percent,
  cap,
  onCard = false,
  onSaved,
}: {
  id: string;
  percent: number;
  cap: number | null;
  onCard?: boolean;
  onSaved?: (savings: number | null) => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const amount = parseAmount(text);
  const preview = amount === null ? null : percentSavings(amount, percent, cap);

  async function save() {
    if (amount === null) {
      setError("Escribe cuánto pagaste, por ejemplo 45.50.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const r = await api<{ message: string; savings: number | null }>("/api/app/driver/paid", {
        method: "POST",
        body: { id, amount },
      });
      invalidate("/api/app/driver/history");
      invalidate("/api/app/driver/home");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(r.message);
      onSaved?.(r.savings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar el monto.");
    } finally {
      setPending(false);
    }
  }

  if (done) return <Message kind="success">{done}</Message>;
  return (
    <View style={{ gap: 12, alignSelf: "stretch" }}>
      <Field
        label="¿Cuánto pagaste?"
        value={text}
        onChangeText={(v) => setText(v.replace(/[^\d.,]/g, "").slice(0, 9))}
        keyboardType="decimal-pad"
        placeholder="0.00"
        onCard={onCard}
        hint={
          preview !== null
            ? "Ahorraste " + money(preview) + " con el " + percent + "%."
            : "Lo que pagaste con el descuento. Así calculamos tu ahorro exacto."
        }
      />
      {error ? <Message kind="error">{error}</Message> : null}
      <Button label="Guardar" onPress={() => void save()} disabled={pending || amount === null} loading={pending} />
    </View>
  );
}

/** One use in `.rp-list`; "Calificar este uso" opens the rating form in place. */
export function UseRow({
  r,
  last,
  rate = false,
  full = false,
}: {
  r: Use;
  last: boolean;
  rate?: boolean;
  /** Actividad: also "Anota cuánto pagaste" for a percentage use. */
  full?: boolean;
}) {
  const { c } = useTheme();
  const t = useType();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [paidOpen, setPaidOpen] = useState(false);
  // Set once the driver saves "¿Cuánto pagaste?" (the list refetches too).
  const [saved, setSaved] = useState<number | null | undefined>(undefined);
  const amount = saved !== undefined ? saved : r.savings_amount;
  const waiting = Boolean(r.paid) && saved === undefined;
  return (
    <View
      style={{
        paddingVertical: 15,
        gap: 4,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: c.line,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
        <View style={{ flex: 1 }}>
          <Text style={[t.h3, { fontSize: 15.7 }]}>{r.benefit_title}</Text>
          <Text style={{ fontFamily: font.regular, fontSize: 13.8, lineHeight: 20.6, color: c.muted }}>
            {r.business_name} · {r.date_label}
          </Text>
        </View>
        <Text
          style={{
            fontFamily: font.semibold,
            fontSize: 16,
            color: amount === null ? c.muted : c.greenText,
          }}
        >
          {amount === null ? (waiting ? "Sin monto" : "Usado") : money(amount)}
        </Text>
      </View>
      {full && waiting && r.paid ? (
        <>
          <PressScale
            onPress={() => setPaidOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: paidOpen }}
            style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}
          >
            <Text style={{ fontFamily: font.semibold, fontSize: 14.1, color: c.greenText }}>Anota cuánto pagaste</Text>
          </PressScale>
          <Collapse open={paidOpen}>
            <View style={{ marginTop: 8, marginBottom: 6 }}>
              <PaidForm id={r.id} percent={r.paid.percent} cap={r.paid.cap} onSaved={setSaved} />
            </View>
          </Collapse>
        </>
      ) : null}
      {rate &&
        (done ? (
          <View style={{ marginTop: 8, marginBottom: 6 }}>
            <Message kind="success">{done}</Message>
          </View>
        ) : (
          <>
            <PressScale
              onPress={() => setOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}
            >
              <Text style={{ fontFamily: font.semibold, fontSize: 14.1, color: c.greenText }}>
                Calificar este uso
              </Text>
            </PressScale>
            <Collapse open={open}>
              <FeedbackForm id={r.id} onDone={setDone} />
            </Collapse>
          </>
        ))}
    </View>
  );
}

function FeedbackForm({ id, onDone }: { id: string; onDone: (message: string) => void }) {
  const { c, mode } = useTheme();
  const [rating, setRating] = useState(0);
  const [applied, setApplied] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const legend = { fontFamily: font.medium, fontSize: 14.1, color: c.text, marginBottom: 8 };

  async function send() {
    if (!rating || applied === null) {
      setError("Elige las estrellas y si te aplicaron el beneficio.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await api<{ message: string }>("/api/app/driver/feedback", {
        method: "POST",
        body: { id, rating, applied, comment },
      });
      invalidate("/api/app/driver/history");
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onDone(result.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar tu opinión.");
      setPending(false);
    }
  }

  return (
    <View style={{ gap: 16, marginTop: 8, marginBottom: 6 }}>
      <View>
        <Text style={legend}>¿Cómo te fue?</Text>
        {/* beUI's Star Rating (December 17, 2026): tap or drag; the stars
            fill in a wave and the chosen one pops with sparks. */}
        <StarRating value={rating} onChange={setRating} litColor={c.chartBar} emptyColor={mode === "dark" ? c.lineStrong : c.surface2} />
      </View>
      <View>
        <Text style={legend}>¿Te aplicaron el beneficio?</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            { value: true, label: "Sí" },
            { value: false, label: "No" },
          ].map((option) => {
            const checked = applied === option.value;
            return (
              <PressScale
                key={option.label}
                onPress={() => setApplied(option.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                style={{
                  minHeight: 40,
                  paddingHorizontal: 18,
                  borderRadius: 999,
                  justifyContent: "center",
                  backgroundColor: checked ? c.text : c.raised,
                }}
              >
                <Text style={{ fontFamily: font.medium, fontSize: 14.7, color: checked ? c.bg : c.text }}>
                  {option.label}
                </Text>
              </PressScale>
            );
          })}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text style={{ fontFamily: font.medium, fontSize: 14.1, color: c.text }}>Comentario (opcional)</Text>
        <TextInput
          value={comment}
          onChangeText={setComment}
          multiline
          maxLength={500}
          accessibilityLabel="Comentario (opcional)"
          placeholderTextColor={c.faint}
          style={{
            minHeight: 120,
            paddingHorizontal: 16,
            paddingVertical: 14,
            borderRadius: 16,
            backgroundColor: c.raised,
            fontFamily: font.regular,
            fontSize: 16,
            color: c.text,
            textAlignVertical: "top",
          }}
        />
      </View>
      {error && <Message kind="error">{error}</Message>}
      <Button label={pending ? "Enviando…" : "Enviar"} onPress={send} disabled={pending} />
    </View>
  );
}

/** Heart toggle for a benefit or a business; lights up before the server answers. */
export function FavoriteButton({
  kind,
  id,
  saved,
  name,
  onCard = false,
  onChange,
}: {
  kind: "benefit" | "business";
  id: string;
  saved: boolean;
  name: string;
  onCard?: boolean;
  onChange?: (saved: boolean) => void;
}) {
  const { c } = useTheme();
  const [on, setOn] = useState(saved);
  const [last, setLast] = useState(saved);
  if (saved !== last) {
    setLast(saved);
    setOn(saved);
  }
  async function toggle() {
    const next = !on;
    setOn(next);
    onChange?.(next);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await api("/api/app/driver/favorites", { method: "POST", body: { kind, id, saved: next } });
      invalidate("/api/app/driver/benefits");
      invalidate("/api/app/driver/directory");
    } catch {
      setOn(!next);
      onChange?.(!next);
    }
  }
  // beUI's Like Button (December 17, 2026): the heart dips, its fill blooms
  // from the centre and a ring of sparks flies out.
  return (
    <FavoriteHeart
      on={on}
      onToggle={() => void toggle()}
      label={(on ? "Quitar de favoritos: " : "Guardar en favoritos: ") + name}
      color={c.greenText}
      idle={c.text}
      background={onCard ? c.raised : c.surface}
    />
  );
}
