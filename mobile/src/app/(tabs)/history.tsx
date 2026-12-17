import { listItemIn } from "@/components/motion";
import Animated from "react-native-reanimated";
import { View } from "react-native";
import { router } from "expo-router";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Empty, H1, List, Muted, SectionHead } from "@/components/platform/ui";
import { BandFigure, GlassStats, NightBand } from "@/components/platform/design";
import { UseRow, type Use } from "@/components/platform/driver";
import { useApi } from "@/lib/use-api";
import { money } from "@/lib/format";

// Actividad (HistoryView on the web): total saved and every use, with
// "Calificar este uso" on recent ones.
export default function HistoryScreen() {
  const { data, error, refreshing, reload } = useApi<{ rows: Use[] }>("/api/app/driver/history");

  if (!data)
    return (
      <Screen tab>
        <H1>Actividad</H1>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const rows = data.rows;
  const sum = rows.reduce((s, r) => s + Number(r.savings_amount || 0), 0);
  if (!rows.length)
    return (
      <Screen tab refreshing={refreshing} onRefresh={reload}>
        <H1>Actividad</H1>
        <HistoryEmpty />
      </Screen>
    );
  return (
    // The summary in the night band, like Cuenta (December 10, 2026: it
    // replaces the blue savings card).
    <Screen
      tab
      header={
        <NightBand title="Actividad">
          <BandFigure
            rolling
            label="Ahorro registrado"
            value={money(sum)}
            caption="Los descuentos sin monto fijo no suman al total."
          />
          <View style={{ marginTop: 24 }}>
            <GlassStats
              items={[
                { label: "Usos", value: String(rows.length) },
                { label: "Comercios", value: String(new Set(rows.map((r) => r.business_name)).size) },
              ]}
            />
          </View>
        </NightBand>
      }
    >
      <View>
        <SectionHead title="Tus usos" />
        <List>
          {rows.map((r, i) => (
            <Animated.View key={r.id} entering={listItemIn(i)}>
              <UseRow r={r} last={i === rows.length - 1} rate={r.can_rate} />
            </Animated.View>
          ))}
        </List>
      </View>
      {rows.length === 500 && <Muted>Se muestran los últimos 500 usos.</Muted>}
    </Screen>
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
