"use client";

// The strength meter under a new password (sign-up, Contraseña, the
// recovery link): three cells, a word, and the checklist of what a password
// needs. Built on the user-supplied "password-strength" component (December
// 4, 2026), kept to its behaviour (springs, crossfades, a polite announcement
// once typing pauses, instant with reduced motion) and dressed in the brand:
// red / amber / brand blue instead of red / amber / green, Spanish copy, and
// the platform's dark mode. The rules come from lib/platform/password-rules.ts,
// the same ones the server enforces; the phone app has its own copy
// (mobile/src/components/PasswordStrength.tsx).
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { passwordStrength, STRENGTH_LABELS } from "@/lib/platform/password-rules";
import "./password-strength.css";

const CELL = { type: "spring", stiffness: 520, damping: 34, mass: 0.45 } as const;
const CROSSFADE = { type: "spring", stiffness: 260, damping: 34, mass: 0.8 } as const;
const INSTANT = { duration: 0 } as const;

/** The meter's state, with the announcement held back until typing pauses. */
export function usePasswordStrength(value: string, announceDelay = 700) {
  const state = useMemo(() => passwordStrength(value), [value]);
  const [settled, setSettled] = useState("");
  useEffect(() => {
    // An emptied field clears at once; anything else waits for a pause.
    const wait = state.announcement === "" ? 0 : announceDelay;
    const id = setTimeout(() => setSettled(state.announcement), wait);
    return () => clearTimeout(id);
  }, [state.announcement, announceDelay]);
  return { ...state, announcement: settled };
}

function toneFor(score: number, max: number) {
  if (score === 0) return "none";
  const ratio = score / max;
  if (ratio <= 0.34) return "danger";
  if (ratio <= 0.67) return "caution";
  return "safe";
}

export function PasswordStrength({
  value,
  id,
  className = "",
}: {
  value: string;
  /** For the field's aria-describedby: the checklist's id. */
  id?: string;
  className?: string;
}) {
  const { score, max, label, rules, guessable, announcement } = usePasswordStrength(value);
  const reduced = useReducedMotion();

  return (
    <div className={"rp-strength " + className} data-tone={toneFor(score, max)}>
      <div
        role="meter"
        aria-label="Seguridad de la contraseña"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={score}
        aria-valuetext={label || "Sin escribir"}
        className="rp-strength-meter"
        style={{ gridTemplateColumns: `repeat(${max}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: max }, (_, i) => (
          <div key={i} className="rp-strength-cell">
            <motion.span
              className="rp-strength-fill"
              initial={false}
              animate={{ scaleX: i < score ? 1 : 0 }}
              transition={reduced ? INSTANT : { ...CELL, delay: i < score ? i * 0.03 : 0 }}
            />
          </div>
        ))}
      </div>

      <div className="rp-strength-status">
        <span className="rp-strength-label">
          {STRENGTH_LABELS.map((text, i) => (
            <motion.span
              key={i}
              aria-hidden
              initial={false}
              animate={{ opacity: i === score ? 1 : 0 }}
              transition={reduced ? INSTANT : CROSSFADE}
            >
              {text}
            </motion.span>
          ))}
        </span>
        <motion.span
          aria-hidden
          className="rp-strength-warning"
          initial={false}
          animate={{ opacity: guessable ? 1 : 0 }}
          transition={reduced ? INSTANT : CROSSFADE}
        >
          Fácil de adivinar
        </motion.span>
      </div>

      <ul id={id} className="rp-strength-rules" aria-label="Tu contraseña necesita">
        {rules.map((rule) => (
          <li key={rule.id} className="rp-strength-rule" data-met={rule.met}>
            <span className="rp-strength-box" aria-hidden>
              <motion.span
                className="rp-strength-box-fill"
                initial={false}
                animate={{ opacity: rule.met ? 1 : 0 }}
                transition={reduced ? INSTANT : CROSSFADE}
              />
              <motion.svg
                viewBox="0 0 12 12"
                fill="none"
                initial={false}
                animate={{ opacity: rule.met ? 1 : 0, scale: rule.met ? 1 : 0.6 }}
                transition={reduced ? INSTANT : CELL}
              >
                <path
                  d="M2 6.2 4.7 8.9 10 3.3"
                  stroke="currentColor"
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </motion.svg>
            </span>
            <span>{rule.label}</span>
            <span className="sr-only">{rule.met ? "cumplido" : "pendiente"}</span>
          </li>
        ))}
      </ul>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

export default PasswordStrength;
