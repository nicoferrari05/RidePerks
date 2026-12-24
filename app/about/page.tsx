import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { publicPage } from "@/lib/share";
import SilkGradient from "@/components/site/SilkGradient";
import SiteShell from "@/components/site/SiteShell";
import { CONTAINER, H2, JoinCta, SECTION, d } from "@/components/site/ui";

// Nosotros (redone December 16, 2026, at the user's request): who we are and
// what we do in a few lines, between the landing (silk hero, white sections)
// and /comercios (the deck's panels and hand mockups). No decorative icons.

const title = "Sobre RidePerks · El club de beneficios para conductores";
const description =
  "RidePerks es el club de beneficios para conductores y motorizados de Uber, inDrive, PedidosYa y Uber Eats en Panamá. Descubre por qué existimos y en qué te ayudamos a gastar menos.";

export const metadata: Metadata = {
  title,
  description,
  ...publicPage("/about", title, description),
};

/* ---------- Portada ---------- */

function AboutHero() {
  return (
    <section className="relative isolate flex min-h-[86svh] flex-col overflow-hidden">
      <SilkGradient lift={0.12} fade />
      <div className={cn(CONTAINER, "relative pt-36 text-center sm:pt-44")}>
        <h1 className="rpx-in mx-auto max-w-5xl text-balance text-[clamp(3rem,8vw,6.75rem)] font-semibold leading-[0.98] tracking-[-0.055em]">
          Hecho para quienes{" "}
          <span className="text-[var(--iris)]">manejan.</span>
        </h1>
        <p
          className="rpx-in mx-auto mt-7 max-w-xl text-pretty text-lg leading-relaxed text-[var(--muted)] sm:text-xl"
          style={d(120)}
        >
          El club de beneficios para conductores y motorizados de Uber, inDrive,
          PedidosYa y Uber Eats en Panamá.
        </p>
      </div>
    </section>
  );
}

/* ---------- Quiénes somos ---------- */

function AboutStatement() {
  return (
    <section className="pb-24 pt-8 sm:pb-36 sm:pt-12">
      <div className={CONTAINER}>
        <p
          data-rv
          className="max-w-5xl text-pretty text-[clamp(1.9rem,4vw,3.4rem)] font-semibold leading-[1.1] tracking-[-0.04em]"
        >
          Manejar ya tiene suficientes gastos.{" "}
          <span className="text-[var(--faint)]">
            Por eso nos aliamos con comercios de Panamá para que pagues menos en
            lo que ya ibas a comprar.
          </span>
        </p>
      </div>
    </section>
  );
}

/* ---------- Qué hacemos ---------- */

const SIDES = [
  {
    title: "Para conductores",
    text: "Descuentos en gasolina, comida, taller y salud, con un código desde tu teléfono.",
    link: { href: "/register", label: "Crear mi cuenta" },
    hand: "/brand/mano-conductor-inicio.png",
    alt: "Una mano sostiene la app RidePerks: ahorró $26.35 este mes.",
    surface: "rpx-deck-sky-2",
    tone: "light" as const,
  },
  {
    title: "Para comercios",
    text: "Clientes que vuelven, sin costo y con el celular que ya tienes.",
    link: { href: "/comercios", label: "Cómo funciona" },
    hand: "/brand/mano-comercios-actividad.png",
    alt: "Una mano sostiene la app RidePerks Comercios: 57 conductores que trajo RidePerks este mes.",
    surface: "rpx-deck-mist",
    tone: "dark" as const,
  },
];

function AboutSides() {
  return (
    <section className="px-2 sm:px-3">
      <div className="mx-auto grid max-w-[1400px] gap-2 sm:gap-3 lg:grid-cols-2">
        {SIDES.map((s, i) => (
          <article
            key={s.title}
            data-rv
            style={d(i * 90)}
            className={cn(
              "relative isolate flex flex-col overflow-hidden rounded-[28px] sm:rounded-[40px]",
              s.surface,
              s.tone === "dark" && "ring-1 ring-inset ring-[var(--line)]",
            )}
          >
            <div className="px-7 pt-12 sm:px-12 sm:pt-16">
              <h2 className="text-[clamp(2.1rem,4vw,3.25rem)] font-semibold leading-[1.02] tracking-[-0.045em]">
                {s.title}
              </h2>
              <p
                className={cn(
                  "mt-4 max-w-sm text-pretty text-lg",
                  s.tone === "light" ? "text-white/95" : "text-[var(--muted)]",
                )}
              >
                {s.text}
              </p>
              <Link
                href={s.link.href}
                className={cn(
                  "group mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold underline-offset-4 hover:underline",
                  s.tone === "light" ? "text-white" : "text-[var(--iris)]",
                )}
              >
                {s.link.label}
                <ArrowUpRight
                  size={17}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="transition-transform duration-200 ease-snappy group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
            {/* The phone fills 5–87% of the image's height: only the wrist is cut. */}
            <div className="relative mt-8 h-[420px] sm:h-[500px]">
              <div className="absolute left-1/2 top-0 w-[340px] -translate-x-1/2 sm:w-[420px]">
                <Image
                  src={s.hand}
                  alt={s.alt}
                  width={1400}
                  height={1820}
                  sizes="(min-width: 640px) 420px, 340px"
                  className="h-auto w-full drop-shadow-[0_40px_50px_rgba(5,40,100,0.3)]"
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------- En cifras ---------- */

const FIGURES = [
  { value: "$15", label: "al mes para los conductores" },
  { value: "4", label: "áreas: gasolina, comida, taller y salud" },
  { value: "$0", label: "le cuesta a un comercio unirse" },
];

function AboutFigures() {
  return (
    <section className={SECTION}>
      <dl className={cn(CONTAINER, "grid gap-10 sm:grid-cols-3 sm:gap-8")}>
        {FIGURES.map((f, i) => (
          <div
            key={f.label}
            data-rv
            style={d(i * 90)}
            className="flex flex-col border-t border-[var(--line)] pt-6"
          >
            <dt className="order-2 mt-3 max-w-[16rem] text-pretty text-lg text-[var(--muted)]">
              {f.label}
            </dt>
            <dd className="order-1 text-[clamp(4.5rem,9vw,7rem)] font-medium leading-[0.9] tracking-[-0.05em] text-[var(--iris)]">
              {f.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------- Preguntas ---------- */

const QUESTIONS = [
  {
    q: "¿Cuánto cuesta?",
    a: "La cuenta es gratis. La membresía cuesta $15 al mes o $150 al año, con Yappy, y sin cargos automáticos.",
  },
  {
    q: "¿Quién puede unirse?",
    a: "Cualquier conductor o motorizado de apps en Panamá, aunque trabajes en varias.",
  },
  {
    q: "¿Cómo me verifican?",
    a: "Subes una captura de tu perfil de conductor. El equipo la revisa y la borra después.",
  },
  {
    q: "¿Qué ve el comercio de mí?",
    a: "Solo tu nombre y el beneficio que usas.",
  },
];

function AboutFAQ() {
  return (
    <section className="pb-24 sm:pb-36">
      <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-12")}>
        <h2 data-rv className={cn(H2, "lg:col-span-5")}>
          Preguntas frecuentes.
        </h2>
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
          <p className="py-6 text-[15px] text-[var(--muted)]">
            ¿Tienes un comercio?{" "}
            <Link
              href="/comercios"
              className="font-semibold text-[var(--ink)] underline underline-offset-4"
            >
              Mira cómo funciona
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <SiteShell>
      <AboutHero />
      <AboutStatement />
      <AboutSides />
      <AboutFigures />
      <AboutFAQ />
      <JoinCta />
    </SiteShell>
  );
}
