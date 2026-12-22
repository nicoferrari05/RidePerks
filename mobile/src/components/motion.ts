import { Platform } from "react-native";
import { cubicBezier, Easing, FadeIn, FadeOut, Keyframe } from "react-native-reanimated";
import { easeSnappy } from "@/theme/tokens";

// The app's motion values, in one place (the web's live in app/platform.css:
// --rp-ease and friends). Every animation picks from these, so the whole app
// moves with one character: quick to answer, soft to settle, never bouncy
// unless a finger threw something.
//
// Rules the values follow (Emil Kowalski's and Apple's):
// - Things entering or leaving ease out; things moving on screen ease in-out.
//   Nothing eases in: it delays the moment the eye is watching.
// - Small state changes take 150–200ms, sheets ~300ms; nothing in the
//   interface takes longer than that, except the rare celebration.
// - Leaving is quicker than arriving.
// - Only transform and opacity move (no animated height or margin).
// - Layout animations (entering/exiting) follow the phone's reduced-motion
//   setting by themselves; transform transitions check useReducedMotion().

/** Strong ease-out for UI: answers at once, settles softly. */
export const EASE_OUT = Easing.bezier(...easeSnappy);
/** For something moving across the screen (a selection pill). */
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
/** The iOS sheet curve. */
export const EASE_SHEET = Easing.bezier(0.32, 0.72, 0, 1);

/** The same curves for Reanimated's CSS transitions and animations. They
 * must be built with cubicBezier(): a "cubic-bezier(...)" string is a web
 * value Reanimated rejects on the phone (it only takes the named ones). */
export const CSS_EASE_OUT = cubicBezier(...easeSnappy);
export const CSS_EASE_IN_OUT = cubicBezier(0.77, 0, 0.175, 1);

/** Not on the web preview: Reanimated 4.7's web layout animations pin a
 * Keyframe's element with position: absolute once it's done (its cleanup
 * "saves the position"), so what came after it sat on top (December 10 and
 * 21, 2026). The phone is unaffected. */
export const onPhone = <T>(frames: T) => (Platform.OS === "web" ? undefined : frames);

/** A message (error, success) arriving: fades in and settles 4px down. */
export const MESSAGE_IN = onPhone(
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -4 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE_OUT },
  }).duration(200),
);
export const MESSAGE_OUT = FadeOut.duration(150);

/** Content opening in place (an accordion row's answer). */
export const REVEAL_IN = onPhone(
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: -6 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE_OUT },
  }).duration(220),
);
export const REVEAL_OUT = FadeOut.duration(120);

/** A check mark landing in its box: from 60%, never from nothing. */
export const CHECK_IN = onPhone(
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.6 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
  }).duration(160),
);
export const CHECK_OUT = FadeOut.duration(100);

/** A confirmation taking a form's place ("Pago confirmado"): settles in
 * from 98%, like the web's rp-done-in. */
export const DONE_IN = onPhone(
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.98 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: EASE_OUT },
  }).duration(260),
);

/** A label swapping for its next state ("Copiar" → "Copiado"). */
export const SWAP_IN = FadeIn.duration(160);

/** A list's rows arriving (first load, a new filter): each fades in and
 * settles 8px up, 40ms after the one above; only the first eight stagger,
 * the rest come with the eighth, so a long list never makes anyone wait.
 * Rows that stay mounted across a refresh don't replay it. */
const LIST_ITEM_IN = Array.from({ length: 9 }, (_, i) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ translateY: 8 }] },
    100: { opacity: 1, transform: [{ translateY: 0 }], easing: EASE_OUT },
  })
    .duration(320)
    .delay(i * 40),
);
export const listItemIn = (index: number) =>
  onPhone(LIST_ITEM_IN[Math.min(index, 8)]);
