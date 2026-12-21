"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { listHref } from "@/lib/platform/admin-params";

// What every admin list has above and below it: a title with its action, a
// search that looks while you type, filters, and older / newer pages. The
// address keeps all of it, so going back returns to the same place.

/** Dims the filter just tapped's neighbours until its rows arrive (CSS). */
function Loading() {
  const { pending } = useLinkStatus();
  return pending ? <i data-pending="" aria-hidden="true" /> : null;
}

export function Filters<V extends string>({
  base,
  views,
  labels,
  counts,
  current,
  q,
}: {
  base: string;
  /** The first one is the default and stays out of the address. */
  views: readonly V[];
  labels: Record<V, string>;
  counts?: Partial<Record<V, number>>;
  current: V;
  q?: string;
}) {
  return (
    <nav className="rp-admin-filters" aria-label="Filtrar">
      {views.map((v) => (
        <Link
          key={v}
          href={listHref(base, { ver: v === views[0] ? undefined : v, q })}
          aria-current={current === v ? "page" : undefined}
          scroll={false}
          prefetch={false}
        >
          {labels[v]}
          {counts?.[v] !== undefined && <span>{counts[v]}</span>}
          <Loading />
        </Link>
      ))}
    </nav>
  );
}

export function SearchBox({
  base,
  view,
  q,
  placeholder,
}: {
  base: string;
  /** The filter to keep; undefined for the default one. */
  view?: string;
  q: string;
  placeholder: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const [asked, setAsked] = useState(q);
  const [shown, setShown] = useState(q);
  const [searching, start] = useTransition();
  // The address changed without this box (the back button): follow it.
  if (q !== shown && !searching) {
    setShown(q);
    if (q !== asked) {
      setAsked(q);
      setValue(q);
    }
  }
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const search = (text: string) => {
    clearTimeout(timer.current);
    const next = text.trim();
    if (next === asked) return;
    setAsked(next);
    start(() => router.replace(listHref(base, { ver: view, q: next }), { scroll: false }));
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <form
      className="rp-admin-search"
      role="search"
      data-searching={searching ? "" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        search(value);
      }}
    >
      <Search size={18} aria-hidden="true" />
      <label htmlFor="q" className="sr-only">
        {placeholder}
      </label>
      <input
        name="q"
        id="q"
        type="search"
        value={value}
        maxLength={100}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        onChange={(e) => {
          const text = e.target.value;
          setValue(text);
          clearTimeout(timer.current);
          // Clearing it answers at once; typing waits for a short pause.
          if (!text) search("");
          else timer.current = setTimeout(() => search(text), 300);
        }}
      />
    </form>
  );
}

export function Pager({
  base,
  view,
  q,
  page,
  size,
  total,
}: {
  base: string;
  view?: string;
  q?: string;
  page: number;
  size: number;
  total: number;
}) {
  const more = total > (page + 1) * size;
  if (!page && !more) return null;
  const go = (to: number, label: string) => (
    <Link
      className={buttonVariants({ variant: "secondary", size: "md" })}
      href={listHref(base, { ver: view, q, page: to })}
    >
      {label}
    </Link>
  );
  return (
    <nav className="rp-admin-pager" aria-label="Páginas">
      {page > 0 ? go(page - 1, "Anterior") : <span />}
      <p className="rp-muted">
        {page * size + 1}–{Math.min(total, (page + 1) * size)} de {total}
      </p>
      {more ? go(page + 1, "Siguiente") : <span />}
    </nav>
  );
}
