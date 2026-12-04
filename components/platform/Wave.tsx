"use client";
import type { ReactNode, RefObject } from "react";
import {
  DistortionWave,
  snapshot,
  type CaptureFunction,
} from "distortion-waves";

// A wave in the brand blue that carries one view into another, for the
// rare moments worth celebrating: Recompensas → points exchanged for free
// days (RedeemOptions). It leaves the control just pressed. The app does
// the same with Skia (mobile/src/components/platform/Wave.tsx).
//
// distortion-waves (MIT, pinned) bends a picture of the two views with
// WebGL 2; without WebGL 2 it crossfades, and with reduced motion it skips
// the wave. Only something the driver just did plays it, never a page load,
// and it is kept off frequent actions (a payment confirms plainly).

/** Brand value: a new brand book changes the wave's colour here. */
const WAVE_COLOR = "#0066CC";

/** The package's front leaps across a card this size in half a second
 * (its curve starts fast and is tuned for a whole screen): this one eases
 * in, so the wave is seen crossing for about a second, like the phone's.
 * The anticipation (0.5 s) plus `travel` stays inside the 3.6 s it plays. */
const WAVE_STYLE = {
  travel: 3,
  easeX1: 0.45,
  easeY1: 0,
  easeX2: 0.25,
  easeY2: 1,
};

const SIDES = ["top", "right", "bottom", "left"] as const;

/** "No border" for each side whose border is 0 wide but has a style. */
function noZeroBorders(el: Element) {
  const s = getComputedStyle(el);
  let out: Record<string, string> | undefined;
  for (const side of SIDES)
    if (
      s.getPropertyValue("border-" + side + "-style") !== "none" &&
      parseFloat(s.getPropertyValue("border-" + side + "-width")) === 0
    )
      (out ??= {})["border-" + side + "-style"] = "none";
  return out;
}

// The package pictures the views by copying only the styles that differ
// from a blank element's. Tailwind's preflight gives every element
// `border-style: solid` with a 0 width, so the copy keeps the style but not
// the width, and the picture draws a 3px ("medium") border in the text
// colour around everything. This is the package's own capture (the same
// overrides for the wave and its layer, from its source) plus "no border"
// wherever the width is 0.
const capture: CaptureFunction = async ({
  element,
  slot,
  width,
  height,
  scale,
  background,
  ignore,
}) => {
  const box = getComputedStyle(element);
  const left = parseFloat(box.borderLeftWidth) || 0;
  const top = parseFloat(box.borderTopWidth) || 0;
  const layer = element.querySelector(
    ':scope > [data-dw-layer="' + slot + '"]',
  );
  const wave: Record<string, string> = {
    "border-radius": "0",
    position: "absolute",
    left: -left + "px",
    top: -top + "px",
    right: "auto",
    bottom: "auto",
    margin: "0",
    transform: "none",
    translate: "none",
    rotate: "none",
    scale: "none",
    opacity: "1",
    visibility: "visible",
    width: element.offsetWidth + "px",
    height: element.offsetHeight + "px",
    "box-sizing": "border-box",
    "min-width": "0",
    "min-height": "0",
    "max-width": "none",
    "max-height": "none",
  };
  const shot = await snapshot(element, {
    width,
    height,
    scale,
    background,
    skip: ignore,
    force: (el) => {
      const own =
        el === element
          ? wave
          : el === layer
            ? { opacity: "1", visibility: "visible" }
            : undefined;
      const borders = noZeroBorders(el);
      return own || borders ? { ...borders, ...own } : undefined;
    },
  });
  return shot.canvas;
};

export function Wave({
  show,
  done,
  source,
  className,
  children,
}: {
  /** True once the moment happens: the wave plays toward `done`; false
   * folds it back into its source. */
  show: boolean;
  /** The view the wave leaves behind. */
  done: ReactNode;
  /** Where it starts; by default the control last pressed. */
  source?: RefObject<HTMLElement | null>;
  className?: string;
  /** The view the wave passes over. */
  children: ReactNode;
}) {
  return (
    <DistortionWave
      className={"rp-wave" + (className ? " " + className : "")}
      revealed={show}
      source={source}
      type="vertical"
      palette={WAVE_COLOR}
      waveStyle={WAVE_STYLE}
      capture={capture}
      revealedContent={show ? done : undefined}
    >
      {children}
    </DistortionWave>
  );
}
