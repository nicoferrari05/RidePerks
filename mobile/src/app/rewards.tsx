import { useEffect, useState } from "react";
import { Silk } from "@/components/platform/Silk";
import { Share, Text, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Check, Share2 } from "lucide-react-native";
import { SettleIn } from "@/components/SettleIn";
import { Tray, useTray } from "@/components/reacticx/Tray";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import {
  Badge,
  Button,
  CopyButton,
  Empty,
  H2,
  List,
  Message,
  Muted,
  Panel,
  SubHeader,
} from "@/components/platform/ui";
import { Field } from "@/components/platform/forms";
import { NativeSwitch } from "@/components/platform/NativeSwitch";
import { BrandCard, useBrandColors } from "@/components/platform/BrandCard";
import { api } from "@/lib/api";
import { invalidate, useApi } from "@/lib/use-api";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Recompensas (/driver/rewards: RewardsView on the web): points, the
// invitation code, challenges and the driver of the month.

const PATH = "/api/app/driver/rewards";

type Rewards = {
  code: string;
  link: string;
  balance: number;
  monthPoints: number;
  referred: number;
  referredPaid: number;
  canAddCode: boolean;
  showInRanking: boolean;
  history: { points: number; reason: string; created_at: string }[];
  challenges: {
    id: string;
    title: string;
    description: string;
    target: number;
    progress: number;
    points: number;
    ends_on: string;
    done: boolean;
  }[];
  winner: { month: string; name: string | null; you: boolean; points: number } | null;
  canRedeem: boolean;
  redeem_options: { days: number; cost: number }[];
  earn_rules: { label: string; points: string; note: string }[];
  reasons: Record<string, string>;
};

type Result = { kind: "error" | "success"; text: string } | null;
type Redeemed = { days: number; until: string };
type Asking = { days: number; cost: number; balance: number };

const n = (v: number) => v.toLocaleString("es-PA");
const pts = (v: number) => n(v) + (Math.abs(v) === 1 ? " punto" : " puntos");
const day = (iso: string) =>
  new Intl.DateTimeFormat("es-PA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Panama" }).format(
    new Date(iso),
  );
const monthName = (month: string) =>
  new Intl.DateTimeFormat("es-PA", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(month + "T12:00:00Z"),
  );

export default function RewardsScreen() {
  const { c } = useTheme();
  const brandColors = useBrandColors();
  const { data, error, refreshing, reload, refresh } = useApi<Rewards>(PATH);
  const [pending, setPending] = useState<string | null>(null);
  const [result, setResult] = useState<{ where: string; value: Result }>({ where: "", value: null });
  const [code, setCode] = useState("");
  const [rankingShown, setRanking] = useState<boolean | null>(null);
  // "Canjear" asks first, in a tray. Confirming saves the canje and the
  // tray moves on to what it earned (RedeemDone); "Listo" closes it, and
  // the page already shows the new balance.
  const [asking, setAsking] = useState<Asking | null>(null);
  const [redeemed, setRedeemed] = useState<Redeemed | null>(null);

  async function act(where: string, body: Record<string, unknown>): Promise<boolean> {
    if (pending) return false;
    setPending(where);
    setResult({ where, value: null });
    try {
      const r = await api<{ message: string; redeemed?: Redeemed | null }>(PATH, { method: "POST", body });
      if (r.redeemed) setRedeemed(r.redeemed);
      else setResult({ where, value: { kind: "success", text: r.message } });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidate("/api/app/driver/home");
      invalidate("/api/app/driver/account");
      invalidate("/api/app/driver/membership");
      await refresh();
      return true;
    } catch (e) {
      setResult({
        where,
        value: { kind: "error", text: e instanceof Error ? e.message : "No pudimos guardar el cambio." },
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return false;
    } finally {
      setPending(null);
    }
  }
  const message = (where: string) =>
    result.where === where && result.value ? <Message kind={result.value.kind}>{result.value.text}</Message> : null;

  if (!data)
    return (
      <Screen>
        <SubHeader title="Recompensas" />
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const d = data;
  const ranking = rankingShown ?? d.showInRanking;
  const invite =
    "Te invito a RidePerks, el club de beneficios para conductores en Panamá. Regístrate con mi código " +
    d.code +
    ": " +
    d.link;
  const label = { fontFamily: font.regular, fontSize: 14.7, color: c.heroMuted };
  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <SubHeader title="Recompensas" />
      <View accessibilityLabel={"Tienes " + pts(d.balance)} style={{ gap: 6, padding: 24, borderRadius: 28, overflow: "hidden", backgroundColor: c.hero }}>
        <Silk variant="card" />
        <Text style={label}>Tus puntos</Text>
        <Text
          style={{ fontFamily: font.semibold, fontSize: 52, lineHeight: 56, letterSpacing: -2.3, color: c.heroFg }}
        >
          {n(d.balance)}
        </Text>
        <Text style={label}>Este mes llevas {pts(d.monthPoints)}. Quien más suma gana un mes gratis.</Text>
      </View>

      <View style={{ gap: 10 }}>
        <H2>Cambia tus puntos por días gratis</H2>
        <View style={{ gap: 10 }}>
        {d.redeem_options.map((o) => {
          const short = o.cost - d.balance;
          const off = short > 0 || !d.canRedeem;
          return (
            <View
              key={o.days}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 16,
                borderRadius: 20,
                backgroundColor: c.surface,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 16, color: c.text }}>{o.days} días gratis</Text>
                <Muted>
                  {n(o.cost)} puntos{d.canRedeem && short > 0 ? " · te faltan " + n(short) : ""}
                </Muted>
                {d.canRedeem && short > 0 && (
                  <View
                    accessibilityRole="progressbar"
                    accessibilityLabel={"Progreso hacia " + o.days + " días gratis"}
                    accessibilityValue={{ min: 0, max: o.cost, now: Math.max(0, d.balance) }}
                    style={{ height: 6, maxWidth: 220, marginTop: 8, borderRadius: 999, overflow: "hidden", backgroundColor: c.line }}
                  >
                    <View
                      style={{
                        width: `${(100 * Math.max(0, d.balance)) / o.cost}%`,
                        height: "100%",
                        borderRadius: 999,
                        backgroundColor: c.chartBar,
                      }}
                    />
                  </View>
                )}
              </View>
              <Button
                label={pending === "redeem" + o.days ? "Canjeando…" : "Canjear"}
                size="md"
                variant={off ? "white" : "default"}
                disabled={off || pending !== null}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setRedeemed(null);
                  setResult({ where: "", value: null });
                  // The balance is read now: the refresh after the canje
                  // must not change the numbers on the tray.
                  setAsking({ ...o, balance: d.balance });
                }}
              />
            </View>
          );
        })}
        </View>
        {asking ? null : message("redeem7")}
        {asking ? null : message("redeem30")}
        {!d.canRedeem && (
          <Muted>Ahora no necesitas pagar membresía. Guarda tus puntos: podrás canjearlos cuando la necesites.</Muted>
        )}
      </View>
      <Tray
        open={asking !== null}
        onOpenChange={(open) => !open && setAsking(null)}
        label="Canjear puntos"
        dismissible={pending === null}
      >
        <RedeemViews
          option={asking}
          busy={pending !== null}
          error={
            asking && result.where === "redeem" + asking.days && result.value?.kind === "error" ? result.value.text : ""
          }
          redeemed={redeemed}
          onConfirm={(o) => void act("redeem" + o.days, { action: "redeem", days: o.days })}
        />
      </Tray>

      <BrandCard style={{ gap: 12 }}>
        <H2>
          Invita y gana <Text style={{ color: brandColors.accent }}>un mes gratis.</Text>
        </H2>
        <Muted>
          Comparte tu código con otros conductores. Cuando alguien se registra con él y hace su primer pago, ganas un
          mes de membresía y 100 puntos.
        </Muted>
        <Text
          selectable
          accessibilityLabel={"Tu código: " + d.code.split("").join(" ")}
          style={{ fontFamily: font.semibold, fontSize: 38, letterSpacing: 7, color: c.text }}
        >
          {d.code}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Button label="Compartir" icon={Share2} size="md" onPress={() => void Share.share({ message: invite })} />
          <CopyButton text={d.link} label="Copiar enlace" copiedLabel="Enlace copiado" />
        </View>
        <Muted>
          {d.referred === 0
            ? "Todavía no has invitado a nadie."
            : (d.referred === 1 ? "1 conductor se registró" : d.referred + " conductores se registraron") +
              " con tu código · " +
              (d.referredPaid === 1 ? "1 ya pagó." : d.referredPaid + " ya pagaron.")}
        </Muted>
        {d.canAddCode && (
          <View style={{ gap: 10, paddingTop: 4 }}>
            <Field
              label="¿Te invitó otro conductor? Escribe su código"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
            />
            <Button
              label={pending === "code" ? "Guardando…" : "Guardar código"}
              variant="white"
              size="md"
              disabled={pending !== null || !code.trim()}
              onPress={() => void act("code", { action: "code", code: code.trim() })}
            />
            {message("code")}
          </View>
        )}
      </BrandCard>

      <View style={{ gap: 10 }}>
        <H2>Retos</H2>
        {d.challenges.length ? (
          <List>
            {d.challenges.map((ch, i) => (
              <View
                key={ch.id}
                style={{ gap: 8, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 16, color: c.text }}>{ch.title}</Text>
                  <Badge label={ch.done ? "Completado" : "+" + ch.points} tone={ch.done ? "good" : "plain"} />
                </View>
                {ch.description ? <Muted>{ch.description}</Muted> : null}
                <View
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: ch.target, now: ch.progress }}
                  style={{ height: 8, borderRadius: 999, overflow: "hidden", backgroundColor: c.line }}
                >
                  <View
                    style={{
                      width: `${(100 * ch.progress) / ch.target}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: c.greenFill,
                    }}
                  />
                </View>
                <Muted>
                  {ch.progress} de {ch.target} · hasta el {day(ch.ends_on + "T12:00:00-05:00")}
                </Muted>
              </View>
            ))}
          </List>
        ) : (
          <Empty title="No hay retos activos">Te avisaremos cuando haya uno nuevo.</Empty>
        )}
      </View>

      <Panel style={{ gap: 12 }}>
        <H2>Conductor del mes</H2>
        <Muted>
          El conductor que más puntos suma en el mes por usar beneficios, completar retos e invitar gana un mes de
          membresía. Los pagos no cuentan para este premio.
        </Muted>
        {d.winner && (
          <Text style={{ fontFamily: font.regular, fontSize: 15.5, lineHeight: 22, color: c.text }}>
            <Text style={{ fontFamily: font.semibold }}>{monthName(d.winner.month)}: </Text>
            {d.winner.you
              ? "¡ganaste tú! Sumamos un mes a tu membresía."
              : (d.winner.name || "un conductor que prefirió no mostrar su nombre") + ", con " + pts(d.winner.points) + "."}
          </Text>
        )}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 4 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>Mostrar mi nombre si gano</Text>
            <Muted>{ranking ? "Tu nombre y la inicial de tu apellido." : "Solo diremos que ganó un conductor."}</Muted>
          </View>
          <NativeSwitch
            value={ranking}
            onChange={(show) => {
              setRanking(show);
              void act("ranking", { action: "ranking", show }).then((ok) => {
                if (!ok) setRanking(!show);
              });
            }}
            disabled={pending !== null}
            tint={c.chartBar}
            label="Mostrar mi nombre si gano"
          />
        </View>
        {result.where === "ranking" && result.value?.kind === "error" ? message("ranking") : null}
      </Panel>

      <View style={{ gap: 10 }}>
        <H2>Cómo sumar puntos</H2>
        <List>
          {d.earn_rules.map((r, i) => (
            <View
              key={r.label}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 14,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: c.line,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>{r.label}</Text>
                <Muted>{r.note}</Muted>
              </View>
              <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>{r.points}</Text>
            </View>
          ))}
        </List>
      </View>

      {d.history.length > 0 && (
        <View style={{ gap: 10 }}>
          <H2>Movimientos</H2>
          <List>
            {d.history.map((h, i) => (
              <View
                key={i}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 14,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: c.line,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>
                    {d.reasons[h.reason] || "Puntos"}
                  </Text>
                  <Muted>{day(h.created_at)}</Muted>
                </View>
                <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: h.points < 0 ? c.muted : c.greenText }}>
                  {(h.points > 0 ? "+" : "") + h.points}
                </Text>
              </View>
            ))}
          </List>
        </View>
      )}
    </Screen>
  );
}

/** The canje in the tray: what it gives, what it costs and what stays;
 * once saved, the tray moves on to RedeemDone. */
function RedeemViews({
  option,
  busy,
  error,
  redeemed,
  onConfirm,
}: {
  option: Asking | null;
  busy: boolean;
  error: string;
  redeemed: Redeemed | null;
  onConfirm: (option: Asking) => void;
}) {
  const { c } = useTheme();
  const { close, setView } = useTray();
  useEffect(() => {
    if (redeemed) setView("done");
  }, [redeemed, setView]);
  // The last option stays drawn while the tray folds away.
  const [shown, setShown] = useState(option);
  if (option && option !== shown) setShown(option);
  if (!shown) return null;
  const row = { flexDirection: "row" as const, justifyContent: "space-between" as const, paddingVertical: 12 };
  const k = { fontFamily: font.regular, fontSize: 15.5, color: c.muted };
  const v = { fontFamily: font.semibold, fontSize: 15.5, color: c.text, fontVariant: ["tabular-nums" as const] };
  return (
    <>
      <Tray.View id="default">
        <Tray.Header title={"Canjear " + shown.days + " días gratis"} subtitle="Se suman a tu membresía al instante." />
        <Tray.Body>
          <View>
            <View style={[row, { borderBottomWidth: 1, borderBottomColor: c.line }]}>
              <Text style={k}>Usas</Text>
              <Text style={v}>{n(shown.cost)} puntos</Text>
            </View>
            <View style={row}>
              <Text style={k}>Te quedan</Text>
              <Text style={v}>{n(Math.max(0, shown.balance - shown.cost))} puntos</Text>
            </View>
          </View>
          {error ? <Message kind="error">{error}</Message> : null}
          <View style={{ gap: 8 }}>
            <Button label={"Canjear " + n(shown.cost) + " puntos"} loading={busy} onPress={() => onConfirm(shown)} />
            <Button label="Ahora no" variant="ghost" disabled={busy} onPress={close} />
          </View>
        </Tray.Body>
      </Tray.View>
      <Tray.View id="done">{redeemed ? <RedeemDone {...redeemed} onDone={close} /> : null}</Tray.View>
    </>
  );
}

/** What a canje leaves behind, in the tray: the check lands, then "Listo". */
function RedeemDone({ days, until, onDone }: Redeemed & { onDone: () => void }) {
  const { c } = useTheme();
  return (
    <View
      accessibilityRole="summary"
      accessibilityLiveRegion="polite"
      style={{ alignItems: "center", gap: 6, paddingTop: 16, paddingBottom: 18, paddingHorizontal: 22 }}
    >
      <SettleIn from={0.6} duration={240} delay={80}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 56,
            height: 56,
            marginBottom: 6,
            borderRadius: 28,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: c.greenSoft,
          }}
        >
          <Check size={28} strokeWidth={2.5} color={c.greenText} />
        </View>
      </SettleIn>
      <Text style={{ fontFamily: font.semibold, fontSize: 21, letterSpacing: -0.3, color: c.text, textAlign: "center" }}>
        {days} días gratis
      </Text>
      <Muted style={{ textAlign: "center" }}>Tu membresía ahora vence el {until}.</Muted>
      <Button label="Listo" onPress={onDone} style={{ alignSelf: "stretch", marginTop: 14 }} />
    </View>
  );
}
