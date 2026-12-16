import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { BadgeCheck, Check, Fuel } from "lucide-react";
import { SITE_DESCRIPTION, SITE_TITLE, publicPage } from "@/lib/share";
import { MERCHANT_WHATSAPP, WHATSAPP_NUMBER } from "@/lib/contact";
import { CardDeal, type DealCard } from "@/components/ui/card-deal";
import { CircularSplitRoll, type RollItem } from "@/components/ui/circular-split-roll";
import { cn } from "@/lib/utils";
import { LEGAL_ENTITY } from "@/lib/platform/legal";
import SilkGradient from "@/components/site/SilkGradient";
import SiteShell from "@/components/site/SiteShell";
import { CONTAINER, Chip, Cta, H2, JoinCta, Phone, SECTION, d } from "@/components/site/ui";

export const metadata: Metadata = publicPage("/", SITE_TITLE, SITE_DESCRIPTION);

/* ---------- Hero ---------- */

function Hero() {
  return (
    <section
      id="top"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden sm:h-[100svh] sm:min-h-[660px]"
    >
      <SilkGradient lift={0.08} />
      <div className={cn(CONTAINER, "relative flex min-h-0 flex-1 flex-col pt-28 sm:pt-36 lg:pt-40")}>
        <div className="grid gap-7 lg:grid-cols-12 lg:items-end lg:gap-10">
          <h1 className="rpx-in text-[clamp(3.1rem,8.2vw,6.6rem)] font-semibold leading-[1.08] tracking-[-0.05em] lg:col-span-7">
            <span className="block">Tu trabajo</span>
            <span className="block text-[var(--iris)]">rinde más.</span>
          </h1>
          <div className="rpx-in lg:col-span-5 lg:pb-3" style={d(120)}>
            <p className="max-w-md text-pretty text-[17px] leading-relaxed text-[var(--muted)] sm:text-lg">
              <span className="block font-medium text-[var(--ink)]">
                La plataforma de beneficios y descuentos para conductores y motorizados de apps de transporte y delivery
                en Panamá.
              </span>
              <span className="mt-2 block">Ahorra en gasolina, comida y taller desde tu teléfono.</span>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Cta href="/register">Crear mi cuenta</Cta>
              <Cta href="#como-funciona" tone="light">
                Cómo funciona
              </Cta>
            </div>
          </div>
        </div>

        <div className="relative mx-auto mt-12 h-[400px] w-[250px] flex-none sm:mt-14 sm:h-auto sm:min-h-[200px] sm:w-[330px] sm:flex-1">
          <Phone
            src="/brand/screens/ios-inicio.png"
            alt="Pantalla de inicio de la app RidePerks: ahorraste $34.20 este mes con 7 beneficios usados."
            sizes="(min-width: 640px) 330px, 250px"
            priority
            className="rpx-rise"
          />
          <div className="rpx-in absolute -left-8 top-[290px] z-10 sm:-left-[190px] sm:top-[110px]" style={d(900)}>
            <div className="rpx-float origin-left scale-[0.86] sm:scale-100">
              <Chip
                icon={<Fuel size={18} strokeWidth={1.75} aria-hidden="true" />}
                title="Ahorraste $2.00"
                text="en combustible"
              />
            </div>
          </div>
          <div className="rpx-in absolute -right-[200px] top-[250px] z-10 hidden sm:block" style={d(1050)}>
            <div className="rpx-float origin-right scale-[0.86] sm:scale-100" style={{ "--f": "-3s" } as CSSProperties}>
              <Chip
                icon={<BadgeCheck size={18} strokeWidth={1.75} aria-hidden="true" />}
                title="Beneficio confirmado"
                text="queda en tu actividad"
              />
            </div>
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-white/0 to-white sm:h-24"
      />
    </section>
  );
}

/* ---------- Manifesto ---------- */

function Manifesto() {
  return (
    <section className="pb-12 pt-28 sm:pb-16 sm:pt-40">
      <div className="mx-auto max-w-[1120px] px-6 text-center">
        <span data-rv aria-hidden="true" className="rpx-mark rpx-mark-grad mx-auto w-12 sm:w-14" />
        <h2
          data-rv
          style={d(100)}
          className="mt-10 text-[clamp(1.9rem,4.4vw,3.6rem)] font-semibold leading-[1.1] tracking-[-0.035em]"
        >
          <span className="block text-balance text-[var(--faint)]">Tú manejas para ganar más.</span>
          <span className="block text-balance">
            Nosotros te ayudamos a <span className="text-[var(--iris)]">gastar menos.</span>
          </span>
        </h2>
      </div>
    </section>
  );
}

/* ---------- Beneficios ---------- */

// The four categories as cards dealt onto a night-blue band as the page
// scrolls (components/ui/card-deal.tsx, December 9, 2026). Type only: the
// icon tiles they had read as generic. The links they had moved under the
// band (dealt cards can't be clicked).
const BENEFITS = [
  {
    title: "Combustible",
    detail: "Descuentos en gasolineras aliadas, donde ya cargas cada semana.",
  },
  {
    title: "Comida",
    detail: "Precios especiales donde comes entre viaje y viaje, sin cambiar tu ruta.",
  },
  {
    title: "Taller",
    detail: "Mantenimiento y repuestos más baratos para tu herramienta de trabajo.",
  },
  {
    title: "Salud",
    detail: "Farmacias, clínicas y bienestar para quien vive al volante.",
  },
];

const BENEFIT_CARDS: DealCard[] = BENEFITS.map((b, i) => ({
  label: `${b.title}: ${b.detail}`,
  content: (
    // The card is the container (cqw measures it); colours come from --deal-*, so the copy filled with the
    // light turns white on blue.
    <div className="h-full w-full bg-[var(--deal-bg,#ffffff)] text-[var(--deal-ink,#0b1220)] [container-type:size]">
      <div className="flex h-full flex-col justify-between p-[6.5cqw]">
        <div className="flex items-start justify-between gap-4">
          <span className="text-[max(30px,8.5cqw)] font-semibold leading-none tracking-[-0.045em]">{b.title}</span>
          <span className="pt-[0.6cqw] text-[max(12px,2.6cqw)] font-semibold tabular-nums text-[var(--deal-accent,#0066cc)]">
            0{i + 1}
          </span>
        </div>
        <p className="max-w-[78%] text-pretty text-[max(14px,3.5cqw)] leading-[1.35] text-[var(--deal-mute,rgba(11,18,32,0.62))]">
          {b.detail}
        </p>
      </div>
    </div>
  ),
}));

// White to night and back, eased, so the navy band grows out of the page and
// melts back into it instead of starting and ending on a hard edge (the
// user's call, December 9, 2026). The dusk passes through the brand's blues
// rather than grey.
const NIGHT = "#0b1220";
const DUSK =
  "linear-gradient(180deg in oklab, #ffffff 0%, #f6f9fd 12%, #e4eef9 26%, #bcd3ee 40%, #7fa3d2 52%, #44699f 63%, #25416f 73%, #172a4f 82%, #101c36 90%, #0c1426 96%, #0b1220 100%)";
const DAWN =
  "linear-gradient(180deg in oklab, rgba(255,255,255,0) 0%, rgba(255,255,255,0.03) 10%, rgba(255,255,255,0.1) 20%, rgba(255,255,255,0.22) 30%, rgba(255,255,255,0.35) 40%, rgba(255,255,255,0.5) 50%, rgba(255,255,255,0.65) 60%, rgba(255,255,255,0.78) 70%, rgba(255,255,255,0.9) 80%, rgba(255,255,255,0.97) 90%, #ffffff 100%)";

function Benefits() {
  return (
    <div id="beneficios" className="scroll-mt-[-55svh] sm:scroll-mt-[-70svh]">
      {/* Dusk: the page darkens into the band over most of a screen. */}
      <div aria-hidden="true" className="h-[55svh] sm:h-[70svh]" style={{ background: DUSK }} />
      <CardDeal
        cards={BENEFIT_CARDS}
        length={3.2}
        aspect={0.56}
        radius={28}
        curl={90}
        headroom={0.15}
        footroom={0.2}
        ariaLabel="Beneficios"
        foreground={
          // Dawn: once the cards are down, the foot of the screen (and the light following the pointer) fades into
          // the white page, so the band leaves without an edge.
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[30svh]"
            style={{ background: DAWN, opacity: "clamp(0, (var(--form) - 0.5) * 2, 1)" }}
          />
        }
      >
        {/* Night band: the brand's deepest navy and a blue bloom rising as the cards land. */}
        <div className="absolute inset-0" style={{ background: NIGHT }} />
        <div
          className="absolute inset-x-[-20%] bottom-0 h-[110svh]"
          style={{
            opacity: "calc(0.1 + var(--form) * 0.9)",
            translate: "0 calc((1 - var(--form)) * 18svh)",
          }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(55%_62%_at_50%_100%,#eaf3fb_0%,#8dc3e8_16%,#2a80d8_32%,#0066cc_46%,#003b80_64%,#0b1a33_82%,transparent_96%)]" />
        </div>
        {/* The line the cards are dealt over: it lifts, blurs and fades as the first card comes up. */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5 pb-[6svh] text-center">
          <h2
            className="text-balance text-[clamp(2.5rem,6.4vw,5rem)] font-semibold leading-[1.02] tracking-[-0.045em] text-white"
            style={{
              opacity: "clamp(0, 1 - (var(--p) - 0.01) * 11, 1)",
              translate: "0 calc(clamp(0, var(--p) - 0.01, 0.1) * -60svh)",
              filter: "blur(calc(clamp(0, var(--p) - 0.01, 0.1) * 60px))",
            }}
          >
            <span className="block">Una membresía.</span>
            <span className="block text-white/55">Todo incluido.</span>
          </h2>
        </div>
      </CardDeal>

      <section className="pb-24 pt-6 sm:pb-36 sm:pt-10">
        <div className={CONTAINER}>
          <div data-rv className="flex flex-col items-center gap-4 text-center">
            <p className="max-w-md text-pretty text-lg text-[var(--muted)]">
              Cada beneficio muestra sus condiciones y límites antes de ir.
            </p>
            <Cta href="/descuentos" tone="light">
              Ver todos los descuentos
            </Cta>
          </div>

          <div data-rv className="relative mt-16 overflow-hidden rounded-[28px] bg-[var(--mist)] p-7 sm:mt-20 sm:p-10">
            <div className="relative flex flex-col gap-7 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h3 className="text-[clamp(1.6rem,3vw,2.25rem)] font-semibold leading-tight tracking-[-0.035em]">
                  ¿Tienes un comercio?
                </h3>
                <p className="mt-2 text-pretty text-lg text-[var(--muted)]">
                  Unirte no le cuesta nada a tu negocio. Escríbenos y te contamos cómo funciona.
                </p>
              </div>
              {/* WhatsApp first: most businesses want to talk before signing up (December 16, 2026). */}
              <div className="flex flex-wrap gap-3 self-start xl:flex-none xl:self-auto">
                <Cta href={MERCHANT_WHATSAPP}>Escríbenos por WhatsApp</Cta>
                <Cta href="/comercios" tone="light">
                  Cómo funciona para comercios
                </Cta>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------- Cómo funciona ---------- */

const STEPS = [
  {
    title: "Crea tu cuenta",
    detail: "Gratis y en un minuto: tu nombre, correo, WhatsApp y la plataforma en la que trabajas.",
  },
  {
    title: "Verifica tu perfil",
    detail: "Sube una captura de tu perfil de Uber, InDrive o PedidosYa. El equipo la revisa y aprueba tu cuenta.",
  },
  {
    title: "Muestra tu código",
    detail:
      "En el comercio generas un QR de un solo uso. Lo escanean, confirman el descuento y tu ahorro queda registrado.",
  },
];

function HowItWorks() {
  return (
    <section id="como-funciona" className={SECTION}>
      <div className={cn(CONTAINER, "grid items-center gap-14 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:col-span-6">
          <h2 data-rv className={H2}>
            Tres pasos.
          </h2>
          <ol className="mt-10 border-t border-[var(--line)] sm:mt-14">
            {STEPS.map(({ title, detail }, i) => (
              <li
                key={title}
                data-rv
                style={d(i * 90)}
                className="grid grid-cols-[3.25rem_1fr] gap-x-2 border-b border-[var(--line)] py-7 sm:grid-cols-[4.5rem_1fr]"
              >
                <span className="pt-1 text-sm font-semibold tabular-nums text-[var(--iris)]">0{i + 1}</span>
                <div>
                  <h3 className="text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{title}</h3>
                  <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[var(--muted)]">{detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div data-rv className="lg:col-span-5 lg:col-start-8">
          <div className="rpx-silk-still relative h-[520px] overflow-hidden rounded-[32px] sm:h-[600px]">
            <Phone
              src="/brand/screens/ios-qr.png"
              alt="Código QR para mostrar en el comercio, con cuenta regresiva y código corto de respaldo."
              sizes="(min-width: 640px) 300px, 250px"
              className="absolute left-1/2 top-16 w-[250px] -translate-x-1/2 sm:top-20 sm:w-[300px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- La app ---------- */

const SCREENS = [
  {
    title: "Encuentra",
    text: "Busca por categoría o mira qué está abierto ahora.",
    src: "/brand/screens/ios-beneficios.png",
    alt: "Lista de beneficios con buscador y filtros: combustible, café gratis, almuerzo y cambio de aceite.",
  },
  {
    title: "Elige",
    text: "Condiciones, límites y horario claros antes de ir.",
    src: "/brand/screens/ios-detalle.png",
    alt: "Detalle de un beneficio: $0.10 menos por galón en Estación Vía España, abierta las 24 horas.",
  },
  {
    title: "Muestra tu código",
    text: "Un QR de un solo uso que vence en dos minutos.",
    src: "/brand/screens/ios-qr.png",
    alt: "Código QR para mostrar en el comercio, con cuenta regresiva y código corto de respaldo.",
  },
  {
    title: "Listo",
    text: "El comercio confirma y tu ahorro queda registrado.",
    src: "/brand/screens/ios-confirmado.png",
    alt: "Pantalla de beneficio confirmado: el comercio lo registró en tu actividad.",
  },
];

// On wide screens the four steps roll on two wheels as the page scrolls (components/ui/circular-split-roll.tsx,
// pasted by the user, December 9, 2026): the step on the left, its screen on the right. Phones, tablets and reduced
// motion keep the row of cards.
const ROLL_ITEMS: RollItem[] = SCREENS.map((s) => ({
  title: s.title,
  text: s.text,
  card: <Phone src={s.src} alt={s.alt} sizes="300px" className="w-full" />,
}));

function ScreenCards() {
  return (
    <div className={CONTAINER}>
      <div className="rpx-no-scrollbar -mx-5 mt-12 flex snap-x snap-mandatory scroll-px-5 sm:scroll-px-8 lg:scroll-px-0 gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:mt-16 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:px-0">
        {SCREENS.map((s, i) => (
          <article
            key={s.title}
            data-rv
            style={d(i * 90)}
            className="flex w-[76vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_1px_2px_rgba(11,18,32,0.04),0_24px_50px_-34px_rgba(11,18,32,0.35)] lg:w-auto lg:max-w-none"
          >
            <div className="relative h-[290px] overflow-hidden bg-[radial-gradient(90%_70%_at_50%_115%,rgba(141,195,232,0.6),rgba(141,195,232,0)_100%),linear-gradient(180deg,#fff,var(--mist))]">
              <Phone
                src={s.src}
                alt={s.alt}
                sizes="200px"
                className="absolute left-1/2 top-8 w-[200px] -translate-x-1/2 shadow-[0_40px_70px_-40px_rgba(0,70,150,0.7),0_0_0_1px_rgba(11,18,32,0.9)]"
              />
            </div>
            <div className="flex flex-1 flex-col p-6">
              <span className="text-sm font-semibold tabular-nums text-[var(--iris)]">0{i + 1}</span>
              <h3 className="mt-2 text-xl font-semibold tracking-[-0.025em]">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{s.text}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function AppShowcase() {
  return (
    <section
      id="app"
      className="scroll-mt-24 bg-[linear-gradient(180deg,#fff_0%,var(--surface)_14%,var(--surface)_86%,#fff_100%)] py-24 sm:py-36"
    >
      <div className={CONTAINER}>
        <div className="mx-auto max-w-2xl text-center">
          <h2 data-rv className={H2}>
            Todo desde tu teléfono.
          </h2>
          <p data-rv style={d(80)} className="mx-auto mt-5 max-w-md text-pretty text-lg text-[var(--muted)]">
            Del beneficio al ahorro en cuatro toques. Sin cupones de papel ni tarjetas.
          </p>
        </div>
      </div>
      <CircularSplitRoll
        items={ROLL_ITEMS}
        fallback={<ScreenCards />}
        ariaLabel="Los cuatro pasos en la app"
        backdrop={
          // A soft blue light behind the screen in focus, like the one under the phones in the cards.
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(26% 46% at calc(50% + min(17vw, 300px) + 26px) 50%, rgba(141,195,232,0.55), rgba(141,195,232,0) 100%)",
            }}
          />
        }
      />
      <p className="mt-8 text-center text-xs text-[var(--faint)]">
        Pantallas de ejemplo: los comercios y montos son ilustrativos.
      </p>
    </section>
  );
}

/* ---------- Ahorro ---------- */

// Type only, like the steps (the icon tiles read as generic, December 9, 2026).
const SAVINGS = [
  { title: "Un aviso cada vez que ahorras", text: "Sabes al momento cuánto te descontaron y dónde." },
  { title: "Tu ahorro del mes y el total", text: "Y cuántas veces tu membresía ya se pagó sola." },
  { title: "Historial y recibos", text: "Cada uso y cada pago, guardados en tu cuenta." },
];

function Savings() {
  return (
    <section className={SECTION}>
      <div className={cn(CONTAINER, "grid items-center gap-14 lg:grid-cols-12 lg:gap-10")}>
        <div data-rv className="order-2 lg:order-1 lg:col-span-5">
          <div className="rpx-silk-still relative h-[520px] overflow-hidden rounded-[32px] sm:h-[600px]">
            <Phone
              src="/brand/screens/ios-aviso.png"
              alt="Notificación de RidePerks: usaste 10 centavos menos por galón en Estación Vía España y ahorraste $2.00. Tu ahorro del mes va en $34.20."
              sizes="(min-width: 640px) 300px, 250px"
              className="absolute left-1/2 top-16 w-[250px] -translate-x-1/2 sm:top-20 sm:w-[300px]"
            />
          </div>
        </div>
        <div className="order-1 lg:order-2 lg:col-span-6 lg:col-start-7">
          <h2 data-rv className={cn(H2, "max-w-[12ch]")}>
            Ve cuánto ahorras, siempre.
          </h2>
          <ul className="mt-10 flex flex-col gap-3 sm:mt-14">
            {SAVINGS.map(({ title, text }, i) => (
              <li
                key={title}
                data-rv
                style={d(i * 90)}
                className="grid grid-cols-[2.75rem_1fr] items-baseline gap-x-3 rounded-[24px] bg-[var(--surface)] p-6 sm:grid-cols-[3.5rem_1fr] sm:p-7"
              >
                <span className="text-sm font-semibold tabular-nums text-[var(--iris)]">0{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold tracking-[-0.02em] sm:text-xl">{title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--muted)]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ---------- Planes ---------- */

const FREE = [
  "Crear tu cuenta y verificar tu perfil",
  "Ver los beneficios y comercios aliados",
  "Guardar favoritos y recibir avisos",
];
// What a member gets, in the words a driver cares about (the rewards rules
// are lib/platform/rewards.ts: 5 points a use, 500 = 7 free days, a free
// month per invited driver who pays). A receipt for every payment goes
// without saying, so it isn't sold as a feature.
const MEMBER = [
  "Todos los beneficios, con tu código QR",
  "Puntos en cada uso, que cambias por días gratis",
  "Un mes gratis por cada conductor que invites",
  "Sin cargos automáticos: tú decides cuándo renovar",
];

/** $150 a year against 12 × $15: 16.7%, rounded the way people say it. */
const ANNUAL_SAVING = Math.round((1 - 150 / (15 * 12)) * 100);

// The monthly plan sits in the middle, in blue (the user's call, December 9,
// 2026): it is the one most drivers start with; the annual one says what it saves.
const PLANS = [
  {
    name: "Gratis",
    price: "$0",
    unit: "",
    note: "Para conocer el club antes de pagar.",
    features: FREE,
    cta: "Crear cuenta gratis",
  },
  {
    name: "Mensual",
    price: "$15",
    unit: "/mes",
    note: "Pagas mes a mes con Yappy, cuando tú quieras.",
    features: MEMBER,
    cta: "Empezar con el plan mensual",
    featured: true,
  },
  {
    name: "Anual",
    price: "$150",
    unit: "/año",
    badge: `Ahorra ${ANNUAL_SAVING}%`,
    note: "Un solo pago por 12 meses: $12.50 al mes y 300 puntos de regalo.",
    features: MEMBER,
    cta: "Empezar con el plan anual",
  },
];

function Pricing() {
  return (
    <section id="planes" className={SECTION}>
      <div className={CONTAINER}>
        <h2 data-rv className={cn(H2, "text-center")}>
          Planes
        </h2>
        <div className="mx-auto mt-12 grid max-w-[1080px] items-stretch gap-3 sm:mt-20 md:grid-cols-3 md:gap-4">
          {PLANS.map((plan, i) => (
            <div
              key={plan.name}
              data-rv
              style={d(i * 90)}
              className={cn(
                "relative flex flex-col rounded-[30px] p-7 sm:p-8",
                plan.featured ? "rpx-featured md:-my-6 md:py-12" : "bg-[var(--surface)]",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">{plan.name}</h3>
                {plan.badge && (
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-xs font-semibold",
                      plan.featured
                        ? "bg-white/15 ring-1 ring-inset ring-white/25"
                        : "bg-[var(--iris)] text-white",
                    )}
                  >
                    {plan.badge}
                  </span>
                )}
              </div>
              <p className="mt-6 flex items-baseline gap-1">
                <span className="text-5xl font-semibold tracking-[-0.045em] sm:text-[3.5rem]">{plan.price}</span>
                {plan.unit && (
                  <span className={cn("text-base", plan.featured ? "text-white/70" : "text-[var(--muted)]")}>
                    {plan.unit}
                  </span>
                )}
              </p>
              <p
                className={cn(
                  "mt-3 min-h-[3rem] text-[15px] leading-relaxed",
                  plan.featured ? "text-white/80" : "text-[var(--muted)]",
                )}
              >
                {plan.note}
              </p>
              <ul
                className={cn(
                  "mt-7 flex flex-1 flex-col gap-3.5 border-t pt-7 text-[15px]",
                  plan.featured ? "border-white/20" : "border-[var(--line)]",
                )}
              >
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                        plan.featured ? "bg-white text-[var(--iris)]" : "bg-[var(--ink)] text-white",
                      )}
                    >
                      <Check size={12} strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    <span className={plan.featured ? "text-white" : undefined}>{f}</span>
                  </li>
                ))}
              </ul>
              <Cta
                href="/register"
                tone={plan.featured ? "white" : "dark"}
                className="mt-9 w-full gap-3 pl-6 text-[14px]"
              >
                {plan.cta}
              </Cta>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Structured data for search engines and AI answers (who RidePerks is, the
// site's name). Canonical host is www, like /descuentos.
const SITE = "https://www.rideperks.app";
const homeJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": SITE + "/#organization",
      name: "RidePerks",
      legalName: LEGAL_ENTITY,
      url: SITE,
      logo: SITE + "/icon.png",
      email: "soporte@rideperks.app",
      description:
        "Club de beneficios y descuentos para conductores y motorizados de apps de transporte y delivery en Panamá.",
      areaServed: { "@type": "Country", name: "Panamá" },
      sameAs: ["https://www.instagram.com/rideperks/"],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "soporte@rideperks.app",
        telephone: "+" + WHATSAPP_NUMBER,
        areaServed: "PA",
        availableLanguage: "es",
      },
    },
    {
      "@type": "WebSite",
      "@id": SITE + "/#website",
      name: "RidePerks",
      url: SITE,
      inLanguage: "es-PA",
      publisher: { "@id": SITE + "/#organization" },
    },
  ],
};

export default function Home() {
  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <Manifesto />
      <Benefits />
      <HowItWorks />
      <AppShowcase />
      <Savings />
      <Pricing />
      <JoinCta />
    </SiteShell>
  );
}
