"use client";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

/**
 * One part of a business's page. On a phone it starts folded, with a line
 * that says what is inside; on a computer it is always open (admin.css).
 * A link to its #id opens it.
 */
export function Fold({
  id,
  title,
  note,
  open: startsOpen = false,
  className = "",
  children,
}: {
  id: string;
  title: string;
  note?: string;
  open?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(startsOpen);
  useEffect(() => {
    const show = () => {
      if (location.hash !== "#" + id) return;
      setOpen(true);
      // After it has grown: the browser scrolled while it was still folded.
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
    };
    const follow = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest?.("a[href^='#']");
      // The same link twice doesn't change the address, so it's read here.
      if (link?.getAttribute("href") === "#" + id) setTimeout(show, 0);
    };
    show();
    window.addEventListener("hashchange", show);
    document.addEventListener("click", follow);
    return () => {
      window.removeEventListener("hashchange", show);
      document.removeEventListener("click", follow);
    };
  }, [id]);
  return (
    <section
      id={id}
      className={"rp-panel rp-admin-section rp-admin-fold " + className}
      data-open={open ? "" : undefined}
    >
      <h2>
        <button
          type="button"
          className="rp-admin-fold-head"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span>
            {title}
            {note && <small>{note}</small>}
          </span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>
      </h2>
      <div className="rp-admin-fold-body">{children}</div>
    </section>
  );
}
