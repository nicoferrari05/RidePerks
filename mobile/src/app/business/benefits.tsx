import { Alert, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { router, type Href } from "expo-router";
import { Plus } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Badge, Button, H1, H2, Muted, Panel, TextLink } from "@/components/platform/ui";
import { UnfoldMenu } from "@/components/reacticx/UnfoldMenu";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/lib/use-api";
import type { BusinessBenefits } from "@/components/platform/business";
import { StatTile, TileRow } from "@/components/platform/design";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Beneficios for owners (BusinessBenefits on the web): create a benefit,
// edit proposals, pause or reactivate approved ones, propose changes.
// RidePerks reviews every new benefit and every change before publishing.

const edit = (query: string) => router.push(("/manage/benefit?" + query) as Href);

/** Pausa o reactiva un beneficio aprobado: the card's status pill shows
 * the change; a failure says so in an alert. */
async function setActive(id: string, active: boolean, onDone: () => void) {
  try {
    await api("/api/app/business/benefits/toggle", { method: "POST", body: { id, active } });
    void Haptics.selectionAsync();
    onDone();
  } catch (e) {
    Alert.alert("No pudimos cambiar el estado", e instanceof Error ? e.message : "Intenta nuevamente.");
  }
}

export default function BusinessBenefitsScreen() {
  const { c } = useTheme();
  const { data, error, refreshing, reload, refresh } = useApi<BusinessBenefits>("/api/app/business/benefits");
  return (
    <Screen tab refreshing={refreshing} onRefresh={reload}>
      <View style={{ gap: 6 }}>
        <H1>Beneficios</H1>
        <Muted>RidePerks revisa cada beneficio nuevo y cada cambio antes de publicarlo.</Muted>
      </View>
      <Button label="Crear un beneficio" icon={Plus} onPress={() => edit("new=1")} />
      {!data ? (
        error ? (
          <LoadError message={error} onRetry={reload} />
        ) : (
          <Loading />
        )
      ) : (
        <>
          {(data.benefits.length > 0 || data.revisions.length > 0) && (
            <TileRow>
              <StatTile
                label="Publicados"
                value={String(data.benefits.filter((b) => b.is_active && !b.admin_paused).length)}
                caption={"de " + data.benefits.length + (data.benefits.length === 1 ? " beneficio" : " beneficios")}
              />
              <StatTile
                label="En revisión"
                value={String(data.revisions.filter((r) => !r.editable).length)}
                caption={data.revisions.length ? "RidePerks los revisa" : "nada pendiente"}
              />
            </TileRow>
          )}
          {data.revisions.map((r) => (
            <Panel key={r.id} style={{ gap: 12 }}>
              <Badge label={r.status} tone={r.tone} />
              <H2>{r.title}</H2>
              {r.notes ? <Muted>{r.notes}</Muted> : null}
              {r.editable && <TextLink label="Editar propuesta" onPress={() => edit("revision=" + r.id)} />}
            </Panel>
          ))}
          {data.benefits.map((b, i) => (
            // Like the landing's category cards: the offer large, a blue
            // number in the corner, the status as a pill.
            <Panel key={b.id} style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Badge label={b.status} tone={b.tone} />
                <Text style={{ fontFamily: font.semibold, fontSize: 13, color: c.greenText, fontVariant: ["tabular-nums"] }}>
                  {String(i + 1).padStart(2, "0")}
                </Text>
              </View>
              <View style={{ gap: 4 }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 30, lineHeight: 34, letterSpacing: -1.1, color: c.text }}>
                  {b.discount_label}
                </Text>
                <Muted>{b.title}</Muted>
              </View>
              {b.admin_paused && <Muted>Para reactivarlo, escríbenos desde Cuenta → Ayuda.</Muted>}
              {/* Reacticx Unfold Menu: the button unfolds into the card with
                  Editar and Pausar (December 10, 2026). */}
              {(!b.has_revision || !b.admin_paused) && (
                <View style={{ alignSelf: "flex-start" }}>
                  <UnfoldMenu
                    label="Opciones"
                    title={b.discount_label}
                    colors={{ surface: c.raised, border: c.line, text: c.text, muted: c.muted, danger: c.danger }}
                    items={[
                      ...(!b.has_revision
                        ? [
                            {
                              id: "edit",
                              label: "Editar",
                              hint: "Propón cambios; RidePerks los revisa",
                              onPress: () => edit("benefit=" + b.id),
                            },
                          ]
                        : []),
                      ...(!b.admin_paused
                        ? [
                            {
                              id: "toggle",
                              label: b.is_active ? "Pausar" : "Reactivar",
                              hint: b.is_active ? "Deja de verse para los conductores" : "Vuelve a verse para los conductores",
                              destructive: b.is_active,
                              onPress: () =>
                                void setActive(b.id, !b.is_active, () => {
                                  invalidate("/api/app/business/benefits");
                                  void refresh();
                                }),
                            },
                          ]
                        : []),
                    ]}
                  />
                </View>
              )}
            </Panel>
          ))}
          {!data.benefits.length && !data.revisions.length && (
            <Muted>Todavía no tienes beneficios. Crea el primero arriba.</Muted>
          )}
        </>
      )}
    </Screen>
  );
}
