// What the server's answer means, apart from api.ts so the tests can read it
// (tests/app-answer.test.mjs).

export const OFFLINE = "No pudimos conectar. Revisa tu internet e intenta nuevamente.";
export const UNSURE = "Se cortó la conexión y no sabemos si se guardó. Revísalo antes de intentar de nuevo.";

/** The answer as an object, or null when it arrived cut or isn't one. */
export function parseAnswer(text: string): Record<string, unknown> | null {
  try {
    const data = JSON.parse(text);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

/**
 * Something a screen can draw. An answer cut halfway used to be kept as {},
 * and Inicio failed on it every time it opened, also after closing the app.
 */
export function isScreenData(data: unknown) {
  return typeof data === "object" && data !== null && Object.keys(data).length > 0;
}
