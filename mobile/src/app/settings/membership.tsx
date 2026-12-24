import { useEffect, useRef, useState } from "react";
import { GlassStats, NightBand } from "@/components/platform/design";
import { MemberCard } from "@/components/platform/MemberCard";
import { confetti } from "@/components/beui/Confetti";
import { ActivityIndicator, Alert, Platform, Text, useWindowDimensions, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import * as Haptics from "expo-haptics";
import { PressScale } from "@/components/PressScale";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { Tray, useTray } from "@/components/reacticx/Tray";
import { SettleIn } from "@/components/SettleIn";
import { LoadError, Loading, Screen } from "@/components/platform/Screen";
import {
  Button,
  Empty,
  H2,
  List,
  MenuRow,
  MenuTitle,
  Message,
  Muted,
  Panel,
  TextLink,
} from "@/components/platform/ui";
import { Checkbox, Field } from "@/components/platform/forms";
import { api } from "@/lib/api";
import { rememberedPlan } from "@/lib/after-welcome";
import { invalidate, useApi } from "@/lib/use-api";
import { money, platforms, statuses } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useTheme } from "@/theme/theme";
import { font } from "@/theme/tokens";

// Membresía (/driver/membership: MembershipView + YappyCheckout on the web).
// Paying asks Yappy to send the request to the driver's Yappy app; the
// screen checks every few seconds until Yappy confirms it to the server.
//
// The checkout runs in a tray: the plan, then the Yappy number and the
// consent, then "Abre Yappy y confirma". A renewal (the last plan, or a
// reminder's link) opens straight on the second step, so it stays two taps
// (#11). When Yappy confirms, the tray leaves and "Pago confirmado" settles
// in on the page.

type Membership = {
  /** The card (December 22, 2026; missing from older servers). */
  card?: { active: boolean; until: string | null; ended?: string | null; days_left: number | null; month_saved: number | null };
  state: { status: string; lifetime: boolean };
  free: boolean;
  verified: boolean;
  payments_enabled: boolean;
  /** Plan B for the App Store (#45): false hides the payment on that platform. */
  pay_in_app?: { ios: boolean; android: boolean };
  /** The plan paid last time (#11; missing from older servers). */
  last_plan?: "monthly" | "annual" | null;
  phone: string;
  valid_until_label: string | null;
  renew_open: boolean;
  /** "25 de enero", while renewing isn't open yet. */
  renew_from?: string | null;
  pending: boolean;
  orders: { id: string; status: string; title: string; detail: string }[];
  receipts: { id: string; title: string; date: string }[];
};

const PLANS = {
  monthly: {
    label: "Mensual",
    price: "$15.00",
    note: "al mes",
    consent:
      "Acepto pagar $15.00 por un mes de membresía. La renovación es manual y no hay cargos automáticos.",
  },
  annual: {
    label: "Anual",
    price: "$150.00",
    note: "un solo pago · ahorras 17%",
    consent:
      "Acepto pagar $150.00 en un solo pago por 12 meses de membresía. No hay cargos automáticos ni renovación automática.",
  },
} as const;
type PlanId = keyof typeof PLANS;

/** Yappy's own orange (their button's theme), for the pay action. */
const YAPPY_ORANGE = "#ff7900";

/** Why a payment that was waiting for Yappy didn't go through. */
const NOT_PAID: Record<string, string> = {
  rejected: "Yappy rechazó el pago. Revisa tu saldo o tu límite e intenta de nuevo.",
  cancelled: "El pago se canceló en Yappy. Puedes intentarlo de nuevo.",
  expired: "La solicitud venció sin confirmarse. Puedes enviarla de nuevo.",
};

type Confirmed = { id: string; detail: string; until: string | null };

/** What replaces the checkout once Yappy confirms (PaymentConfirmed on the web). */
function PaymentConfirmed({ payment, onDone }: { payment: Confirmed; onDone: () => void }) {
  const { c } = useTheme();
  return (
    <Panel style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}>
      <Text accessibilityRole="header" style={{ textAlign: "center", fontFamily: font.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: c.text }}>
        Tu membresía está activa
      </Text>
      <Muted style={{ textAlign: "center" }}>
        {payment.until ? "Recibimos tu pago. Vale hasta el " + payment.until + "." : "Recibimos tu pago."}
      </Muted>
      <Text style={{ fontFamily: font.regular, fontSize: 13.5, color: c.muted, textAlign: "center" }}>
        {payment.detail}
      </Text>
      <View style={{ alignSelf: "stretch", gap: 10, marginTop: 14 }}>
        <Button
          label="Ver beneficios"
          onPress={() => {
            onDone();
            router.dismissTo("/benefits");
          }}
        />
        <Button
          label="Ver recibo"
          variant="secondary"
          onCard
          onPress={() => router.push(("/receipt/" + payment.id) as Href)}
        />
      </View>
    </Panel>
  );
}

/**
 * The profile's WhatsApp as a starting Yappy number, only when it is a
 * Panama number (8 digits, with or without 507). Anything else starts
 * empty: the field takes 8 digits, and iOS refuses every edit to a longer
 * value, so a foreign number (+34…) couldn't be erased or typed over
 * (TestFlight, December 17, 2026).
 */
function yappyGuess(phone: string | null | undefined) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 8) return digits;
  if (digits.length === 11 && digits.startsWith("507")) return digits.slice(3);
  return "";
}

/** The checkout in the tray: plan → Yappy → waiting for the confirmation. */
function CheckoutViews({
  plan,
  onPlan,
  phone,
  onPhone,
  consent,
  onConsent,
  busy,
  pending,
  failures,
  message,
  onPay,
  onCancel,
}: {
  plan: PlanId;
  onPlan: (id: PlanId) => void;
  phone: string;
  onPhone: (v: string) => void;
  consent: boolean;
  onConsent: (v: boolean) => void;
  busy: boolean;
  pending: boolean;
  /** Goes up each time a payment that was waiting ends without being paid. */
  failures: number;
  message: string;
  onPay: () => Promise<boolean>;
  /** Gives up on the payment waiting for Yappy (true once it's closed). */
  onCancel: () => Promise<boolean>;
}) {
  const { c } = useTheme();
  const { setView, goBack, canGoBack, close, view } = useTray();
  const disabled = busy || pending;
  // Already waiting on Yappy (reopened while pending): straight to that view.
  useEffect(() => {
    if (pending && view !== "waiting") setView("waiting");
  }, [pending, view, setView]);
  // Yappy said no, or the request ran out: back to paying, with the reason.
  const seen = useRef(failures);
  useEffect(() => {
    if (failures === seen.current) return;
    seen.current = failures;
    if (!pending) setView("pay");
  }, [failures, pending, setView]);
  return (
    <>
      <Tray.View id="plan">
        <Tray.Header title="Elige tu plan" subtitle="Renovación manual. Sin cargos automáticos." />
        <Tray.Body>
          <View accessibilityRole="radiogroup" accessibilityLabel="Plan de membresía" style={{ gap: 10 }}>
            {(Object.keys(PLANS) as PlanId[]).map((id) => {
              const selected = plan === id;
              return (
                <PressScale
                  key={id}
                  onPress={() => {
                    if (!selected) void Haptics.selectionAsync();
                    onPlan(id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 16,
                    paddingHorizontal: 18,
                    borderRadius: 20,
                    backgroundColor: c.surface,
                    borderWidth: 2,
                    borderColor: selected ? c.text : "transparent",
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.regular, fontSize: 14, color: c.muted }}>{PLANS[id].label}</Text>
                    <Text style={{ fontFamily: font.bold, fontSize: 24, letterSpacing: -0.5, color: c.text }}>
                      {PLANS[id].price}
                    </Text>
                    <Text style={{ fontFamily: font.regular, fontSize: 13, color: c.greenText }}>{PLANS[id].note}</Text>
                  </View>
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: selected ? 7 : 2,
                      borderColor: selected ? c.text : c.faint,
                      transitionProperty: "borderWidth",
                      transitionDuration: 160,
                    }}
                  />
                </PressScale>
              );
            })}
          </View>
          <Button label="Continuar" onPress={() => (canGoBack ? goBack() : setView("pay"))} />
        </Tray.Body>
      </Tray.View>

      <Tray.View id="pay">
        <Tray.Header title="Confirma tu pago" />
        <Tray.Body>
          {/* The chosen plan as a card with a real button to change it: a
              bold "Cambiar de plan" line didn't read as a button (the user,
              December 17, 2026). */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingVertical: 14,
              paddingLeft: 18,
              paddingRight: 12,
              borderRadius: 20,
              backgroundColor: c.surface,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: font.regular, fontSize: 14, color: c.muted }}>
                {"Plan " + PLANS[plan].label.toLowerCase()}
              </Text>
              <Text style={{ fontFamily: font.bold, fontSize: 22, letterSpacing: -0.4, color: c.text }}>
                {PLANS[plan].price}
              </Text>
              <Text style={{ fontFamily: font.regular, fontSize: 13, color: c.muted }}>{PLANS[plan].note}</Text>
            </View>
            <Button
              label="Cambiar"
              variant="secondary"
              size="md"
              onCard
              disabled={disabled}
              onPress={() => (canGoBack ? goBack() : setView("plan"))}
            />
          </View>
          <Field
            label="Tu número de Yappy"
            onTray
            value={phone}
            onChangeText={onPhone}
            keyboardType="number-pad"
            autoComplete="tel"
            maxLength={8}
            placeholder="60000000"
            editable={!disabled}
          />
          <Checkbox checked={consent} onChange={onConsent} disabled={disabled}>
            {PLANS[plan].consent}
          </Checkbox>
          {message ? <Message kind="error">{message}</Message> : null}
          <PressScale
            onPress={async () => {
              if (await onPay()) setView("waiting");
            }}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ disabled, busy }}
            style={{
              minHeight: 52,
              borderRadius: 999,
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: YAPPY_ORANGE,
              opacity: disabled ? 0.5 : 1,
            }}
          >
            {busy ? <ActivityIndicator size="small" color="#ffffff" /> : null}
            <Text style={{ fontFamily: font.semibold, fontSize: 16, color: "#ffffff" }}>
              {busy ? "Conectando con Yappy…" : "Pagar con Yappy"}
            </Text>
          </PressScale>
        </Tray.Body>
      </Tray.View>

      <Tray.View id="waiting">
        <Tray.Body style={{ alignItems: "center", paddingTop: 12 }}>
          <Waiting color={YAPPY_ORANGE} />
          <H2 style={{ textAlign: "center" }}>Abre Yappy y confirma</H2>
          <Tray.Text style={{ textAlign: "center" }}>
            Te enviamos la solicitud de {PLANS[plan].price} a tu Yappy. Cuando la confirmes, tu membresía se activa aquí.
          </Tray.Text>
          <Button label="Listo" variant="secondary" onPress={close} style={{ alignSelf: "stretch" }} />
          {/* A wrong number or a request ignored in Yappy left the payment
              waiting with no way out (TestFlight, December 2026). */}
          {pending && (
            <Button
              label="Cancelar este pago"
              variant="ghost"
              onPress={() => {
                const confirmed = async () => {
                  if (await onCancel()) setView("pay");
                };
                // React Native Web's Alert shows nothing: the browser asks.
                if (Platform.OS === "web") {
                  if (globalThis.confirm("¿Cancelar este pago? Si ya lo confirmaste en Yappy, se aplica igual."))
                    void confirmed();
                  return;
                }
                Alert.alert("¿Cancelar este pago?", "Si ya lo confirmaste en Yappy, se aplica igual.", [
                  { text: "No", style: "cancel" },
                  { text: "Cancelar pago", style: "destructive", onPress: () => void confirmed() },
                ], { cancelable: true });
              }}
              style={{ alignSelf: "stretch" }}
            />
          )}
        </Tray.Body>
      </Tray.View>
    </>
  );
}

/** Two soft rings breathing out from a dot while Yappy is asked (slow on
 * purpose: it says "waiting", not "working"); still with reduced motion. */
function Waiting({ color }: { color: string }) {
  const reduce = useReducedMotion();
  const ring = (delay: number) => ({
    position: "absolute" as const,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: color,
    opacity: 0.18,
    animationName: { from: { transform: [{ scale: 0.6 }], opacity: 0.35 }, to: { transform: [{ scale: 1.5 }], opacity: 0 } },
    animationDuration: "1800ms",
    animationIterationCount: "infinite" as const,
    animationTimingFunction: "ease-out" as const,
    animationDelay: delay + "ms",
  });
  return (
    <View style={{ width: 96, height: 96, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
      {!reduce && <Animated.View style={ring(0)} />}
      {!reduce && <Animated.View style={ring(900)} />}
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: color }} />
    </View>
  );
}

export default function MembershipScreen() {
  const { c } = useTheme();
  const { width, height } = useWindowDimensions();
  const session = useSession();
  // pagar=1: opened from "Activar membresía" / "Renovar" (Inicio's card, a
  // benefit, a reminder): the pay sheet opens by itself (December 18, 2026).
  const params = useLocalSearchParams<{ plan?: string; pagar?: string }>();
  const { data, error, reload, refresh } = useApi<Membership>("/api/app/driver/membership");
  const [plan, setPlan] = useState<PlanId>(params.plan === "annual" ? "annual" : "monthly");
  const [phone, setPhone] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  // Set when this screen saw the payment go from pending to paid: the
  // checkout gives way to "Pago confirmado", which settles in (SettleIn).
  const [confirmed, setConfirmed] = useState<Confirmed | null>(null);
  const wasPending = useRef(false);
  const cancelling = useRef(false);
  const [failures, setFailures] = useState(0);
  const planChosen = useRef(Boolean(params.plan));
  const [checkout, setCheckout] = useState(false);
  const [startView, setStartView] = useState<"plan" | "pay">("plan");

  // The plan picked on the onboarding's paywall, if no link chose one: the
  // tray then opens straight on "Pagar con Yappy" (December 18, 2026).
  useEffect(() => {
    if (planChosen.current) return;
    void rememberedPlan().then((p) => {
      if (!p || planChosen.current) return;
      planChosen.current = true;
      setPlan(p);
    });
  }, []);

  // A renewal starts on the plan paid last time, unless a link chose one.
  const lastPlan = data?.last_plan;
  useEffect(() => {
    if (lastPlan && !planChosen.current) {
      planChosen.current = true;
      setPlan(lastPlan);
    }
  }, [lastPlan]);

  const pending = Boolean(data?.pending);
  // Plan B (#45): the server can turn payments off in the iPhone app; it then
  // shows only the membership's status and receipts.
  const payHere =
    Platform.OS === "web" || data?.pay_in_app?.[Platform.OS as "ios" | "android"] !== false;
  // Every 4 seconds while a payment waits for Yappy, every 30 otherwise.
  useEffect(() => {
    const timer = setInterval(() => void refresh(), pending ? 4000 : 30000);
    return () => clearInterval(timer);
  }, [pending, refresh]);
  useEffect(() => {
    if (!data) return;
    const top = data.orders[0];
    const paid = top?.status === "paid";
    if (wasPending.current && !data.pending && paid) {
      setMessage("");
      setConfirmed({
        id: top.id,
        // The order's title carries the amount and, for a year, "Anual"
        // ("$150.00 · Anual · Pagado"); take each part wherever it sits.
        detail: [
          top.title.match(/\$[\d.,]+/)?.[0],
          top.title.includes("Anual") ? "Anual" : "Mensual",
          "Ref. " + top.id,
        ]
          .filter(Boolean)
          .join(" · "),
        until: data.valid_until_label,
      });
      setCheckout(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      invalidate("/api/app/driver/home");
      invalidate("/api/app/driver/account");
    } else if (wasPending.current && !data.pending) {
      // Their own "Cancelar este pago" needs no explanation.
      const own = cancelling.current;
      cancelling.current = false;
      setMessage(own ? "" : (NOT_PAID[top?.status ?? ""] ?? NOT_PAID.expired));
      setFailures((n) => n + 1);
      if (!own) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    wasPending.current = data.pending;
  }, [data]);

  // The card on the band lights up, and the confetti says the rest (December 22, 2026).
  const celebrated = confirmed?.id;
  useEffect(() => {
    if (!celebrated) return;
    const colors = ["#ffffff", "#cfe6f8", "#8dc3e8", "#0b1220", "#5fb0ff"];
    const timer = setTimeout(() => {
      confetti({ origin: { x: 0, y: height * 0.42 }, angle: 62, spread: 46, power: 1.35, count: 45, colors });
      confetti({ origin: { x: width, y: height * 0.42 }, angle: 118, spread: 46, power: 1.35, count: 45, colors });
    }, 420);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per payment, whatever the window does
  }, [celebrated]);

  const autoOpened = useRef(false);
  const canPay = Boolean(
    data &&
      payHere &&
      data.state.status === "enabled" &&
      !data.state.lifetime &&
      !data.free &&
      data.verified &&
      data.payments_enabled &&
      data.renew_open,
  );
  useEffect(() => {
    if (params.pagar !== "1" || autoOpened.current || !canPay) return;
    autoOpened.current = true;
    // A renewal (a plan paid before, or chosen by the link) skips the plan step.
    setStartView(planChosen.current ? "pay" : "plan");
    setCheckout(true);
  }, [params.pagar, canPay]);

  async function pay(): Promise<boolean> {
    if (!data) return false;
    const number = (phone ?? yappyGuess(data.phone)).replace(/\D/g, "");
    if (pending) {
      setMessage("Ya tienes un pago pendiente. Espera la confirmación de Yappy.");
      return false;
    }
    if (!consent) {
      setMessage("Acepta el precio y las condiciones antes de continuar.");
      return false;
    }
    if (!/^6\d{7}$/.test(number)) {
      setMessage("Escribe tu número de Yappy de 8 dígitos.");
      return false;
    }
    setBusy(true);
    cancelling.current = false;
    setMessage("");
    try {
      await api("/api/app/driver/membership/pay", {
        method: "POST",
        body: { plan, phone: number, accepted: consent, platform: Platform.OS },
        timeoutMs: 45000,
      });
      setMessage(
        "Te enviamos la solicitud de pago a tu Yappy. Ábrelo y confírmala; tu membresía se actualizará aquí.",
      );
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await refresh();
      return true;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "No pudimos conectar con Yappy.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function cancel(): Promise<boolean> {
    cancelling.current = true;
    try {
      await api("/api/app/driver/membership/cancel", { method: "POST" });
      setMessage("");
      await refresh();
      return true;
    } catch (e) {
      cancelling.current = false;
      Alert.alert("No pudimos cancelar el pago", e instanceof Error ? e.message : "Intenta nuevamente.");
      return false;
    }
  }

  const about =
    "Te da acceso a los descuentos que usas en persona en los comercios aliados: combustible, comida, taller y más.";
  // Their card on Inicio's gradient, as in Cuenta (December 22, 2026; the
  // price stood here before): lit with what's left and what it saved them,
  // dimmed with the price until they pay.
  const me = session.state.status === "signedIn" ? session.state.profile : null;
  const card = data?.card;
  const active = card?.active ?? Boolean(data && (data.valid_until_label || data.state.lifetime || data.free));
  // Paid before, whether it still runs or already ended.
  const renewing = Boolean(data?.valid_until_label || card?.ended || data?.last_plan);
  const facts = [
    ...(card?.days_left != null
      ? [{ label: card.days_left === 1 ? "Día restante" : "Días restantes", value: String(Math.max(0, card.days_left)) }]
      : []),
    ...(card?.month_saved != null ? [{ label: "Ahorrado este mes", value: money(card.month_saved) }] : []),
  ];
  const header = (
    <NightBand back title="Membresía">
      {me ? (
        <MemberCard
          style={{ marginTop: 24 }}
          name={me.full_name || "Tu cuenta"}
          detail={me.status === "verified" ? platforms[me.platform || ""] || "Conductor RidePerks" : statuses[me.status]}
          verified={me.status === "verified"}
          active={active}
          label={active && card?.until ? "Activa hasta" : card?.ended ? "Venció el" : "Membresía"}
          value={!data ? null : active ? (card?.until ?? (data.state.lifetime ? "Permanente" : "Activa")) : (card?.ended ?? "Sin activar")}
        />
      ) : null}
      {active && facts.length ? (
        <View style={{ marginTop: 18 }}>
          <GlassStats items={facts} />
        </View>
      ) : null}
    </NightBand>
  );

  if (!data)
    return (
      <Screen header={header}>
        {error ? <LoadError message={error} onRetry={reload} /> : <Loading />}
      </Screen>
    );

  const blocked = data.state.status !== "enabled";
  const showsCheckout =
    payHere && !blocked && !data.state.lifetime && !data.free && data.verified && data.payments_enabled;

  return (
    <Screen header={header}>
      {blocked ? (
        <Empty
          title={data.state.status === "suspended" ? "Tu acceso está suspendido" : "Tu acceso está cancelado"}
          action={{ label: "Hablar con el equipo", onPress: () => router.push("/settings/help") }}
        >
          Un pago no retira este bloqueo. Escríbenos para revisarlo.
        </Empty>
      ) : data.state.lifetime ? (
        <Empty title="Tienes acceso permanente">No necesitas pagar una membresía mensual.</Empty>
      ) : data.free ? (
        <Empty title="El acceso gratuito sigue activo">
          Todavía no necesitas pagar. Aquí verás el pago cuando empiece.
        </Empty>
      ) : !data.verified ? (
        <Empty
          title="Primero verifica tu cuenta"
          action={{ label: "Verificar ahora", onPress: () => router.push("/settings/verify") }}
        >
          Para pagar y usar beneficios necesitamos aprobar tu perfil.
        </Empty>
      ) : !payHere ? (
        data.valid_until_label ? null : (
          <Empty title="No tienes una membresía activa">Aquí verás su estado y tus recibos.</Empty>
        )
      ) : !data.payments_enabled ? (
        <Message kind="error">El pago está fuera de servicio por un momento. Escríbenos desde Ayuda.</Message>
      ) : (
        <View style={{ gap: 28 }}>
          {confirmed ? (
            <SettleIn>
              <PaymentConfirmed payment={confirmed} onDone={() => setConfirmed(null)} />
            </SettleIn>
          ) : data.renew_open ? (
            <Panel>
              <H2>{renewing ? "Renueva tu membresía" : "Activa tu tarjeta"}</H2>
              {pending ? (
                <Muted>Esperando que confirmes el pago en Yappy.</Muted>
              ) : (
                <View style={{ gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
                    <Text style={{ fontFamily: font.semibold, fontSize: 44, lineHeight: 50, letterSpacing: -1.8, color: c.text }}>$15</Text>
                    <Text style={{ fontFamily: font.medium, fontSize: 17, color: c.muted }}>al mes</Text>
                  </View>
                  <Muted>
                    {renewing
                      ? "O $150 por un año: ahorras 17% y no renuevas cada mes. Pagas con Yappy."
                      : "O $150 por un año: ahorras 17%. Pagas con Yappy."}
                  </Muted>
                </View>
              )}
              <Button
                label={pending ? "Ver pago en espera" : renewing ? "Renovar con Yappy" : "Elegir plan y pagar"}
                variant={pending ? "secondary" : "default"}
                onCard={pending}
                onPress={() => {
                  setMessage("");
                  setStartView(planChosen.current ? "pay" : "plan");
                  setCheckout(true);
                }}
              />
            </Panel>
          ) : (
            <View style={{ gap: 14 }}>
              <Button label="Ver beneficios" onPress={() => router.dismissTo("/benefits")} />
              {data.renew_from ? (
                <Muted style={{ textAlign: "center" }}>Podrás renovar desde el {data.renew_from}. Te avisamos antes de que venza.</Muted>
              ) : null}
            </View>
          )}
          <Tray
            open={checkout}
            onOpenChange={setCheckout}
            label="Pagar la membresía"
            defaultView={startView}
            dismissible={!busy}
          >
            <CheckoutViews
              plan={plan}
              onPlan={(id) => {
                planChosen.current = true;
                setPlan(id);
                setConsent(false);
              }}
              phone={phone ?? yappyGuess(data.phone)}
              onPhone={(v) => setPhone(v.replace(/\D/g, ""))}
              consent={consent}
              onConsent={setConsent}
              busy={busy}
              pending={pending}
              failures={failures}
              message={message}
              onPay={pay}
              onCancel={cancel}
            />
          </Tray>
          {message && !checkout ? <Muted>{message}</Muted> : null}
          {data.orders.length > 0 && (
            <View>
              <H2 style={{ marginBottom: 16 }}>Tus pagos</H2>
              <List>
                {data.orders.map((o, i) => (
                  <View
                    key={o.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 14,
                      paddingVertical: 15,
                      borderBottomWidth: i === data.orders.length - 1 ? 0 : 1,
                      borderBottomColor: c.line,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 15.7, color: c.text }}>{o.title}</Text>
                      <Muted>{o.detail}</Muted>
                    </View>
                    {o.status === "paid" && (
                      <TextLink label="Recibo" onPress={() => router.push(("/receipt/" + o.id) as Href)} />
                    )}
                  </View>
                ))}
              </List>
            </View>
          )}
        </View>
      )}
      {!showsCheckout && data.receipts.length > 0 && (
        <View>
          <MenuTitle>Recibos</MenuTitle>
          {data.receipts.map((r) => (
            <MenuRow
              key={r.id}
              label={r.title}
              value={r.date}
              onPress={() => router.push(("/receipt/" + r.id) as Href)}
            />
          ))}
        </View>
      )}
      {/* What it gives, at the foot: the band is only the card. */}
      {!blocked && <Muted>{about}</Muted>}
      {showsCheckout && renewing && (
        <Muted>
          Si renuevas antes del vencimiento, el tiempo nuevo se suma al que te queda. Cada beneficio mantiene sus
          condiciones y límites.
        </Muted>
      )}
    </Screen>
  );
}
