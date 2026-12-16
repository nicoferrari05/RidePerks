import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { SHARE_IMAGE_COMERCIOS, publicPage } from "@/lib/share";
import { MERCHANT_WHATSAPP, WHATSAPP_DISPLAY } from "@/lib/contact";
import SiteShell from "@/components/site/SiteShell";
import { CONTAINER, Cta, H2, Phone, SECTION, d } from "@/components/site/ui";

// The public page for businesses (December 16, 2026): what Google shows to a
// merchant who searches, since sign-in and sign-up are noindex. It follows the
// merchant deck slide by slide (artifacts/documentos/fuente/presentacion.html):
// the same copy, backgrounds, hand mockups and full phones, with as little
// text as the deck. Nothing here may say the catalog or the apps are live.

const title =
  "RidePerks para comercios · Más clientes para tu negocio, sin costo";
const description =
  "Afilia tu comercio gratis y recibe a conductores y motorizados de apps de transporte y delivery en Panamá. Sin comisión y sin equipo nuevo.";

export const metadata: Metadata = {
  title,
  description,
  ...publicPage("/comercios", title, description, SHARE_IMAGE_COMERCIOS),
};

const PANEL =
  "relative isolate overflow-hidden rounded-[28px] sm:rounded-[40px]";
const NOTE = "text-xs text-white/60";

/** The deck's hand holding a phone. The phone fills 24–78% of the width and
 *  5–87% of the height of the image; the wrist below it is cut by the panel. */
function Hand({
  src,
  alt,
  priority = false,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={1400}
      height={1820}
      priority={priority}
      sizes="(min-width: 1024px) 560px, (min-width: 640px) 460px, 360px"
      className="h-auto w-full drop-shadow-[0_40px_50px_rgba(5,40,100,0.3)]"
    />
  );
}

/** Numbered steps with hairlines, as on the deck's app slides. */
function Steps({
  items,
  tone,
}: {
  items: { title: string; text: string }[];
  tone: "night" | "sky";
}) {
  return (
    <ol className="mt-9">
      {items.map((s, i) => (
        <li
          key={s.title}
          className={cn(
            "grid grid-cols-[44px_1fr] border-t py-4",
            tone === "night" ? "border-white/15" : "border-white/30",
          )}
        >
          <span
            className={cn(
              "pt-[3px] text-[15px] tabular-nums",
              tone === "night" ? "text-[#8dc3e8]" : "text-[#d4e8fb]",
            )}
          >
            0{i + 1}
          </span>
          <div>
            <h3 className="text-[19px] font-semibold tracking-[-0.015em]">
              {s.title}
            </h3>
            <p
              className={cn(
                "mt-1 text-[15px]",
                tone === "night" ? "text-white/70" : "text-white/85",
              )}
            >
              {s.text}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Three phones side by side, the middle one higher (deck slides 4 and 5). */
function ThreePhones({ phones }: { phones: { src: string; alt: string }[] }) {
  return (
    <div className="grid grid-cols-3 items-start gap-3 sm:gap-5">
      {phones.map((p, i) => (
        <div
          key={p.src}
          data-rv
          style={d(i * 90)}
          className={i === 1 ? "" : "mt-[18%]"}
        >
          <Phone
            src={p.src}
            alt={p.alt}
            sizes="(min-width: 1024px) 232px, 30vw"
            className="shadow-[0_40px_70px_-30px_rgba(3,20,60,0.75),0_0_0_1px_rgba(11,18,32,0.9)]"
          />
        </div>
      ))}
    </div>
  );
}

/** The deck's "Pantalla con datos de ejemplo." note, cut short on phones,
 *  where the long one would run over the hand. */
function Example({ text }: { text: string }) {
  return (
    <>
      <span className="sm:hidden">Datos de ejemplo.</span>
      <span className="hidden sm:inline">{text}</span>
    </>
  );
}

/* ---------- 1. Portada ---------- */

function Hero() {
  return (
    <section className="px-2 pt-[76px] sm:px-3 sm:pt-[88px]">
      <div className={cn(PANEL, "rpx-deck-sky")}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-[0.05em] top-[0.12em] select-none whitespace-nowrap text-[clamp(6.5rem,25vw,21rem)] font-semibold leading-[0.8] tracking-[-0.065em] text-white/[0.14]"
        >
          RidePerks
        </div>
        <div
          className={cn(
            CONTAINER,
            "relative grid lg:min-h-[760px] lg:grid-cols-12 lg:gap-8",
          )}
        >
          <div className="pt-20 sm:pt-28 lg:col-span-7 lg:self-end lg:pb-24">
            <h1 className="rpx-in text-[clamp(2.75rem,5.6vw,4.75rem)] font-semibold leading-[1.02] tracking-[-0.05em]">
              <span className="block">Más clientes</span>
              <span className="block">para tu negocio.</span>
              <span className="block text-white/60">Sin costo.</span>
            </h1>
            <p
              className="rpx-in mt-6 max-w-md text-pretty text-lg text-white/85"
              style={d(120)}
            >
              Tú eliges el descuento. Ellos pagan su membresía.
            </p>
            <div className="rpx-in mt-9 flex flex-wrap gap-3" style={d(180)}>
              <Cta href={MERCHANT_WHATSAPP}>Escríbenos por WhatsApp</Cta>
              <Cta href="/business/register" tone="white">
                Registra tu comercio
              </Cta>
            </div>
          </div>
          <div className="relative mt-10 h-[450px] sm:h-[560px] lg:col-span-5 lg:mt-0 lg:h-auto">
            <div className="absolute left-1/2 top-0 w-[360px] -translate-x-1/2 sm:w-[460px] lg:top-[72px] lg:w-[560px]">
              <div className="rpx-rise">
                <Hand
                  src="/brand/mano-comercios-actividad.png"
                  alt="Una mano sostiene la app RidePerks Comercios en la pantalla Actividad: 57 conductores que trajo RidePerks este mes."
                  priority
                />
              </div>
            </div>
          </div>
        </div>
        <p className={cn(NOTE, "absolute bottom-5 right-6 sm:right-8")}>
          <Example text="Pantalla con datos de ejemplo." />
        </p>
      </div>
    </section>
  );
}

/* ---------- 2. Sin costo ---------- */

const ZEROS = [
  { value: "$0", label: "para afiliarte" },
  { value: "0%", label: "de comisión por venta" },
  { value: "0", label: "equipos nuevos" },
];

function NoCost() {
  return (
    <section className={SECTION}>
      <div className={CONTAINER}>
        <h2 data-rv className={H2}>
          Unirte no te cuesta nada.
          <span className="block text-[var(--iris)]">
            Solo puedes ganar clientes.
          </span>
        </h2>
        <p
          data-rv
          style={d(80)}
          className="mt-6 max-w-md text-pretty text-lg text-[var(--muted)]"
        >
          Los conductores pagan su membresía. Tú solo eliges el descuento que
          das.
        </p>
        <dl className="mt-14 grid gap-10 sm:mt-24 sm:grid-cols-3 sm:gap-8">
          {ZEROS.map((z, i) => (
            <div
              key={z.label}
              data-rv
              style={d(i * 90)}
              className="flex flex-col border-t border-[var(--line)] pt-6"
            >
              <dt className="order-2 mt-3 text-lg text-[var(--muted)]">
                {z.label}
              </dt>
              <dd className="order-1 text-[clamp(4.5rem,9vw,7rem)] font-medium leading-[0.9] tracking-[-0.05em] text-[var(--iris)]">
                {z.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ---------- 3. Los conductores ---------- */

const CATEGORIES = ["Combustible", "Comida", "Taller", "Salud"];

function Drivers() {
  return (
    <section className="px-2 sm:px-3">
      <div className={cn(PANEL, "rpx-deck-mist")}>
        <div
          className={cn(
            CONTAINER,
            "relative grid lg:min-h-[720px] lg:grid-cols-12 lg:gap-8",
          )}
        >
          <div className="pt-20 sm:pt-28 lg:col-span-5 lg:pt-32">
            <h2
              data-rv
              className={cn(
                H2,
                "max-w-[12ch] lg:max-w-[15ch] lg:text-[clamp(2.4rem,3.6vw,3.4rem)] lg:tracking-[-0.045em]",
              )}
            >
              Los conductores ahorran donde ya gastan.
            </h2>
            <p
              data-rv
              style={d(80)}
              className="mt-6 text-pretty text-lg text-[var(--muted)]"
            >
              Pagan $15 al mes.
              <span className="block">La membresía se paga sola.</span>
            </p>
          </div>
          <ul className="mt-12 grid gap-y-5 pl-1 sm:grid-cols-2 sm:gap-y-6 lg:order-3 lg:col-span-3 lg:mt-0 lg:grid-cols-1 lg:content-center lg:gap-y-10 lg:pb-10">
            {CATEGORIES.map((c, i) => (
              <li
                key={c}
                data-rv
                style={d(i * 90)}
                className="rpx-leader text-xl tracking-[-0.03em] sm:text-2xl"
              >
                {c}
              </li>
            ))}
          </ul>
          <div className="relative mt-12 h-[450px] sm:h-[560px] lg:order-2 lg:col-span-4 lg:mt-0 lg:h-auto">
            <div className="absolute left-1/2 top-0 w-[360px] -translate-x-1/2 sm:w-[460px] lg:top-[64px] lg:w-[520px]">
              <div data-rv>
                <Hand
                  src="/brand/mano-conductor-inicio.png"
                  alt="Una mano sostiene la app RidePerks del conductor: ahorró $26.35 este mes."
                />
              </div>
            </div>
          </div>
        </div>
        <p className="absolute bottom-5 right-6 text-xs text-[var(--faint)] sm:right-8">
          <Example text="Pantalla con datos de ejemplo." />
        </p>
      </div>
      <p className="mx-auto mt-8 max-w-[1200px] px-5 text-pretty text-[15px] leading-relaxed text-[var(--muted)] sm:px-8">
        Conductores y motorizados de Uber, InDrive, PedidosYa, Uber Eats y otras
        apps, verificados por RidePerks.
      </p>
    </section>
  );
}

/* ---------- 4. Así te encuentra el conductor ---------- */

const FIND = [
  { title: "Ve tu beneficio", text: "Con tu logo, tus fotos y tu descuento." },
  { title: "Muestra su código", text: "Un QR de un solo uso." },
  { title: "Ve cuánto ahorra", text: "Y por eso vuelve." },
];

function Found() {
  return (
    <section className="px-2 pt-24 sm:px-3 sm:pt-36">
      <div className={cn(PANEL, "rpx-deck-night")}>
        <div
          className={cn(
            CONTAINER,
            "grid gap-14 py-20 sm:py-28 lg:grid-cols-12 lg:items-center lg:gap-10",
          )}
        >
          <div className="lg:col-span-4">
            <h2 data-rv className={cn(H2, "max-w-[12ch]")}>
              Así te encuentra el conductor.
            </h2>
            <div data-rv style={d(80)}>
              <Steps items={FIND} tone="night" />
            </div>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <ThreePhones
              phones={[
                {
                  src: "/brand/screens/conductor-beneficios.png",
                  alt: "App del conductor: lista de beneficios con los destacados.",
                },
                {
                  src: "/brand/screens/conductor-codigo.png",
                  alt: "App del conductor: el QR de un solo uso para mostrar en el comercio.",
                },
                {
                  src: "/brand/screens/conductor-actividad.png",
                  alt: "App del conductor: su actividad y cuánto lleva ahorrado.",
                },
              ]}
            />
          </div>
        </div>
        <p className={cn(NOTE, "absolute bottom-5 right-6 sm:right-8")}>
          <Example text="Pantallas con datos de ejemplo." />
        </p>
      </div>
    </section>
  );
}

/* ---------- 5. En tu caja ---------- */

const COUNTER = [
  { title: "Escaneas el QR", text: "Con el celular que ya tienes." },
  {
    title: "Confirmas el beneficio",
    text: "Ves al conductor verificado y su descuento.",
  },
  { title: "Queda registrado", text: "Y lo ves en tus resultados." },
];

function AtTheCounter() {
  return (
    <section className="px-2 pt-3 sm:px-3">
      <div className={cn(PANEL, "rpx-deck-sky-2")}>
        <div
          className={cn(
            CONTAINER,
            "grid gap-14 py-20 sm:py-28 lg:grid-cols-12 lg:items-center lg:gap-10",
          )}
        >
          <div className="lg:order-2 lg:col-span-4 lg:col-start-9">
            <h2 data-rv className={cn(H2, "max-w-[12ch]")}>
              En tu caja, un escaneo y listo.
            </h2>
            <div data-rv style={d(80)}>
              <Steps items={COUNTER} tone="sky" />
            </div>
          </div>
          <div className="lg:order-1 lg:col-span-7">
            <ThreePhones
              phones={[
                {
                  src: "/brand/screens/comercios-escanear.png",
                  alt: "App RidePerks Comercios: pantalla Escanear, con el botón Escanear QR.",
                },
                {
                  src: "/brand/screens/comercios-confirmar.png",
                  alt: "App RidePerks Comercios: confirmar el beneficio de un conductor verificado.",
                },
                {
                  src: "/brand/screens/comercios-confirmado.png",
                  alt: "App RidePerks Comercios: beneficio confirmado.",
                },
              ]}
            />
          </div>
        </div>
        <p className={cn(NOTE, "absolute bottom-5 right-6 sm:right-8")}>
          <Example text="Pantallas con datos de ejemplo." />
        </p>
      </div>
    </section>
  );
}

/* ---------- Preguntas ---------- */

const QUESTIONS = [
  {
    q: "¿Cuánto me cuesta?",
    a: "Nada. Afiliarte es gratis y no cobramos comisión por tus ventas.",
  },
  {
    q: "¿Qué descuento tengo que dar?",
    a: "El que tú decidas, con tus condiciones y tu límite de uso. Lo revisamos antes de publicarlo.",
  },
  {
    q: "¿Necesito comprar algo?",
    a: "No. Escaneas con el celular que ya tienes.",
  },
  {
    q: "¿Pueden escanear mis empleados?",
    a: "Sí. Los invitas con su propia cuenta, o pides un PIN si cambias mucho de personal.",
  },
  {
    q: "¿Hay una app para comercios?",
    a: "RidePerks Comercios llega muy pronto a App Store y Google Play. Mientras tanto, todo funciona en rideperks.app desde tu celular.",
  },
  {
    q: "¿Hay permanencia mínima?",
    a: "No. El contrato es por tiempo indefinido y lo terminas avisando con 30 días.",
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
    <section className={SECTION}>
      <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-12")}>
        <div data-rv className="lg:col-span-5">
          <h2 className={H2}>Preguntas frecuentes.</h2>
          <p className="mt-5 max-w-xs text-pretty text-[15px] leading-relaxed text-[var(--muted)]">
            Las reglas para comercios están en las{" "}
            <Link
              href="/normas-comercios"
              className="font-medium text-[var(--ink)] underline underline-offset-4"
            >
              normas para comercios
            </Link>
            .
          </p>
        </div>
        <div
          data-rv
          className="divide-y divide-[var(--line)] border-y border-[var(--line)] lg:col-span-7"
        >
          {QUESTIONS.map(({ q, a }) => (
            <details key={q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-semibold tracking-[-0.015em] transition-opacity duration-150 hover:opacity-75 [&::-webkit-details-marker]:hidden">
                {q}
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--iris)] transition-transform duration-200 ease-snappy group-open:rotate-45">
                  <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                </span>
              </summary>
              <p className="max-w-xl pb-6 text-pretty text-[15px] leading-relaxed text-[var(--muted)]">
                {a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- 6. Súmate ---------- */

function Join() {
  return (
    <section className="px-2 sm:px-3">
      <div className={cn(PANEL, "rpx-deck-close")}>
        <div
          className={cn(CONTAINER, "relative pb-14 pt-24 sm:pb-16 sm:pt-32")}
        >
          <div className="text-center">
            <h2
              data-rv
              className="rpx-deck-title mx-auto px-[0.08em] text-balance text-[clamp(2.9rem,8vw,6.25rem)] font-semibold leading-[1] tracking-[-0.055em]"
            >
              Súmate a RidePerks.
            </h2>
            <p
              data-rv
              style={d(80)}
              className="mx-auto mt-6 max-w-md text-pretty text-lg text-white/70"
            >
              Afiliarte es gratis. Escríbenos y empezamos.
            </p>
            <div
              data-rv
              style={d(140)}
              className="mt-9 flex flex-wrap justify-center gap-3"
            >
              <Cta href={MERCHANT_WHATSAPP} tone="white">
                Escríbenos por WhatsApp
              </Cta>
              <Link
                href="/business/register"
                className="inline-flex h-[52px] items-center rounded-full px-6 text-[15px] font-semibold text-white ring-1 ring-inset ring-white/30 transition-colors duration-150 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Registra tu comercio
              </Link>
            </div>
          </div>
          <dl
            data-rv
            style={d(200)}
            className="mt-20 grid gap-6 sm:mt-28 sm:grid-cols-3 sm:gap-8"
          >
            <div className="border-t border-white/20 pt-4">
              <dt className="text-[15px] text-white/60">WhatsApp</dt>
              <dd className="mt-1.5 text-xl tracking-[-0.03em] sm:text-2xl">
                <a
                  href={MERCHANT_WHATSAPP}
                  className="hover:underline hover:underline-offset-4"
                >
                  {WHATSAPP_DISPLAY}
                </a>
              </dd>
            </div>
            <div className="border-t border-white/20 pt-4">
              <dt className="text-[15px] text-white/60">Correo</dt>
              <dd className="mt-1.5 text-xl tracking-[-0.03em] sm:text-2xl">
                <a
                  href="mailto:soporte@rideperks.app"
                  className="hover:underline hover:underline-offset-4"
                >
                  soporte@rideperks.app
                </a>
              </dd>
            </div>
            <div className="border-t border-white/20 pt-4">
              <dt className="text-[15px] text-white/60">¿Ya tienes cuenta?</dt>
              <dd className="mt-1.5 text-xl tracking-[-0.03em] sm:text-2xl">
                <Link
                  href="/business/login"
                  className="hover:underline hover:underline-offset-4"
                >
                  Entra a tu comercio
                </Link>
              </dd>
            </div>
          </dl>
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
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd()).replace(/</g, "\\u003c"),
        }}
      />
      <Hero />
      <NoCost />
      <Drivers />
      <Found />
      <AtTheCounter />
      <FAQ />
      <Join />
    </SiteShell>
  );
}
