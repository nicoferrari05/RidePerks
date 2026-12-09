"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Circular Split Roll (pasted by the user, December 9, 2026): titles roll
// round one wheel and pictures round a mirrored one, meeting in the middle,
// as the page scrolls. Reworked for the landing:
// - the screen stays put with CSS sticky (not GSAP's pin), so React keeps the
//   DOM it rendered and nothing jumps when the page above changes height;
// - GSAP scrubs a single value (which item is in focus) and the frame is
//   drawn from it, so the wheels follow the scroll with a soft lag;
// - the items sit along an arc in order, not spread around a full circle, so
//   the last step is never followed by the first again, and each one rests in
//   focus for a moment before the next rolls in;
// - each card can be any element (the landing passes phone screens), and the
//   focused title shows its line of text underneath;
// - it only runs on wide screens with motion allowed. Everywhere else the
//   caller shows its own still layout (see `fallback`).

export type RollItem = {
  /** Big title on the left wheel. */
  title: string;
  /** Line under the title, shown only while it's in focus. */
  text?: string;
  /** What rolls on the right wheel: an image, a phone frame... */
  card: ReactNode;
};

type Props = {
  items: RollItem[];
  /** Shown instead of the wheels on narrow screens and with reduced motion. */
  fallback: ReactNode;
  /** Scroll length per item, in screens. More is slower. */
  step?: number;
  /** Angle between two items on a wheel, in degrees. */
  spread?: number;
  /** Card size, in pixels at a 900 px tall screen (it scales with the screen height). */
  cardWidth?: number;
  cardHeight?: number;
  /** How the side items look next to the one in focus. */
  sideScale?: number;
  sideOpacity?: number;
  /** Seconds the wheels take to catch up with the scroll. */
  scrub?: number;
  /** Layers behind the wheels, inside the screen that stays put. */
  backdrop?: ReactNode;
  className?: string;
  ariaLabel?: string;
};

const MEDIA = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function CircularSplitRoll({
  items,
  fallback,
  step = 0.75,
  spread = 44,
  cardWidth = 262,
  cardHeight = 566,
  sideScale = 0.6,
  sideOpacity = 0.16,
  scrub = 0.9,
  backdrop,
  className = "",
  ariaLabel,
}: Props) {
  const section = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const settings = useRef({ spread, cardWidth, cardHeight, sideScale, sideOpacity });
  useEffect(() => {
    settings.current = { spread, cardWidth, cardHeight, sideScale, sideOpacity };
  });

  const n = items.length;

  useEffect(() => {
    const sec = section.current;
    const pane = view.current;
    if (!sec || !pane || n === 0) return;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();
    mm.add(MEDIA, () => {
      const titles = [...pane.querySelectorAll<HTMLElement>("[data-roll-title]")];
      const cards = [...pane.querySelectorAll<HTMLElement>("[data-roll-card]")];
      const state = { p: 0, r: 0 };
      let W = 0;
      let H = 0;
      let unit = 1;

      const layout = () => {
        W = pane.clientWidth;
        H = pane.clientHeight;
        // Everything is sized for a 900 px tall screen and scales with it, a little less on short screens.
        unit = clamp(H / 900, 0.72, 1.15);
        const { cardWidth, cardHeight } = settings.current;
        pane.style.setProperty("--roll-w", `${(cardWidth * unit).toFixed(1)}px`);
        pane.style.setProperty("--roll-h", `${(cardHeight * unit).toFixed(1)}px`);
      };

      const draw = () => {
        const { spread, cardWidth, sideScale, sideOpacity } = settings.current;
        const w = cardWidth * unit;
        // Both wheels share a radius; the focus points sit either side of a gap, the cards a little right of the
        // middle so the longer titles have room.
        const R = H * 0.78;
        const cardX = Math.min(W * 0.17, 300) + w * 0.1;
        const titleX = cardX - w / 2 - Math.max(64, W * 0.055);
        const a = (spread * Math.PI) / 180;
        for (let i = 0; i < n; i++) {
          const th = (i - state.r) * a;
          // 1 in focus, falling to 0 one item away.
          const f = smooth(clamp(1 - Math.abs(i - state.r)));
          const scale = sideScale + (1 - sideScale) * f;
          const opacity = Math.abs(th) > Math.PI / 2 ? 0 : sideOpacity + (1 - sideOpacity) * f;
          const dx = R * (1 - Math.cos(th));
          const dy = R * Math.sin(th);
          const t = titles[i];
          // Titles hang off their right edge, so they roll out to the left.
          t.style.transform = `translate3d(${(titleX - dx).toFixed(1)}px, ${dy.toFixed(1)}px, 0) translate(-100%, -50%) scale(${scale.toFixed(3)})`;
          t.style.opacity = opacity.toFixed(3);
          t.style.setProperty("--f", f.toFixed(3));
          t.style.zIndex = String(Math.round(f * 30) + 1);
          const c = cards[i];
          c.style.transform = `translate3d(${(cardX + dx).toFixed(1)}px, ${dy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
          c.style.opacity = opacity.toFixed(3);
          c.style.zIndex = String(Math.round(f * 40) + 1);
        }
      };

      layout();
      draw();

      // Scroll progress to the item in focus, with a rest on each item: the roll happens in the middle 70% of the
      // stretch between two items.
      const toItem = (p: number) => {
        if (n < 2) return 0;
        const x = p * (n - 1);
        const i = Math.min(n - 2, Math.floor(x));
        return i + smooth(clamp((x - i - 0.15) / 0.7));
      };
      const tween = gsap.to(state, {
        p: 1,
        ease: "none",
        onUpdate: () => {
          state.r = toItem(state.p);
          draw();
        },
        scrollTrigger: { trigger: sec, start: "top top", end: "bottom bottom", scrub, invalidateOnRefresh: true },
      });

      const ro = new ResizeObserver(() => {
        layout();
        draw();
      });
      ro.observe(pane);
      // Heights above can change after load (fonts, the card band on phones); keep the trigger's positions true.
      let pending = 0;
      const bodyRo = new ResizeObserver(() => {
        cancelAnimationFrame(pending);
        pending = requestAnimationFrame(() => ScrollTrigger.refresh());
      });
      bodyRo.observe(document.body);

      return () => {
        ro.disconnect();
        bodyRo.disconnect();
        cancelAnimationFrame(pending);
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    });
    return () => mm.revert();
  }, [n, scrub]);

  return (
    <>
      <div className="hidden motion-safe:lg:block">
        <section
          ref={section}
          aria-label={ariaLabel}
          className={`relative ${className}`}
          style={{ height: `calc(100svh + ${Math.max(0, n - 1)} * ${step} * 100svh)` }}
        >
          <div
            ref={view}
            className="sticky top-0 h-svh overflow-hidden"
            style={
              {
                // The wheels fade into the page at the top and bottom instead of being cut by the screen's edge.
                maskImage: "linear-gradient(180deg, transparent 0%, #000 16%, #000 84%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(180deg, transparent 0%, #000 16%, #000 84%, transparent 100%)",
              } as CSSProperties
            }
          >
            {backdrop}
            <div className="absolute left-1/2 top-1/2 h-0 w-0">
              {items.map((item, i) => (
                <div
                  key={item.title}
                  data-roll-title
                  aria-hidden="true"
                  className="absolute left-0 top-0 origin-right whitespace-nowrap text-right opacity-0 will-change-[transform,opacity]"
                >
                  <span className="block text-sm font-semibold tabular-nums text-[var(--iris)]">0{i + 1}</span>
                  <span className="mt-2 block text-[clamp(2.4rem,4.4vw,4.25rem)] font-semibold leading-[1] tracking-[-0.045em] text-[var(--ink)]">
                    {item.title}
                  </span>
                  {item.text && (
                    <span
                      className="ml-auto mt-4 block w-[21rem] whitespace-normal text-pretty text-[17px] leading-relaxed text-[var(--muted)]"
                      style={{ opacity: "clamp(0, (var(--f, 0) - 0.55) * 2.6, 1)" }}
                    >
                      {item.text}
                    </span>
                  )}
                </div>
              ))}
              {items.map((item) => (
                <div
                  key={item.title}
                  data-roll-card
                  aria-hidden="true"
                  className="absolute left-0 top-0 h-[var(--roll-h,566px)] w-[var(--roll-w,262px)] opacity-0 will-change-[transform,opacity]"
                >
                  {item.card}
                </div>
              ))}
            </div>
            <ol className="sr-only">
              {items.map((item) => (
                <li key={item.title}>
                  {item.title}
                  {item.text ? `: ${item.text}` : ""}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
      <div className="motion-safe:lg:hidden">{fallback}</div>
    </>
  );
}

export default CircularSplitRoll;
