import { Alert, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { router, type Href } from "expo-router";
import { Plus } from "lucide-react-native";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Badge, Button, H1, H2, Muted, Panel, TextLink } from "@/components/platform/ui";
import { UnfoldMenu } from "@/components/reacticx/UnfoldMenu";
import { api } from "@/lib/api";
import { offerPush } from "@/lib/push";
import { invalidate, useApi } from "@/lib/use-api";
import type { BusinessBenefits } from "@/components/platform/business";
import { StatTile, TileRow } from "@/components/platform/design";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Beneficios for owners (BusinessBenefits on the web): create a benefit,
// edit proposals, edit published ones, ask to pause, reactivate or remove
// them. RidePerks approves new benefits, changes to the offer or its
// conditions, and every pause or removal; name and description publish at
// once (December 12, 2026).

const edit = (query: string) => router.push(("/manage/benefit?" + query) as Href);

type RequestAction = "pause" | "resume" | "remove";

const ASK: Record<RequestAction, { title: string; body: string; button: string }> = {
  pause: {
    title: "¿Pedir pausa?",
    body: "RidePerks revisa la solicitud. Hasta que la apruebe, el beneficio sigue publicado y debes aplicarlo.",
    button: "Pedir pausa",
  },
  resume: {
    title: "¿Pedir reactivación?",
    body: "RidePerks revisa la solicitud. El beneficio se verá de nuevo cuando la apruebe.",
    button: "Pedir reactivación",
  },
  remove: {
    title: "¿Pedir eliminación?",
    body: "RidePerks revisa la solicitud. Hasta que la apruebe, el beneficio sigue publicado y debes aplicarlo.",
    button: "Pedir eliminación",
  },
};

/** Pausar, reactivar o eliminar: a request RidePerks approves (cláusula
 * CUARTA). Confirmed first; the card then shows it as pending. */
function ask(id: string, action: RequestAction, onDone: () => void) {
  const a = ASK[action];
  Alert.alert(a.title, a.body, [
    { text: "Volver", style: "cancel" },
    {
      text: a.button,
      style: action === "remove" ? "destructive" : "default",
      onPress: () =>
        void (async () => {
          try {
            await api("/api/app/business/benefits/request", { method: "POST", body: { id, action } });
            void Haptics.selectionAsync();
            onDone();
            void offerPush();
          } catch (e) {
            Alert.alert("No pudimos enviar la solicitud", e instanceof Error ? e.message : "Intenta nuevamente.");
          }
        })(),
    },
  ], { cancelable: true });
}

async function cancelRequest(id: string, onDone: () => void) {
  try {
    await api("/api/app/business/benefits/request/cancel", { method: "POST", body: { id } });
    void Haptics.selectionAsync();
    onDone();
  } catch (e) {
    Alert.alert("No pudimos cancelar la solicitud", e instanceof Error ? e.message : "Intenta nuevamente.");
  }
}

export default function BusinessBenefitsScreen() {
  const { c } = useTheme();
  const { data, error, refreshing, reload, refresh } = useApi<BusinessBenefits>("/api/app/business/benefits");
  const done = () => {
    invalidate("/api/app/business/benefits");
    void refresh();
  };
  return (
    <Screen tab refreshing={refreshing} onRefresh={reload}>
      <View style={{ gap: 6 }}>
        <H1>Beneficios</H1>
        <Muted>
          RidePerks revisa todo antes de publicarlo, menos el nombre y la descripción, que cambian al instante.
        </Muted>
      </View>
      <Button label="Crear un beneficio" icon={Plus} onPress={() => edit("new=1" + (data?.business_id ? "&business=" + data.business_id : ""))} />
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
                value={String(
                  data.revisions.filter((r) => !r.editable).length + data.benefits.filter((b) => b.request).length,
                )}
                caption={
                  data.revisions.length || data.benefits.some((b) => b.request) ? "RidePerks los revisa" : "nada pendiente"
                }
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
              {b.request ? (
                <View style={{ gap: 8 }}>
                  <Muted>
                    {b.request.label}.{" "}
                    {b.request.action === "resume"
                      ? "Se verá cuando RidePerks lo apruebe."
                      : "Hasta que RidePerks la apruebe, el beneficio sigue publicado."}
                  </Muted>
                  <TextLink label="Cancelar solicitud" onPress={() => void cancelRequest(b.request!.id, done)} />
                </View>
              ) : b.admin_paused ? (
                <Muted>Para reactivarlo, escríbenos desde Cuenta → Ayuda.</Muted>
              ) : null}
              {/* Reacticx Unfold Menu: the button unfolds into the card with
                  Editar and the requests (December 10 and 12, 2026). */}
              {(!b.has_revision || !b.request) && (
                <View style={{ alignSelf: "flex-start" }}>
                  <UnfoldMenu
                    label="Opciones"
                    title={b.discount_label}
                    colors={{ surface: c.raised, border: c.line, text: c.text, muted: c.muted, danger: c.dangerFg }}
                    items={[
                      ...(!b.has_revision
                        ? [
                            {
                              id: "edit",
                              label: "Editar",
                              hint: "Nombre y descripción cambian al instante",
                              onPress: () => edit("benefit=" + b.id),
                            },
                          ]
                        : []),
                      ...(!b.request && !b.admin_paused
                        ? [
                            {
                              id: "toggle",
                              label: b.is_active ? "Pedir pausa" : "Pedir reactivación",
                              hint: "RidePerks aprueba la solicitud",
                              onPress: () => ask(b.id, b.is_active ? "pause" : "resume", done),
                            },
                          ]
                        : []),
                      ...(!b.request
                        ? [
                            {
                              id: "remove",
                              label: "Pedir eliminación",
                              hint: "RidePerks aprueba la solicitud",
                              destructive: true,
                              onPress: () => ask(b.id, "remove", done),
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
