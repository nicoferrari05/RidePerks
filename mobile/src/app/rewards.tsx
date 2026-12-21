import { useEffect, useState } from "react";
import { BandFigure, NightBand } from "@/components/platform/design";
import { Share, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Share2 } from "lucide-react-native";
import { CopyPill } from "@/components/beui/Controls";
import { Glass } from "@/components/platform/Glass";
import { PressScale } from "@/components/PressScale";
import { SettleIn } from "@/components/SettleIn";
import { Tray, useTray } from "@/components/reacticx/Tray";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import { Button, Empty, H2, List, Message, Muted } from "@/components/platform/ui";
import { Field } from "@/components/platform/forms";
import { NativeSwitch } from "@/components/platform/NativeSwitch";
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
  const { data, error, reload, refresh } = useApi<Rewards>(PATH);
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
      <Screen header={<NightBand back title="Recompensas" />}>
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
  // The next reward still out of reach: the goal the band shows.
  const options = [...d.redeem_options].sort((a, b) => a.cost - b.cost);
  const goal = options.find((o) => o.cost > d.balance) ?? null;
  const ready = options.filter((o) => o.cost <= d.balance).pop() ?? null;
  const openAsk = (o: { days: number; cost: number }) => {
    void Haptics.selectionAsync();
    setRedeemed(null);
    setResult({ where: "", value: null });
    // The balance is read now: the refresh after the canje must not change
    // the numbers on the tray.
    setAsking({ ...o, balance: d.balance });
  };

  return (
    // Redesigned December 17, 2026 (the user found it plain): the balance
    // rolls in the band with the next goal under it; the two rewards as
    // tiles; the invitation as a solid blue card with the code as a coupon
    // (no watermark); challenges with rings that fill.
    <Screen
      header={
        <NightBand back title="Recompensas">
          <BandFigure rolling label="Tus puntos" value={n(d.balance)} />
          <View style={{ marginTop: 18 }}>
            <GoalMeter balance={d.balance} goal={goal} ready={ready} canRedeem={d.canRedeem} />
          </View>
          <Text style={{ marginTop: 12, textAlign: "center", fontFamily: font.regular, fontSize: 13.6, lineHeight: 19, color: "rgba(255,255,255,0.84)" }}>
            Este mes llevas {pts(d.monthPoints)}. Quien más suma gana un mes gratis.
          </Text>
        </NightBand>
      }
    >
      <View style={{ gap: 12 }}>
        <H2>Canjea tus puntos</H2>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {options.map((o) => (
            <RewardTile
              key={o.days}
              days={o.days}
              cost={o.cost}
              balance={d.balance}
              canRedeem={d.canRedeem}
              busy={pending !== null}
              onRedeem={() => openAsk(o)}
            />
          ))}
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

      <InviteCard
        code={d.code}
        link={d.link}
        referred={d.referred}
        referredPaid={d.referredPaid}
        onShare={() => void Share.share({ message: invite })}
      />
      {d.canAddCode && (
        <View style={{ gap: 10, marginTop: -8 }}>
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
            variant="secondary"
            size="md"
            disabled={pending !== null || !code.trim()}
            onPress={() => void act("code", { action: "code", code: code.trim() })}
          />
          {message("code")}
        </View>
      )}

      <View style={{ gap: 12 }}>
        <H2>Retos</H2>
        {d.challenges.length ? (
          <View style={{ gap: 10 }}>
            {d.challenges.map((ch) => (
              <View
                key={ch.id}
                accessible
                accessibilityLabel={
                  ch.title + ". " + ch.progress + " de " + ch.target + ". " + (ch.done ? "Completado." : ch.points + " puntos.")
                }
                style={{ flexDirection: "row", alignItems: "center", gap: 16, padding: 16, borderRadius: 24, backgroundColor: c.surface }}
              >
                <ProgressRing
                  value={ch.target ? ch.progress / ch.target : 0}
                  done={ch.done}
                  label={ch.done ? "" : ch.progress + "/" + ch.target}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 16, color: c.text }}>{ch.title}</Text>
                  {ch.description ? <Muted lines={2}>{ch.description}</Muted> : null}
                  <Text style={{ marginTop: 2, fontFamily: font.medium, fontSize: 13.5, color: ch.done ? c.greenText : c.muted }}>
                    {ch.done ? "Completado" : "+" + n(ch.points) + " puntos · hasta el " + day(ch.ends_on + "T12:00:00-05:00")}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Empty title="No hay retos activos">Te avisaremos cuando haya uno nuevo.</Empty>
        )}
      </View>

      <View style={{ gap: 12 }}>
        <H2>Conductor del mes</H2>
        <View style={{ gap: 14, padding: 18, borderRadius: 24, backgroundColor: c.surface }}>
          {d.winner ? (
            <View style={{ gap: 2 }}>
              <Text style={{ fontFamily: font.medium, fontSize: 13.5, color: c.muted }}>
                Ganador de {monthName(d.winner.month)}
              </Text>
              <Text style={{ fontFamily: font.semibold, fontSize: 19, letterSpacing: -0.3, color: c.text }}>
                {d.winner.you ? "¡Ganaste tú!" : d.winner.name || "Un conductor"}
              </Text>
              <Muted>
                {d.winner.you ? "Sumamos un mes a tu membresía." : "Con " + pts(d.winner.points) + "."}
              </Muted>
            </View>
          ) : null}
          <Muted>Quien más puntos suma en el mes por usar beneficios, completar retos e invitar gana un mes de membresía. Los pagos no cuentan.</Muted>
          <View style={{ gap: 2, paddingTop: 2 }}>
          {/* The switch sits on its label's line (the line under it explains). */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <Text style={{ flex: 1, fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>Mostrar mi nombre si gano</Text>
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
          <Muted>{ranking ? "Tu nombre y la inicial de tu apellido." : "Solo diremos que ganó un conductor."}</Muted>
          </View>
          {result.where === "ranking" && result.value?.kind === "error" ? message("ranking") : null}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <H2>Cómo sumar puntos</H2>
        <List>
          {d.earn_rules.map((r, i) => (
            <View
              key={r.label}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>{r.label}</Text>
                <Muted>{r.note}</Muted>
              </View>
              <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.greenText }}>{r.points}</Text>
            </View>
          ))}
        </List>
      </View>

      {d.history.length > 0 && (
        <View style={{ gap: 12 }}>
          <H2>Movimientos</H2>
          <List>
            {d.history.map((h, i) => (
              <View
                key={i}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: c.text }}>{d.reasons[h.reason] || "Puntos"}</Text>
                  <Muted>{day(h.created_at)}</Muted>
                </View>
                <Text style={{ fontFamily: font.semibold, fontSize: 15.5, fontVariant: ["tabular-nums"], color: h.points < 0 ? c.muted : c.greenText }}>
                  {(h.points > 0 ? "+" : "") + n(h.points)}
                </Text>
              </View>
            ))}
          </List>
        </View>
      )}
    </Screen>
  );
}

/** Under the balance: how far the next reward is, as a white bar on glass. */
function GoalMeter({
  balance,
  goal,
  ready,
  canRedeem,
}: {
  balance: number;
  goal: { days: number; cost: number } | null;
  ready: { days: number; cost: number } | null;
  canRedeem: boolean;
}) {
  const reduce = useReducedMotion();
  const target = goal ? Math.max(0, Math.min(1, balance / goal.cost)) : 1;
  const fill = useSharedValue(reduce ? target : 0);
  useEffect(() => {
    fill.set(reduce ? target : withDelay(250, withSpring(target, { stiffness: 90, damping: 16 })));
  }, [fill, reduce, target]);
  // Slides in from the left instead of growing: only a transform moves.
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: `${(Math.max(0, Math.min(1, fill.get())) - 1) * 100}%` }] }));
  const line = goal
    ? "Te faltan " + n(goal.cost - balance) + " para " + goal.days + " días gratis"
    : ready && canRedeem
      ? "Ya puedes canjear " + ready.days + " días gratis"
      : "Tus puntos te esperan para cuando renueves.";
  return (
    <Glass tone="onColor" style={{ borderRadius: 22, paddingHorizontal: 16, paddingVertical: 14, gap: 10 }}>
      <Text style={{ fontFamily: font.medium, fontSize: 14.5, color: "#ffffff" }}>{line}</Text>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
        style={{ height: 8, borderRadius: 999, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.28)" }}
      >
        <Animated.View style={[{ height: "100%", borderRadius: 999, backgroundColor: "#ffffff" }, bar]} />
      </View>
    </Glass>
  );
}

/** One reward: the days large, what it costs, and the way to it. */
function RewardTile({
  days,
  cost,
  balance,
  canRedeem,
  busy,
  onRedeem,
}: {
  days: number;
  cost: number;
  balance: number;
  canRedeem: boolean;
  busy: boolean;
  onRedeem: () => void;
}) {
  const { c } = useTheme();
  const short = cost - balance;
  const can = canRedeem && short <= 0;
  return (
    <View
      accessible={!can}
      accessibilityLabel={days + " días gratis, " + n(cost) + " puntos" + (short > 0 ? ", te faltan " + n(short) : "")}
      style={{ flex: 1, padding: 18, gap: 14, borderRadius: 24, backgroundColor: can ? c.greenSoft : c.surface }}
    >
      <View>
        <Text style={{ fontFamily: font.semibold, fontSize: 44, lineHeight: 48, letterSpacing: -1.6, color: can ? c.greenText : c.text }}>
          {days}
        </Text>
        <Text style={{ fontFamily: font.semibold, fontSize: 15, color: c.text }}>días gratis</Text>
        <Text style={{ marginTop: 2, fontFamily: font.regular, fontSize: 13.5, color: c.muted }}>{n(cost)} puntos</Text>
      </View>
      {can ? (
        <Button label="Canjear" size="md" disabled={busy} onPress={onRedeem} />
      ) : (
        <View style={{ gap: 6 }}>
          <View style={{ height: 6, borderRadius: 999, overflow: "hidden", backgroundColor: c.surface2 }}>
            <View style={{ width: `${Math.min(100, (100 * Math.max(0, balance)) / cost)}%`, height: "100%", borderRadius: 999, backgroundColor: c.chartBar }} />
          </View>
          <Text style={{ fontFamily: font.medium, fontSize: 13, color: c.muted }}>
            {canRedeem ? "Faltan " + n(short) : "Disponible al renovar"}
          </Text>
        </View>
      )}
    </View>
  );
}

/** Invita y gana: solid brand blue, the code as a white coupon. */
function InviteCard({
  code,
  link,
  referred,
  referredPaid,
  onShare,
}: {
  code: string;
  link: string;
  referred: number;
  referredPaid: number;
  onShare: () => void;
}) {
  const { c } = useTheme();
  return (
    <View style={{ borderRadius: 28, overflow: "hidden" }}>
      <LinearGradient
        colors={["#1a8cff", "#0066cc", "#0a4aa6"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ padding: 22, gap: 16 }}
      >
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.medium, fontSize: 15, color: "rgba(255,255,255,0.84)" }}>Invita y gana</Text>
          <Text accessibilityRole="header" style={{ fontFamily: font.semibold, fontSize: 30, lineHeight: 34, letterSpacing: -0.9, color: "#ffffff" }}>
            Un mes gratis.
          </Text>
          <Text style={{ fontFamily: font.regular, fontSize: 15, lineHeight: 21.5, color: "rgba(255,255,255,0.86)" }}>
            Cuando un conductor se registra con tu código y paga su primer mes, ganas un mes de membresía y 100 puntos.
          </Text>
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingLeft: 18,
            paddingRight: 8,
            paddingVertical: 8,
            borderRadius: 20,
            backgroundColor: "#ffffff",
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.medium, fontSize: 12.5, color: "#5d6474" }}>Tu código</Text>
            <Text
              selectable
              accessibilityLabel={"Tu código: " + code.split("").join(" ")}
              style={{ fontFamily: font.semibold, fontSize: 24, letterSpacing: 4, color: "#0b1220" }}
            >
              {code}
            </Text>
          </View>
          <CopyPill
            onCopy={() => Clipboard.setStringAsync(link)}
            label="Copiar"
            copiedLabel="Copiado"
            fg="#0b1220"
            bg="#f3f5f9"
            border="#f3f5f9"
            doneColor="#0066cc"
          />
        </View>
        <PressScale
          onPress={onShare}
          accessibilityRole="button"
          style={{
            minHeight: 52,
            borderRadius: 999,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            backgroundColor: "rgba(255,255,255,0.18)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.36)",
          }}
        >
          <Share2 size={17} color="#ffffff" />
          <Text style={{ fontFamily: font.semibold, fontSize: 15.5, color: "#ffffff" }}>Compartir invitación</Text>
        </PressScale>
        <Text style={{ fontFamily: font.regular, fontSize: 13.5, color: "rgba(255,255,255,0.8)", textAlign: "center" }}>
          {referred === 0
            ? "Todavía no has invitado a nadie."
            : (referred === 1 ? "1 conductor se registró" : referred + " se registraron") +
              " · " +
              (referredPaid === 1 ? "1 ya pagó" : referredPaid + " ya pagaron")}
        </Text>
      </LinearGradient>
      {/* A hairline so the card keeps its edge on the dark page too. */}
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 28, borderWidth: 1, borderColor: c.line }} />
    </View>
  );
}

/** A ring that fills to `value` (0 to 1) when it appears; a check when done. */
function ProgressRing({ value, done, label }: { value: number; done: boolean; label: string }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const size = 52;
  const stroke = 5;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const target = done ? 1 : Math.max(0, Math.min(1, value));
  const p = useSharedValue(reduce ? target : 0);
  useEffect(() => {
    p.set(reduce ? target : withDelay(200, withTiming(target, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [p, reduce, target]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c.chartBar}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={length}
          animatedProps={arc}
        />
      </Svg>
      {done ? (
        <Check size={20} strokeWidth={2.6} color={c.greenText} />
      ) : (
        <Text style={{ fontFamily: font.semibold, fontSize: 12.5, fontVariant: ["tabular-nums"], color: c.text }}>{label}</Text>
      )}
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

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
