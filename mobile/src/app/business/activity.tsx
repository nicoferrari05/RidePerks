import { useState } from "react";
import { Text, View } from "react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Download } from "lucide-react-native";
import { Button, Empty, List, Message, Muted, SectionHead, Segmented, useType } from "@/components/platform/ui";
import { BandFigure, GlassStats, NightBand, StatTile, TileRow } from "@/components/platform/design";
import { api } from "@/lib/api";
import { shareTextFile } from "@/lib/share-file";
import { BarChart, type Bar } from "@/components/platform/business";
import { useApi } from "@/lib/use-api";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Actividad for owners (ActivityView + BusinessMetrics on the web).

type Period = "7" | "30" | "month" | "previous";
type Activity = {
  period: Period;
  drivers: number;
  next_milestone: number;
  uses: number;
  savings: string;
  valued_uses: number;
  top_benefit: string | null;
  /** Missing on older servers. */
  results?: { new_drivers: number; returning: string; sales: string | null } | null;
  chart: { title: string; bars: Bar[] };
  feedback: { count: number; avg: number | null; notApplied: number };
  recent: { id: string; benefit_title: string; date_label: string; via_pin: boolean }[];
};

const PERIODS: { id: Period; label: string }[] = [
  { id: "7", label: "7 días" },
  { id: "30", label: "30 días" },
  { id: "month", label: "Este mes" },
  { id: "previous", label: "Mes pasado" },
];

export default function ActivityScreen() {
  const { c } = useTheme();
  const t = useType();
  const [period, setPeriod] = useState<Period>("30");
  // Another period: the numbers on screen dim until its own arrive.
  const { data, error, stale, reload } = useApi<Activity>("/api/app/business/activity?period=" + period);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // The same CSV as the web; the phone saves it and opens the share sheet
  // (Archivos, WhatsApp, correo, Excel…).
  async function exportCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const file = await api<{ name: string; csv: string }>("/api/app/business/export?period=" + period);
      await shareTextFile(file.name, file.csv, "text/csv");
    } catch (e) {
      setExportError(e instanceof Error ? e.message : "No pudimos generar el archivo.");
    } finally {
      setExporting(false);
    }
  }

  return (
    // The period and the one figure that matters in the night band (December
    // 10, 2026: it replaces the blue card); the details as tiles below.
    <Screen
      tab
      header={
        <NightBand title="Actividad">
          <View style={{ marginTop: 16 }}>
            <Segmented night label="Período" value={period} onChange={setPeriod} options={PERIODS} />
          </View>
          {data && (
            <View style={{ opacity: stale ? 0.45 : 1 }}>
              <BandFigure
                label="Conductores que te trajo RidePerks"
                value={String(data.drivers)}
                caption={
                  <>
                    Próxima meta: <Text style={{ fontFamily: font.semibold, color: c.heroFg }}>{data.next_milestone}</Text>
                  </>
                }
              >
                <View
                  accessibilityRole="progressbar"
                  accessibilityLabel="Avance hacia la próxima meta"
                  accessibilityValue={{ min: 0, max: data.next_milestone, now: data.drivers }}
                  style={{ width: "56%", height: 5, marginTop: 8, borderRadius: 999, overflow: "hidden", backgroundColor: c.heroSurface }}
                >
                  <View
                    style={{
                      width: Math.max(0, Math.min(data.drivers / data.next_milestone, 1)) * 100 + "%",
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: c.greenFill,
                    }}
                  />
                </View>
              </BandFigure>
              <View style={{ marginTop: 24 }}>
                <GlassStats
                  items={[
                    { label: "Usos", value: String(data.uses) },
                    { label: "Descontado", value: data.savings },
                  ]}
                />
              </View>
            </View>
          )}
        </NightBand>
      }
    >
      {!data ? (
        error ? (
          <LoadError message={error} onRetry={reload} />
        ) : (
          <Loading />
        )
      ) : (
        <View style={{ gap: 28, opacity: stale ? 0.45 : 1 }}>
          <View style={{ gap: 10 }}>
            {data.results ? (
              <>
                <TileRow>
                  <StatTile
                    label="Nuevos"
                    value={String(data.results.new_drivers)}
                    caption="primera vez aquí"
                  />
                  <StatTile label="Volvieron" value={data.results.returning} caption="repitieron" />
                </TileRow>
                <StatTile
                  label="Ventas anotadas con RidePerks"
                  value={data.results.sales || "Sin montos"}
                  caption={
                    data.results.sales
                      ? "Lo que anotaste al confirmar cada uso."
                      : "Anota el monto al confirmar un uso para verlo aquí."
                  }
                  style={{ minHeight: 0 }}
                />
              </>
            ) : null}
          </View>
          <BarChart title={data.chart.title} bars={data.chart.bars} unit="usos" />
          <View style={{ gap: 10 }}>
            <TileRow>
              <StatTile
                label="Calificación"
                value={data.feedback.count ? data.feedback.avg!.toFixed(1) + " ★" : "—"}
                caption={
                  data.feedback.count
                    ? data.feedback.count + (data.feedback.count === 1 ? " opinión" : " opiniones")
                    : "sin opiniones aún"
                }
              />
              <StatTile
                label="Reclamos"
                value={String(data.feedback.notApplied)}
                caption={data.feedback.notApplied ? "no se aplicó: revísalo" : "ninguno"}
              />
            </TileRow>
            <View style={{ gap: 6, padding: 18, borderRadius: 24, backgroundColor: c.surface }}>
              <Text style={{ fontFamily: font.regular, fontSize: 13.6, color: c.muted }}>Beneficio más usado</Text>
              <Text style={{ fontFamily: font.semibold, fontSize: 19, lineHeight: 25, letterSpacing: -0.4, color: c.text }}>
                {data.top_benefit || "Todavía no hay usos"}
              </Text>
            </View>
          </View>
          <Button
            label={exporting ? "Preparando el archivo…" : "Descargar usos (CSV para Excel)"}
            icon={Download}
            variant="secondary"
            onPress={() => void exportCsv()}
            disabled={exporting}
          />
          {exportError && <Message kind="error">{exportError}</Message>}
          {data.valued_uses < data.uses && (
            <Muted>
              Lo descontado incluye {data.valued_uses} de {data.uses} usos: los descuentos variables no tienen un importe
              fijo.
            </Muted>
          )}
          <View>
            <SectionHead title="Últimos usos" />
            {data.recent.length ? (
              <List>
                {data.recent.map((r, i) => (
                  // Same row as the driver's history (UseRow): every use here is
                  // confirmed, so no badge on each one; the PIN is a note.
                  <View
                    key={r.id}
                    style={{
                      gap: 2,
                      paddingVertical: 15,
                      borderBottomWidth: i === data.recent.length - 1 ? 0 : 1,
                      borderBottomColor: c.line,
                    }}
                  >
                    <Text style={[t.h3, { fontSize: 15.7 }]}>{r.benefit_title}</Text>
                    <Text style={{ fontFamily: font.regular, fontSize: 13.8, lineHeight: 20.6, color: c.muted }}>
                      {r.date_label}
                      {r.via_pin ? " · Con PIN" : ""}
                    </Text>
                  </View>
                ))}
              </List>
            ) : (
              <Empty title="Sin usos todavía">Cuando confirmes un beneficio, aparecerá aquí.</Empty>
            )}
          </View>
        </View>
      )}
    </Screen>
  );
}
