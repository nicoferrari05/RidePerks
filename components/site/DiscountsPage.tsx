import Link from "next/link";
import { Fuel, HeartPulse, Plus, Store, UtensilsCrossed, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import SilkGradient from "@/components/site/SilkGradient";
import SiteShell from "@/components/site/SiteShell";
import { CONTAINER, Cta, JoinCta, d } from "@/components/site/ui";
import {
  SEO_CATEGORIES,
  seoSlug,
  type PublicBusiness,
  type SeoSlug,
} from "@/lib/platform/public-catalog";

// The public discount pages (#33): /descuentos and /descuentos/[categoria].
// Same frame as the landing; the list comes from the live catalog.

const ICONS = {
  gasolina: Fuel,
  comida: UtensilsCrossed,
  taller: Wrench,
  salud: HeartPulse,
} as const;

const QUESTIONS = [
  {
    q: "¿Quién puede usar estos descuentos?",
    a: "Conductores y motorizados de Uber, inDrive, PedidosYa, Uber Eats y otras apps de transporte y delivery en Panamá. Revisamos que cada miembro trabaje activamente en una de ellas.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Crear la cuenta es gratis. Para usar los descuentos pagas la membresía: $15 al mes o $150 al año con Yappy, sin cargos automáticos.",
  },
  {
    q: "¿Cómo se aplica el descuento?",
    a: "En el comercio abres la app, generas tu código y lo muestras. El comercio lo escanea o escribe el código corto y te aplica el descuento en el momento.",
  },
  {
    q: "¿Puedo pedir que se sume un comercio?",
    a: "Sí. Dentro de la app, en Beneficios, toca “¿Falta un comercio? Pídelo” y lo anotamos para hablar con ellos.",
  },
];

export function faqJsonLd() {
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

function CategoryNav({
  current,
  counts,
}: {
  current: SeoSlug | null;
  counts: Record<string, number>;
}) {
  const items: { href: string; label: string; active: boolean }[] = [
    { href: "/descuentos", label: "Todos", active: current === null },
    ...(Object.keys(SEO_CATEGORIES) as SeoSlug[]).map((slug) => ({
      href: "/descuentos/" + slug,
      label:
        SEO_CATEGORIES[slug].name +
        (counts[slug] ? " · " + counts[slug] : ""),
      active: current === slug,
    })),
  ];
  return (
    <nav aria-label="Categorías" className="mt-10 flex flex-wrap justify-center gap-2">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "inline-flex h-10 items-center rounded-full px-4 text-[14px] font-semibold transition-colors duration-150",
            i.active
              ? "bg-[var(--ink)] text-white"
              : "bg-white/80 text-[var(--ink)] ring-1 ring-inset ring-[var(--line)] hover:bg-white",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

function BusinessCard({ b }: { b: PublicBusiness }) {
  const slug = seoSlug(b.category);
  const Icon = slug ? ICONS[slug] : Store;
  return (
    <li className="flex flex-col gap-4 rounded-[24px] bg-white p-6 ring-1 ring-inset ring-[var(--line)]">
      <div className="flex items-center gap-3">
        {b.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={b.logo}
            alt=""
            width={48}
            height={48}
            loading="lazy"
            className="h-12 w-12 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--iris)]">
            <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-semibold tracking-[-0.015em]">{b.name}</h3>
          {b.area && <p className="truncate text-[14px] text-[var(--muted)]">{b.area}</p>}
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {b.benefits.map((x) => (
          <li key={x.title} className="text-[15px] leading-snug">
            {x.discount && <strong className="font-semibold text-[var(--iris)]">{x.discount} · </strong>}
            {x.title}
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function DiscountsPage({
  slug,
  title,
  lead,
  about,
  businesses,
  counts,
}: {
  slug: SeoSlug | null;
  title: string;
  lead: string;
  about: string;
  businesses: PublicBusiness[];
  counts: Record<string, number>;
}) {
  return (
    <SiteShell>
      <section className="relative isolate overflow-hidden">
        <SilkGradient lift={0.12} fade />
        <div className={cn(CONTAINER, "relative pb-32 pt-36 text-center sm:pb-44 sm:pt-44")}>
          <h1 className="rpx-in mx-auto max-w-4xl text-balance text-[clamp(2.4rem,6vw,4.75rem)] font-semibold leading-[1.04] tracking-[-0.05em]">
            {title}
          </h1>
          <p
            className="rpx-in mx-auto mt-6 max-w-xl text-pretty text-[17px] leading-relaxed text-[var(--muted)] sm:text-lg"
            style={d(120)}
          >
            {lead}
          </p>
          <div className="rpx-in mt-8 flex flex-wrap justify-center gap-3" style={d(200)}>
            <Cta href="/register">Crear mi cuenta</Cta>
            <Cta href="/#como-funciona" tone="light">
              Cómo funciona
            </Cta>
          </div>
          <CategoryNav current={slug} counts={counts} />
        </div>
      </section>

      <section className="py-16 sm:py-24">
        <div className={CONTAINER}>
          <h2 className="text-balance text-[clamp(1.9rem,4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.04em]">
            {businesses.length
              ? businesses.length === 1
                ? "1 comercio aliado"
                : businesses.length + " comercios aliados"
              : "Estamos sumando comercios"}
          </h2>
          <p className="mt-4 max-w-2xl text-pretty text-[16px] leading-relaxed text-[var(--muted)]">{about}</p>
          {businesses.length ? (
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {businesses.map((b) => (
                <BusinessCard key={b.id} b={b} />
              ))}
            </ul>
          ) : (
            <p className="mt-10 max-w-2xl rounded-[24px] bg-[var(--surface)] p-6 text-[16px] leading-relaxed">
              Todavía no hay comercios publicados aquí. Crea tu cuenta para verlos en la app apenas se sumen; desde ahí
              también puedes pedirnos el comercio que quieras.
            </p>
          )}
          <p className="mt-8 text-[14px] text-[var(--muted)]">
            Los descuentos, condiciones y límites de cada comercio se ven completos en la app antes de usarlos.
          </p>
        </div>
      </section>

      <section className="pb-24 sm:pb-36">
        <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-[1fr_1.4fr]")}>
          <h2 className="text-balance text-[clamp(1.9rem,4vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.04em]">
            Preguntas frecuentes
          </h2>
          <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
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

      <JoinCta />
    </SiteShell>
  );
}
