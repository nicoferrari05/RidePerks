import { useState } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { router, type Href } from "expo-router";
import { listItemIn } from "@/components/motion";
import { PressScale } from "@/components/PressScale";
import { Tray, useTray } from "@/components/reacticx/Tray";
import { BandFigure, GlassStats, NightBand } from "@/components/platform/design";
import { FeedbackForm, UseMark, UseRow, type Use } from "@/components/platform/driver";
import { Glass } from "@/components/platform/Glass";
import { MonthBars, type Month } from "@/components/platform/MonthBars";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, Empty, H1, H2, Muted } from "@/components/platform/ui";
import { money } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { useGrowing } from "@/lib/use-growing";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Actividad (HistoryView on the web): the total saved, month by month, and
// every use by day. Tapping a use opens its detail, where it's rated and
// used again (December 22, 2026; "Calificar" used to repeat on every row).

type History = {
  rows: Use[];
  /** Every use's exact saving, summed by the server (missing from older servers). */
  total?: { total: number; count: number };
  /** Today in Panama, "2026-12-22" (missing from older servers). */
  today?: string;
};

const cents = (rows: Use[]) => rows.reduce((s, r) => s + Math.round(Number(r.savings_amount || 0) * 100), 0) / 100;
const noon = (day: string) => new Date(day + "T12:00:00Z");
const written = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-PA", { timeZone: "UTC", ...o }).format(noon(day));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Hoy", "Ayer", "Viernes 18 de diciembre". */
function dayTitle(day: string, today?: string) {
  if (day === today) return "Hoy";
  if (today && day === new Date(noon(today).getTime() - 86400000).toISOString().slice(0, 10)) return "Ayer";
  return capital(written(day, { weekday: "long", day: "numeric", month: "long" }).replace(",", ""));
}

function byDay(rows: Use[]) {
  const groups: { key: string; rows: Use[] }[] = [];
  for (const r of rows) {
    const key = r.day ?? r.date_label;
    const last = groups[groups.length - 1];
    if (last?.key === key) last.rows.push(r);
    else groups.push({ key, rows: [r] });
  }
  return groups;
}

/** The last six months up to this one; none until two of them have a saving. */
function lastMonths(rows: Use[], today: string | undefined, whole: boolean): Month[] {
  if (!today || !rows.some((r) => r.day)) return [];
  const sums = new Map<string, Use[]>();
  for (const r of rows) if (r.day) sums.set(r.day.slice(0, 7), [...(sums.get(r.day.slice(0, 7)) ?? []), r]);
  const [y, m] = today.split("-").map(Number);
  // Only the last 500 uses arrive: the month they start in isn't complete.
  const first = whole ? "" : (rows[rows.length - 1].day ?? "").slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(y, m - 6 + i, 1)).toISOString().slice(0, 7))
    .filter((key) => key > first)
    .map((key) => ({
      key,
      label: written(key + "-01", { month: "short" }).replace(".", ""),
      name: written(key + "-01", { month: "long" }),
      total: cents(sums.get(key) ?? []),
    }));
  return months.filter((x) => x.total > 0).length > 1 ? months : [];
}

export default function HistoryScreen() {
  const { c } = useTheme();
  const { data, error, refreshing, reload } = useApi<History>("/api/app/driver/history");
  const [month, setMonth] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  // The use in the sheet stays drawn while the sheet leaves.
  const [use, setUse] = useState<Use | null>(null);
  // "Calificar" opens the sheet on the rating; a use, on its detail.
  const [start, setStart] = useState<"default" | "rate">("default");
  // The server's answer to the rating.
  const [thanks, setThanks] = useState("");

  const all = data?.rows;
  // No useMemo: the React Compiler keeps these between renders.
  const months = all?.length ? lastMonths(all, data?.today, !data?.total || data.total.count <= all.length) : [];
  const picked = months.find((m) => m.key === month) ?? null;
  const rows = picked ? (all ?? []).filter((r) => r.day?.startsWith(picked.key)) : (all ?? []);
  const list = useGrowing(rows.length, 30);
  const days = byDay(rows.slice(0, list.count));

  if (!data || !all)
    return (
      <Screen tab header={<NightBand title="Actividad" />}>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  if (!all.length)
    return (
      <Screen tab refreshing={refreshing} onRefresh={reload}>
        <H1>Actividad</H1>
        <HistoryEmpty />
      </Screen>
    );

  // The server's exact sum over every use (Inicio's "Total"); an older
  // server sends none, so add the rows up in whole cents.
  const sum = picked ? picked.total : (data.total?.total ?? cents(all));
  const count = picked ? rows.length : (data.total?.count ?? all.length);
  const stats = [
    { label: count === 1 ? "Uso" : "Usos", value: String(count) },
    { label: "Comercios", value: String(new Set(rows.map((r) => r.business_name)).size) },
  ];
  // Ask about the last visit only while it's fresh, and only once at a time.
  const pending = all[0]?.can_rate && !picked ? all[0] : null;
  const show = (r: Use, rate = false) => {
    setUse(r);
    setStart(rate ? "rate" : "default");
    setOpen(true);
  };
  return (
    <Screen
      tab
      onEndReached={list.grow}
      header={
        <NightBand title="Actividad">
          <BandFigure rolling label={picked ? "Ahorraste en " + picked.name : "Ahorro registrado"} value={money(sum)} />
          <View style={{ marginTop: 24 }}>
            {months.length ? (
              <Glass style={{ borderRadius: 24, boxShadow: c.shadow }}>
                <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
                  <MonthBars months={months} selected={picked?.key ?? null} onSelect={setMonth} />
                </View>
                <View style={{ height: 1, marginHorizontal: 16, backgroundColor: c.line }} />
                <View style={{ flexDirection: "row", paddingVertical: 12 }}>
                  {stats.map((s) => (
                    <View key={s.label} accessible accessibilityLabel={s.value + " " + s.label} style={{ flex: 1, flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6 }}>
                      <Text style={{ fontFamily: font.semibold, fontSize: 17, letterSpacing: -0.3, color: c.text, fontVariant: ["tabular-nums"] }}>{s.value}</Text>
                      <Text style={{ fontFamily: font.regular, fontSize: 13.5, color: c.muted }}>{s.label.toLowerCase()}</Text>
                    </View>
                  ))}
                </View>
              </Glass>
            ) : (
              <GlassStats items={stats} />
            )}
          </View>
        </NightBand>
      }
    >
      {pending ? (
        <PressScale
          onPress={() => show(pending, true)}
          scaleTo={0.985}
          accessibilityRole="button"
          accessibilityLabel={"Califica tu visita a " + pending.business_name}
          style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 24, backgroundColor: c.surface }}
        >
          <UseMark use={pending} size={48} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={{ fontFamily: font.semibold, fontSize: 16, letterSpacing: -0.2, color: c.text }}>¿Cómo te fue?</Text>
            <Muted lines={1}>{pending.business_name}</Muted>
          </View>
          <Text style={{ fontFamily: font.semibold, fontSize: 15, color: c.greenText }}>Calificar</Text>
        </PressScale>
      ) : null}
      {days.map((d, g) => (
        <View key={d.key}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 2 }}>
            <Text accessibilityRole="header" style={{ flexShrink: 1, fontFamily: font.semibold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: c.text }}>
              {d.rows[0].day ? dayTitle(d.key, data.today) : d.key}
            </Text>
            {d.rows.length > 1 && cents(d.rows) > 0 ? (
              <Text style={{ fontFamily: font.regular, fontSize: 14.5, color: c.muted, fontVariant: ["tabular-nums"] }}>{money(cents(d.rows))}</Text>
            ) : null}
          </View>
          {d.rows.map((r, i) => (
            <Animated.View key={r.id} entering={g < 3 ? listItemIn(g * 2 + i) : undefined}>
              <UseRow r={r} hour={Boolean(r.day)} last={i === d.rows.length - 1} onPress={() => show(r)} />
            </Animated.View>
          ))}
        </View>
      ))}
      {!picked && all.length === 500 && list.count >= 500 ? <Muted>Se muestran los últimos 500 usos.</Muted> : null}

      <Tray open={open} onOpenChange={setOpen} defaultView={start} label={start === "rate" ? "Califica tu visita" : "Detalle del uso"}>
        <Tray.View id="default">{use ? <UseDetail key={use.id} use={use} onClose={() => setOpen(false)} /> : null}</Tray.View>
        <Tray.View id="rate">{use ? <RateUse key={use.id} use={use} onThanks={setThanks} /> : null}</Tray.View>
        <Tray.View id="thanks">
          <Thanks message={thanks} onClose={() => setOpen(false)} />
        </Tray.View>
      </Tray>
    </Screen>
  );
}

/** A use up close: what it saved, where and when, its rating and a way back
 * to the benefit. */
function UseDetail({ use: r, onClose }: { use: Use; onClose: () => void }) {
  const { c } = useTheme();
  const { setView } = useTray();
  const amount = r.savings_amount;
  return (
    <Tray.Body style={{ gap: 20, paddingTop: 14, paddingBottom: 22 }}>
      <View style={{ alignItems: "center", gap: 10 }}>
        <UseMark use={r} size={64} />
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontFamily: font.regular, fontSize: 14.5, color: c.muted }}>{amount === null ? "Beneficio usado" : "Ahorraste"}</Text>
          {amount === null ? null : (
            <Text style={{ fontFamily: font.semibold, fontSize: 44, lineHeight: 50, letterSpacing: -1.8, color: c.text }}>{money(amount)}</Text>
          )}
        </View>
        <View style={{ alignItems: "center", gap: 2 }}>
          <H2 style={{ textAlign: "center" }}>{r.benefit_title}</H2>
          <Muted style={{ textAlign: "center" }}>{r.business_name}</Muted>
          <Muted style={{ textAlign: "center" }}>{r.date_label + (r.time_label ? ", " + r.time_label : "")}</Muted>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {r.can_rate ? <Button label="Calificar mi visita" onPress={() => setView("rate")} /> : null}
        {r.benefit_id ? (
          <Button
            label="Ver este beneficio"
            variant="secondary"
            onPress={() => {
              onClose();
              router.push(("/benefit/" + r.benefit_id) as Href);
            }}
          />
        ) : null}
      </View>
    </Tray.Body>
  );
}

/** The rating, alone on its sheet so it fits over the keyboard. */
function RateUse({ use: r, onThanks }: { use: Use; onThanks: (message: string) => void }) {
  const { setView } = useTray();
  return (
    <>
      <Tray.Header title="¿Cómo te fue?" subtitle={r.business_name} />
      <Tray.Body style={{ paddingTop: 6, paddingBottom: 22 }}>
        <FeedbackForm
          id={r.id}
          onDone={(message) => {
            onThanks(message);
            setView("thanks");
          }}
        />
      </Tray.Body>
    </>
  );
}

function Thanks({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <Tray.Body style={{ gap: 20, paddingTop: 24, paddingBottom: 22 }}>
      <H2 style={{ textAlign: "center" }}>{message}</H2>
      <Button label="Listo" onPress={onClose} />
    </Tray.Body>
  );
}

function HistoryEmpty() {
  return (
    <Empty
      title="Todavía no tienes usos"
      action={{ label: "Explorar beneficios", onPress: () => router.navigate("/benefits") }}
    >
      Genera un código desde un beneficio y muéstralo en el comercio. Tu ahorro aparecerá aquí cuando lo
      confirmen.
    </Empty>
  );
}
