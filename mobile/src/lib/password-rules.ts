// What a new password needs (sign-up, Contraseña, the recovery link), the
// same everywhere: the server checks it (passwordSchema in validation.ts) and
// the strength meter shows it as you type, on the web
// (components/ui/password-strength.tsx) and in both phone apps
// (mobile/src/components/PasswordStrength.tsx).
//
// The phone app can't import lib/platform, so mobile/src/lib/password-rules.ts
// is an exact copy of this file; tests/password-rules.test.mjs fails if they
// drift. Change both together.
//
// Only new passwords are checked. Signing in never looks at these rules, so
// accounts made before them keep their password and are never told (the
// user's decision, December 4, 2026); they meet the rules the next time they
// change it.

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

export type PasswordRule = {
  id: string;
  /** The checklist line under the field. */
  label: string;
  /** The server's answer when the rule is missing. */
  error: string;
  test: (value: string) => boolean;
};

// Anything that isn't a letter (accented ones and ñ included), a digit or a
// space counts as special: ! # $ . - _ ¿ ¡ and so on. Written without \p{…}
// so every JavaScript engine on the phones reads it.
const SPECIAL = /[^0-9A-Za-zÀ-ÖØ-öø-ÿ\s]/;

export const PASSWORD_RULES: readonly PasswordRule[] = [
  {
    id: "length",
    label: PASSWORD_MIN + " caracteres o más",
    error: "Usa al menos " + PASSWORD_MIN + " caracteres.",
    test: (v) => v.length >= PASSWORD_MIN,
  },
  {
    id: "digit",
    label: "Un número",
    error: "Incluye al menos un número.",
    test: (v) => /[0-9]/.test(v),
  },
  {
    id: "special",
    label: "Un carácter especial (! # $ …)",
    error: "Incluye al menos un carácter especial, como ! o #.",
    test: (v) => SPECIAL.test(v),
  },
];

// Passwords that meet the rules and are still the first ones an attacker
// tries: a common word at the start, four equal characters in a row, or a
// keyboard or number run.
const COMMON =
  /^(?:password|passw0rd|contrase[ñn]a|qwerty|letmein|welcome|bienvenid|admin|iloveyou|teamo|monkey|dragon|abc123|111111|123123|123456|rideperks)/i;
const REPEAT = /(.)\1{3,}/;
const RUN =
  /(?:0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|abcd|bcde|cdef|defg|qwer|wert|erty|asdf)/i;

export function isGuessable(value: string) {
  return value.length > 0 && (COMMON.test(value) || REPEAT.test(value) || RUN.test(value));
}

export const GUESSABLE_ERROR =
  "Esa contraseña es fácil de adivinar. Evita palabras comunes, secuencias como 1234 o qwerty y caracteres repetidos.";

/** Why a new password can't be used, or null when it can. */
export function passwordProblem(value: string): string | null {
  if (value.length > PASSWORD_MAX) return "Usa un máximo de " + PASSWORD_MAX + " caracteres.";
  for (const rule of PASSWORD_RULES) if (!rule.test(value)) return rule.error;
  if (isGuessable(value)) return GUESSABLE_ERROR;
  return null;
}

/** The meter's words, by score (0 = nothing typed yet). */
export const STRENGTH_LABELS = ["", "Débil", "Media", "Segura"] as const;

export type PasswordStrengthState = {
  /** 0 empty, 1 weak … PASSWORD_RULES.length when every rule is met. */
  score: number;
  max: number;
  label: string;
  rules: { id: string; label: string; met: boolean }[];
  guessable: boolean;
  /** What a screen reader hears once typing pauses. */
  announcement: string;
};

/** What the strength meter shows for a password being typed. */
export function passwordStrength(value: string): PasswordStrengthState {
  const rules = PASSWORD_RULES.map(({ id, label, test }) => ({ id, label, met: test(value) }));
  const passed = rules.filter((r) => r.met).length;
  const guessable = isGuessable(value);
  const max = rules.length;
  const score =
    value.length === 0 ? 0 : guessable ? 1 : Math.min(max, Math.max(1, passed));
  const label = STRENGTH_LABELS[Math.min(score, STRENGTH_LABELS.length - 1)];
  const missing = rules.filter((r) => !r.met);
  const announcement =
    value.length === 0
      ? ""
      : [
          "Contraseña " + label.toLowerCase() + ".",
          guessable ? "Es fácil de adivinar." : "",
          missing.length === 0
            ? "Cumple todos los requisitos."
            : "Falta: " + missing.map((r) => r.label.toLowerCase()).join(", ") + ".",
        ]
          .filter(Boolean)
          .join(" ");
  return { score, max, label, rules, guessable, announcement };
}
