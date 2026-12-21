"use client";
import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgePercent,
  ChartNoAxesColumn,
  CircleHelp,
  ClipboardCheck,
  CreditCard,
  Ellipsis,
  Gift,
  KeyRound,
  LayoutGrid,
  Megaphone,
  ScanFace,
  Settings2,
  Store,
  TriangleAlert,
  Users,
  type LucideIcon,
} from "lucide-react";
import { SpotlightDock, type DockItem } from "@/components/ui/spotlight-dock";
import { Button } from "@/components/ui/button";
import type { Pending } from "@/lib/platform/admin-pending";
import { AdminStatus } from "./admin/status";

// The admin's menu (December 21, 2026): every section on the left on a
// computer; four tabs at the bottom on a phone, with Plataforma's five lists
// at the top of its screens and the rest under Más. The numbers say what is
// waiting and arrive on their own, without holding the page.

type Waits = (p: Pending) => number;
type Section = { href: string; label: string; icon: LucideIcon; waits?: Waits };

const GROUPS: { title: string; items: Section[] }[] = [
  {
    title: "Por atender",
    items: [
      {
        href: "/admin/verifications",
        label: "Verificaciones",
        icon: ScanFace,
        waits: (p) => p.verifications,
      },
      {
        href: "/admin/reviews",
        label: "Revisiones",
        icon: ClipboardCheck,
        waits: (p) => p.reviews,
      },
      { href: "/admin/support", label: "Ayuda", icon: CircleHelp, waits: (p) => p.support },
    ],
  },
  {
    title: "Plataforma",
    items: [
      { href: "/admin/accounts", label: "Cuentas", icon: Users },
      { href: "/admin/businesses", label: "Comercios", icon: Store },
      { href: "/admin/benefits", label: "Beneficios", icon: BadgePercent },
      { href: "/admin/access", label: "Membresías", icon: KeyRound },
    ],
  },
  {
    title: "Negocio",
    items: [
      { href: "/admin/payments", label: "Pagos", icon: CreditCard },
      { href: "/admin/metrics", label: "Métricas", icon: ChartNoAxesColumn },
      { href: "/admin/alerts", label: "Alertas", icon: TriangleAlert },
    ],
  },
  {
    title: "Conductores",
    items: [
      { href: "/admin/announcements", label: "Anuncios", icon: Megaphone },
      { href: "/admin/rewards", label: "Recompensas", icon: Gift },
    ],
  },
];

/** Plataforma's lists on a phone: what waits first, then the catalogue. */
const LISTS: { href: string; label: string; waits?: Waits }[] = [
  { href: "/admin/verifications", label: "Verificaciones", waits: (p) => p.verifications },
  { href: "/admin/support", label: "Ayuda", waits: (p) => p.support },
  { href: "/admin/accounts", label: "Cuentas" },
  { href: "/admin/businesses", label: "Comercios" },
  { href: "/admin/benefits", label: "Beneficios" },
];

const inside = (path: string, href: string) => path === href || path.startsWith(href + "/");

function Waiting({ pending, of }: { pending: Promise<Pending>; of: Waits }) {
  const n = of(use(pending));
  return n ? (
    <span className="rp-admin-count">
      {n > 99 ? "99+" : n}
      <span className="sr-only"> por atender</span>
    </span>
  ) : null;
}
const Count = (props: { pending: Promise<Pending>; of: Waits }) => (
  <Suspense fallback={null}>
    <Waiting {...props} />
  </Suspense>
);

/**
 * Coming back to a tab left open brings what arrived meanwhile: the numbers
 * and the list on screen. At most once a minute, and never over an open
 * dialog or a field being written in.
 */
function useFreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const back = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60000) return;
      const busy =
        document.querySelector("[role=dialog],[role=alertdialog]") ||
        document.activeElement?.matches("input,textarea,select");
      if (busy) return;
      last = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);
}

export function AdminNav({ pending }: { pending: Promise<Pending> }) {
  const path = usePathname();
  // The section just clicked, lit until the route catches up.
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
  useFreshOnReturn();
  const active = tapped && tapped.from === path ? tapped.href : path;
  const tabs: DockItem[] = [
    {
      href: "/admin/verifications",
      label: "Plataforma",
      icon: LayoutGrid,
      match: LISTS.map((s) => s.href),
      badge: <Count pending={pending} of={(p) => p.verifications + p.support} />,
    },
    {
      href: "/admin/reviews",
      label: "Revisiones",
      icon: ClipboardCheck,
      badge: <Count pending={pending} of={(p) => p.reviews} />,
    },
    { href: "/admin/payments", label: "Pagos", icon: CreditCard },
    {
      href: "/admin/more",
      label: "Más",
      icon: Ellipsis,
      match: [
        "/admin/access",
        "/admin/metrics",
        "/admin/announcements",
        "/admin/rewards",
        "/admin/alerts",
      ],
    },
  ];
  return (
    <>
      <aside className="rp-admin-side">
        <p className="rp-admin-side-name">
          RidePerks <span>Admin</span>
        </p>
        <nav aria-label="Administración">
          {[
            ...GROUPS,
            {
              title: "",
              items: [{ href: "/admin/more", label: "Ajustes", icon: Settings2 }] as Section[],
            },
          ].map((group) => (
            <div key={group.title || "ajustes"}>
              {group.title && <h2>{group.title}</h2>}
              <ul>
                {group.items.map(({ href, label, icon: Icon, waits }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={inside(active, href) ? "page" : undefined}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                        if (path !== href) setTapped({ href, from: path });
                      }}
                    >
                      <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                      <span>{label}</span>
                      {waits && <Count pending={pending} of={waits} />}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div className="rp-admin-tabs">
        <SpotlightDock items={tabs} label="Administración" />
      </div>
      <AdminStatus />
    </>
  );
}

/** Phones and tablets: Plataforma's five lists, at the top of each of them. */
export function AdminSections({ pending }: { pending: Promise<Pending> }) {
  const path = usePathname();
  const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
  if (!LISTS.some((s) => s.href === path)) return null;
  const active = tapped && tapped.from === path ? tapped.href : path;
  return (
    <nav className="rp-admin-sections" aria-label="Secciones de la plataforma">
      {LISTS.map(({ href, label, waits }) => (
        <Link
          key={href}
          href={href}
          aria-current={active === href ? "page" : undefined}
          onClick={() => setTapped({ href, from: path })}
        >
          {label}
          {waits && <Count pending={pending} of={waits} />}
        </Link>
      ))}
    </nav>
  );
}

export function AdminLogout() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setPending(true);
        await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      <Button
        type="submit"
        variant="secondary"
        size="lg"
        className="w-full"
        loading={pending}
      >
        Cerrar sesión
      </Button>
    </form>
  );
}
