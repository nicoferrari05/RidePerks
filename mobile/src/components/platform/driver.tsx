import { useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { ChevronRight, Circle, CircleCheck } from "lucide-react-native";
import { FavoriteHeart, StarRating } from "@/components/beui/Controls";
import { PressScale } from "@/components/PressScale";
import { api } from "@/lib/api";
import { invalidate } from "@/lib/use-api";
import { appRoute } from "@/lib/routes";
import { businessInitials, money } from "@/lib/format";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";
import { Button, Empty, Message } from "./ui";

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
  /** Missing from older servers (December 22, 2026). */
  benefit_id?: string | null;
  logo?: string | null;
  /** The Panama day, "2026-12-22", and the hour. */
  day?: string;
  time_label?: string;
};

/** The business in a list of uses: its logo whole on white, or its letters. */
export function UseMark({ use: r, size = 44 }: { use: Use; size?: number }) {
  const { c } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: r.logo ? 1 : 0,
        borderColor: c.line,
        backgroundColor: r.logo ? "#ffffff" : c.greenSoft,
      }}
    >
      {r.logo ? (
        <Image source={{ uri: r.logo }} contentFit="contain" style={{ width: size - 4, height: size - 4 }} />
      ) : (
        <Text allowFontScaling={false} style={{ fontFamily: font.semibold, fontSize: size * 0.34, color: c.greenText }}>
          {businessInitials(r.business_name)}
        </Text>
      )}
    </View>
  );
}

/** One use in a list: the business, what was used and what it saved.
 * Tapping it opens its detail (Actividad). */
export function UseRow({
  r,
  last,
  onPress,
  hour = false,
}: {
  r: Use;
  last: boolean;
  onPress?: () => void;
  /** Under a day's title the hour is enough. */
  hour?: boolean;
}) {
  const { c } = useTheme();
  const amount = r.savings_amount;
  const when = hour && r.time_label ? r.time_label : r.date_label;
  const body = (
    <>
      <UseMark use={r} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={2} style={{ fontFamily: font.semibold, fontSize: 15.7, lineHeight: 20, letterSpacing: -0.15, color: c.text }}>
          {r.benefit_title}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13.8, lineHeight: 19, color: c.muted }}>
          {r.business_name}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.muted }}>
          {when}
        </Text>
      </View>
      <Text style={{ fontFamily: font.semibold, fontSize: 16, color: amount === null ? c.muted : c.greenText, fontVariant: ["tabular-nums"] }}>
        {amount === null ? "Usado" : money(amount)}
      </Text>
    </>
  );
  const style = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 14,
    paddingVertical: 13,
    borderBottomWidth: last ? 0 : 1,
    borderBottomColor: c.line,
  };
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.985}
      accessibilityRole="button"
      accessibilityLabel={[r.benefit_title, r.business_name, when, amount === null ? "Usado" : "Ahorraste " + money(amount)].join(", ")}
      style={style}
    >
      {body}
    </PressScale>
  );
}

/** Stars, whether it was applied, and an optional comment (a use's detail). */
export function FeedbackForm({ id, onDone }: { id: string; onDone: (message: string) => void }) {
  const { c, mode } = useTheme();
  const [rating, setRating] = useState(0);
  const [applied, setApplied] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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
    // Short enough to stay whole over the keyboard on a 6.1" iPhone.
    <View style={{ gap: 14 }}>
      {/* beUI's Star Rating (December 17, 2026): tap or drag; the stars fill
          in a wave and the chosen one pops with sparks. */}
      <StarRating
        centered
        size={46}
        gap={8}
        value={rating}
        onChange={(n) => {
          setRating(n);
          setError(null);
        }}
        litColor={c.chartBar}
        emptyColor={mode === "dark" ? c.lineStrong : "#d3dae5"}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ flex: 1, fontFamily: font.medium, fontSize: 15.5, lineHeight: 21, color: c.text }}>¿Te aplicaron el beneficio?</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", padding: 3, borderRadius: 999, backgroundColor: c.surface }}>
          {[
            { value: true, label: "Sí" },
            { value: false, label: "No" },
          ].map((option) => {
            const checked = applied === option.value;
            return (
              <PressScale
                key={option.label}
                onPress={() => {
                  setApplied(option.value);
                  setError(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                style={{
                  minHeight: 44,
                  minWidth: 58,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: checked ? c.text : "transparent",
                }}
              >
                <Text style={{ fontFamily: font.medium, fontSize: 15.5, color: checked ? c.bg : c.text }}>{option.label}</Text>
              </PressScale>
            );
          })}
        </View>
      </View>
      <TextInput
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={500}
        accessibilityLabel="Comentario (opcional)"
        placeholder="Comentario (opcional)"
        placeholderTextColor={c.muted}
        style={{
          height: 62,
          paddingHorizontal: 16,
          paddingTop: 11,
          paddingBottom: 11,
          borderRadius: 18,
          backgroundColor: c.surface,
          fontFamily: font.regular,
          fontSize: 16,
          color: c.text,
          textAlignVertical: "top",
        }}
      />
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
      Alert.alert(
        next ? "No pudimos guardarlo" : "No pudimos quitarlo",
        "Revisa tu conexión e intenta nuevamente.",
      );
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
