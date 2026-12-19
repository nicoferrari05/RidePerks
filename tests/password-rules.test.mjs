import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GUESSABLE_ERROR,
  passwordProblem,
  passwordStrength,
} from "../lib/platform/password-rules.ts";
import { passwordSchema } from "../lib/platform/validation.ts";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("the phone app's password rules are an exact copy of the web's", () => {
  assert.equal(
    read("mobile/src/lib/password-rules.ts"),
    read("lib/platform/password-rules.ts"),
  );
});

test("a new password needs 8 characters, a number and a special character", () => {
  assert.equal(passwordProblem("Ab1!"), "Usa al menos 8 caracteres.");
  assert.equal(passwordProblem("Rio#7ma"), "Usa al menos 8 caracteres.", "7 is one short");
  assert.equal(passwordProblem("Rio#7mar"), null, "8 is enough");
  assert.equal(passwordProblem("solo letras aquí"), "Incluye al menos un número.");
  assert.equal(passwordProblem("letras y 7 sin más"), "Incluye al menos un carácter especial, como ! o #.");
  assert.equal(passwordProblem("Lluvia en Colón #7"), null);
  assert.equal(passwordProblem("panamá2026¿listo"), null, "¿ counts as special");
  assert.equal(passwordProblem("ñandú.10veces"), null, "accented letters are letters");
  assert.equal(passwordProblem("x".repeat(120) + "#1abcdefg"), "Usa un máximo de 128 caracteres.");
});

test("common or patterned passwords are refused even when they meet the rules", () => {
  for (const guessable of ["Password#2026x", "contraseña#99x", "Mi clave 1234!", "aaaa-Bonita#9", "Qwerty!2026xx"])
    assert.equal(passwordProblem(guessable), GUESSABLE_ERROR, guessable);
});

test("the meter scores what is met and marks guessable passwords weak", () => {
  assert.equal(passwordStrength("").score, 0);
  assert.equal(passwordStrength("").announcement, "");
  assert.equal(passwordStrength("abc").score, 1);
  assert.equal(passwordStrength("abcdefghij").score, 1);
  assert.equal(passwordStrength("bcdxfghij7").score, 2, "bcd is not a run of four");
  assert.equal(passwordStrength("abcdfghij7").score, 1, "abcd is a run");
  const strong = passwordStrength("Lluvia en Colón #7");
  assert.equal(strong.score, strong.max);
  assert.equal(strong.label, "Segura");
  assert.ok(strong.rules.every((r) => r.met));
  const weak = passwordStrength("Password#2026x");
  assert.equal(weak.score, 1);
  assert.equal(weak.guessable, true);
  assert.match(passwordStrength("abc").announcement, /^Contraseña débil\. Falta: /);
});

test("the server's schema gives the same answer as the meter", () => {
  assert.equal(passwordSchema.safeParse("Lluvia en Colón #7").success, true);
  const refused = passwordSchema.safeParse("solo letras aquí");
  assert.equal(refused.success, false);
  assert.equal(refused.error.issues[0].message, "Incluye al menos un número.");
});
