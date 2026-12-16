import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Plus, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { publicPage } from "@/lib/share";
import { MERCHANT_WHATSAPP } from "@/lib/contact";
import SilkGradient from "@/components/site/SilkGradient";
import SiteShell from "@/components/site/SiteShell";
import { CONTAINER, Chip, Cta, H2, Phone, SECTION, d } from "@/components/site/ui";

// The public page for businesses (December 16, 2026): what Google shows to a
// merchant who searches, since sign-in and sign-up are noindex. Copy comes
// from the merchant deck the user approved (artifacts/documentos), in the
// landing's design. Nothing here may say the catalog or the apps are live.

const title = "RidePerks para comercios · Más clientes para tu negocio, sin costo";
const description =
  "Afilia tu comercio gratis y recibe a conductores y motorizados de apps de transporte y delivery en Panamá. Sin comisión y sin equipo nuevo.";

export const metadata: Metadata = {
  title,
  description,
  ...publicPage("/comercios", title, description),
};

/* ---------- Hero ---------- */

function Hero() {
  return (
    <section className="relative isolate flex min-h-[100svh] flex-col overflow-hidden sm:min-h-[760px] lg:h-[100svh]">
      <SilkGradient lift={0.08} fade />
      <div className={cn(CONTAINER, "relative flex min-h-0 flex-1 flex-col pt-28 sm:pt-36 lg:pt-40")}>
        <div className="grid gap-7 lg:grid-cols-12 lg:items-end lg:gap-10">
          <h1 className="rpx-in text-[clamp(2.9rem,6.6vw,5.4rem)] font-semibold leading-[1.04] tracking-[-0.05em] lg:col-span-7">
            <span className="block">Más clientes</span>
            <span className="block">para tu negocio.</span>
            <span className="block text-[var(--iris)]">Sin costo.</span>
          </h1>
          <div className="rpx-in lg:col-span-5 lg:pb-3" style={d(120)}>
            <p className="max-w-md text-pretty text-[17px] leading-relaxed text-[var(--muted)] sm:text-lg">
              <span className="block font-medium text-[var(--ink)]">
                RidePerks lleva a conductores y motorizados de apps de transporte y delivery a los comercios aliados en
                Panamá.
              </span>
              <span className="mt-2 block">Tú eliges el descuento. Ellos pagan su membresía.</span>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Cta href={MERCHANT_WHATSAPP}>Escríbenos por WhatsApp</Cta>
              <Cta href="/business/register" tone="light">
                Registra tu comercio
              </Cta>
            </div>
          </div>
        </div>

        <div className="relative mx-auto mt-12 h-[400px] w-[250px] flex-none sm:mt-14 sm:h-[440px] sm:w-[330px] lg:h-auto lg:min-h-[200px] lg:flex-1">
          <Phone
            src="/brand/screens/comercios-escanear.png"
            alt="App RidePerks Comercios: escanear el QR del conductor y ver los usos, el monto descontado y los conductores de los últimos 7 días."
            sizes="(min-width: 640px) 330px, 250px"
            priority
            className="rpx-rise"
          />
          <div className="rpx-in absolute -left-8 top-[290px] z-10 sm:-left-[200px] sm:top-[120px]" style={d(900)}>
            <div className="rpx-float origin-left scale-[0.86] sm:scale-100">
              <Chip
                icon={<BadgeCheck size={18} strokeWidth={1.75} aria-hidden="true" />}
                title="Conductor verificado"
                text="antes de cada descuento"
              />
            </div>
          </div>
          <div className="rpx-in absolute -right-[210px] top-[260px] z-10 hidden sm:block" style={d(1050)}>
            <div className="rpx-float origin-right" style={{ "--f": "-3s" } as CSSProperties}>
              <Chip
                icon={<Users size={18} strokeWidth={1.75} aria-hidden="true" />}
                title="Clientes que vuelven"
                text="lo ves en tus resultados"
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

/* ---------- Sin costo ---------- */

const ZEROS = [
  { value: "$0", label: "para afiliarte" },
  { value: "0%", label: "de comisión por venta" },
  { value: "0", label: "equipos nuevos" },
];

function NoCost() {
  return (
    <section className="pt-24 sm:pt-36">
      <div className={CONTAINER}>
        <div data-rv className="rpx-featured overflow-hidden rounded-[32px] px-7 py-14 sm:px-14 sm:py-20">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <h2 className="text-balance text-[clamp(2.2rem,4.8vw,3.75rem)] font-semibold leading-[1.04] tracking-[-0.04em] lg:col-span-7">
              Unirte no te cuesta nada.
              <span className="block text-white/60">Solo puedes ganar clientes.</span>
            </h2>
            <p className="max-w-sm text-pretty text-[17px] leading-relaxed text-white/80 lg:col-span-5 lg:pb-2">
              Los conductores pagan su membresía. Tú solo eliges el descuento que das y en qué condiciones.
            </p>
          </div>
          <dl className="mt-14 grid gap-px overflow-hidden rounded-[24px] bg-white/15 sm:mt-20 sm:grid-cols-3">
            {ZEROS.map((z) => (
              <div key={z.label} className="flex flex-col gap-2 bg-[#0b4f9e]/35 px-7 py-8 sm:py-10">
                <dt className="order-2 text-[15px] text-white/75">{z.label}</dt>
                <dd className="order-1 text-[clamp(3.5rem,8vw,6rem)] font-semibold leading-none tracking-[-0.05em]">
                  {z.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

/* ---------- Quiénes llegan ---------- */

const CATEGORIES = [
  { title: "Combustible", text: "Cargan todos los días. Que lo hagan contigo." },
  { title: "Comida", text: "Comen entre viaje y viaje, cerca de su ruta." },
  { title: "Taller", text: "Su carro o su moto es su herramienta." },
  { title: "Salud", text: "Farmacias y clínicas para quien vive al volante." },
];

function Drivers() {
  return (
    <section className={SECTION}>
      <div className={CONTAINER}>
        <div data-rv className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <h2 className={cn(H2, "max-w-[14ch]")}>Los conductores ahorran donde ya gastan.</h2>
          <p className="max-w-sm text-pretty text-[17px] leading-relaxed text-[var(--muted)] lg:pb-2">
            Pagan $15 al mes por su membresía, y cada descuento que usan en tu comercio hace que se pague sola. Por eso
            vuelven.
          </p>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-3 sm:mt-16 lg:grid-cols-4 lg:gap-4">
          {CATEGORIES.map((c, i) => (
            <article
              key={c.title}
              data-rv
              style={d(i * 90)}
              className="flex min-h-[200px] flex-col justify-between rounded-[24px] bg-[var(--surface)] p-5 sm:min-h-[220px] sm:rounded-[28px] sm:p-7"
            >
              <span className="text-sm font-semibold tabular-nums text-[var(--iris)]">0{i + 1}</span>
              <div>
                <h3 className="text-xl font-semibold tracking-[-0.03em] sm:text-2xl">{c.title}</h3>
                <p className="mt-2 text-pretty text-[15px] leading-relaxed text-[var(--muted)]">{c.text}</p>
              </div>
            </article>
          ))}
        </div>
        <p data-rv className="mt-8 max-w-2xl text-pretty text-[15px] leading-relaxed text-[var(--muted)]">
          Son conductores y motorizados que trabajan con Uber, InDrive, PedidosYa, Uber Eats y otras apps. RidePerks
          revisa que cada miembro trabaje activamente antes de darle acceso.
        </p>
      </div>
    </section>
  );
}

/* ---------- En tu caja ---------- */

const STEPS = [
  {
    title: "Escaneas el QR",
    text: "Con el celular que ya tienes. Si la cámara falla, escribes el código de 6 caracteres.",
    src: "/brand/screens/comercios-escanear.png",
    alt: "Pantalla Escanear de RidePerks Comercios, con el botón Escanear QR.",
  },
  {
    title: "Confirmas el beneficio",
    text: "Ves al conductor verificado, su descuento y las condiciones antes de aplicarlo.",
    src: "/brand/screens/comercios-confirmar.png",
    alt: "Pantalla para confirmar un beneficio: conductor verificado y descuento por galón.",
  },
  {
    title: "Queda registrado",
    text: "El código no se puede volver a usar, y el uso aparece en tus resultados.",
    src: "/brand/screens/comercios-confirmado.png",
    alt: "Pantalla de beneficio confirmado en RidePerks Comercios.",
  },
];

function AtTheCounter() {
  return (
    <section className="scroll-mt-24 bg-[linear-gradient(180deg,#fff_0%,var(--surface)_14%,var(--surface)_86%,#fff_100%)] py-24 sm:py-36">
      <div className={CONTAINER}>
        <div className="mx-auto max-w-2xl text-center">
          <h2 data-rv className={H2}>
            En tu caja, un escaneo y listo.
          </h2>
          <p data-rv style={d(80)} className="mx-auto mt-5 max-w-md text-pretty text-lg text-[var(--muted)]">
            No cambias cómo cobras. Sin cupones de papel y sin máquinas nuevas.
          </p>
        </div>
        <div className="rpx-no-scrollbar -mx-5 mt-12 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:mt-16 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0">
          {STEPS.map((s, i) => (
            <article
              key={s.title}
              data-rv
              style={d(i * 90)}
              className="flex w-[76vw] max-w-[320px] shrink-0 snap-start flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_1px_2px_rgba(11,18,32,0.04),0_24px_50px_-34px_rgba(11,18,32,0.35)] lg:w-auto lg:max-w-none"
            >
              <div className="relative h-[310px] overflow-hidden bg-[radial-gradient(90%_70%_at_50%_115%,rgba(141,195,232,0.6),rgba(141,195,232,0)_100%),linear-gradient(180deg,#fff,var(--mist))] lg:h-[360px]">
                <Phone
                  src={s.src}
                  alt={s.alt}
                  sizes="(min-width: 1024px) 230px, 210px"
                  className="absolute left-1/2 top-8 w-[210px] -translate-x-1/2 shadow-[0_40px_70px_-40px_rgba(0,70,150,0.7),0_0_0_1px_rgba(11,18,32,0.9)] lg:w-[230px]"
                />
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                <span className="text-sm font-semibold tabular-nums text-[var(--iris)]">0{i + 1}</span>
                <h3 className="mt-2 text-xl font-semibold tracking-[-0.025em] sm:text-2xl">{s.title}</h3>
                <p className="mt-2 text-pretty text-[15px] leading-relaxed text-[var(--muted)]">{s.text}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-8 text-center text-xs text-[var(--faint)]">
          Pantallas de ejemplo: el comercio, el conductor y los montos son ilustrativos.
        </p>
      </div>
    </section>
  );
}

/* ---------- Tu comercio, en una app ---------- */

const MANAGE = [
  {
    title: "Tú defines el beneficio",
    text: "Propones el descuento, las condiciones y el límite de uso. RidePerks lo revisa antes de publicarlo.",
  },
  {
    title: "Resultados a la vista",
    text: "Cuántos conductores te trajo RidePerks, cuántos volvieron y lo que vendiste con ellos.",
  },
  {
    title: "Tu equipo, con acceso propio",
    text: "Invitas a tus empleados para que escaneen con su cuenta. ¿Cambias mucho de personal? Pide un PIN y escanean sin cuenta.",
  },
  {
    title: "Tu perfil, como tú lo quieres",
    text: "Horario, logo y fotos, para que el conductor te reconozca antes de llegar.",
  },
];

function Manage() {
  return (
    <section className={SECTION}>
      <div className={cn(CONTAINER, "grid items-center gap-14 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1">
          <h2 data-rv className={cn(H2, "max-w-[13ch]")}>
            Todo tu comercio, en una app.
          </h2>
          <p data-rv style={d(80)} className="mt-5 max-w-md text-pretty text-lg text-[var(--muted)]">
            RidePerks Comercios llega muy pronto a App Store y Google Play. Mientras tanto, todo funciona en
            rideperks.app desde tu celular.
          </p>
          <ul data-rv style={d(140)} className="mt-10 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {MANAGE.map((m) => (
              <li key={m.title} className="py-5">
                <p className="font-semibold tracking-[-0.01em]">{m.title}</p>
                <p className="mt-1 text-pretty text-[15px] leading-relaxed text-[var(--muted)]">{m.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <div
          data-rv
          className="relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[32px] bg-[radial-gradient(90%_70%_at_50%_110%,rgba(61,143,224,0.55),rgba(141,195,232,0)_100%),linear-gradient(180deg,var(--mist),#fff)] px-10 pt-12 lg:col-span-5 lg:row-start-1"
        >
          <Phone
            src="/brand/screens/comercios-actividad.png"
            alt="Pantalla Actividad de RidePerks Comercios: conductores que trajo RidePerks, usos, nuevos, los que volvieron y ventas anotadas."
            sizes="(min-width: 1024px) 320px, 300px"
            className="mx-auto -mb-[18%] w-full max-w-[320px]"
          />
        </div>
      </div>
    </section>
  );
}

/* ---------- Preguntas ---------- */

const QUESTIONS = [
  {
    q: "¿Cuánto me cuesta?",
    a: "Nada. Afiliarte es gratis y RidePerks no cobra comisión por tus ventas. Los conductores pagan su membresía; tú solo das el descuento que elijas.",
  },
  {
    q: "¿Qué descuento tengo que dar?",
    a: "El que tú decidas: un porcentaje, un monto por galón, un producto gratis. También pones las condiciones y cuántas veces al mes se puede usar. RidePerks lo revisa antes de publicarlo.",
  },
  {
    q: "¿Necesito comprar algo?",
    a: "No. Escaneas el código del conductor con el celular que ya tienes, desde rideperks.app o desde la app RidePerks Comercios cuando esté en las tiendas.",
  },
  {
    q: "¿Quiénes son los clientes?",
    a: "Conductores y motorizados de Uber, InDrive, PedidosYa, Uber Eats y otras apps de transporte y delivery en Panamá. Antes de cada descuento ves su nombre y que está verificado.",
  },
  {
    q: "¿Hay permanencia mínima?",
    a: "No. Firmas un contrato de afiliación corto, por tiempo indefinido, y puedes terminarlo avisando con 30 días.",
  },
  {
    q: "¿Cómo empiezo?",
    a: "Escríbenos por WhatsApp y te explicamos todo, o registra tu comercio aquí mismo. Te ayudamos a armar tu primer beneficio.",
  },
];

function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: QUESTIONS.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

function FAQ() {
  return (
    <section className="pb-24 sm:pb-36">
      <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-12")}>
        <div data-rv className="lg:col-span-5">
          <h2 className={H2}>Preguntas frecuentes.</h2>
          <p className="mt-5 max-w-xs text-pretty text-[15px] leading-relaxed text-[var(--muted)]">
            Las reglas que acepta cada comercio están en las{" "}
            <Link href="/normas-comercios" className="font-medium text-[var(--ink)] underline underline-offset-4">
              normas para comercios
            </Link>
            .
          </p>
        </div>
        <div data-rv className="divide-y divide-[var(--line)] border-y border-[var(--line)] lg:col-span-7">
          {QUESTIONS.map(({ q, a }) => (
            <details key={q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-semibold tracking-[-0.015em] transition-opacity duration-150 hover:opacity-75 [&::-webkit-details-marker]:hidden">
                {q}
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--iris)] transition-transform duration-200 ease-snappy group-open:rotate-45">
                  <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
              </summary>
              <p className="max-w-xl pb-6 text-pretty text-[15px] leading-relaxed text-[var(--muted)]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Cierre ---------- */

function Join() {
  return (
    <section className="px-2 sm:px-3">
      <div className="relative isolate overflow-hidden rounded-[28px] sm:rounded-[40px]">
        <SilkGradient lift={0.02} />
        <div className={cn(CONTAINER, "relative py-24 text-center sm:py-32")}>
          <h2
            data-rv
            className="text-balance text-[clamp(2.9rem,8vw,6.25rem)] font-semibold leading-[0.96] tracking-[-0.05em]"
          >
            Súmate a RidePerks.
          </h2>
          <p data-rv style={d(80)} className="mx-auto mt-6 max-w-md text-pretty text-lg text-[var(--ink)]/70">
            Afiliarte es gratis. Escríbenos y empezamos.
          </p>
          <div data-rv style={d(140)} className="mt-9 flex flex-wrap justify-center gap-3">
            <Cta href={MERCHANT_WHATSAPP}>Escríbenos por WhatsApp</Cta>
            <Cta href="/business/register" tone="white">
              Registra tu comercio
            </Cta>
          </div>
          <p data-rv style={d(200)} className="mt-8 text-[15px] text-[var(--ink)]/70">
            ¿Ya tienes cuenta?{" "}
            <Link href="/business/login" className="font-semibold text-[var(--ink)] underline underline-offset-4">
              Entra a tu comercio
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export default function ComerciosPage() {
  return (
    <SiteShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c") }}
      />
      <Hero />
      <NoCost />
      <Drivers />
      <AtTheCounter />
      <Manage />
      <FAQ />
      <Join />
    </SiteShell>
  );
}
