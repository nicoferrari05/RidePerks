import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { jakarta } from "./fonts";
import SilkGradient from "./SilkGradient";
import { CONTAINER } from "./ui";
import "./site.css";

// The public site's look for a page that isn't there or failed to load
// (404, error, global error): the landing's silk gradient, the logo back
// home, one big headline, a line of help and the site's pill buttons.
// No header links or footer, so it also works when the app itself broke.
export default function StatusPage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("rpx relative isolate flex min-h-[100dvh] flex-col overflow-hidden", jakarta.variable)}>
      <SilkGradient lift={0.12} />
      <header className={cn(CONTAINER, "relative pt-7 sm:pt-9")}>
        <Link
          href="/"
          aria-label="RidePerks, inicio"
          className="inline-block rounded-md text-[var(--ink)] transition-opacity duration-[160ms] hover:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]"
        >
          <span className="rpx-lockup h-[22px] sm:h-[25px]" />
        </Link>
      </header>
      <main
        id="main"
        className={cn(CONTAINER, "relative flex flex-1 flex-col items-center pb-24 pt-[14svh] text-center sm:pt-[16svh]")}
      >
        <h1 className="rpx-in max-w-3xl text-balance text-[clamp(2.5rem,6.5vw,5rem)] font-semibold leading-[1.04] tracking-[-0.05em] text-[var(--ink)]">
          {title}
        </h1>
        <p className="rpx-in mx-auto mt-6 max-w-xl text-pretty text-lg leading-relaxed text-[var(--muted)] sm:text-xl">
          {text}
        </p>
        <div className="rpx-in mt-9 flex flex-wrap justify-center gap-3">{children}</div>
      </main>
    </div>
  );
}
