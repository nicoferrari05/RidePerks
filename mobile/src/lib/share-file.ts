import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { api, currentTokens } from "./api";
import { apiBaseUrl } from "./config";

/** Saves text to a file in the cache and opens the share sheet for it. */
export async function shareTextFile(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Este dispositivo no permite compartir archivos.");
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

/**
 * Downloads an image the server makes for the signed-in person (e.g.
 * /api/app/driver/share-card) and opens the share sheet for it.
 */
export async function shareServerImage(path: string, name: string, title: string) {
  // Any authenticated call first: it refreshes the session if it expired.
  await api("/api/app/driver/account");
  const tokens = await currentTokens();
  const target = new File(Paths.cache, name);
  let file: File;
  try {
    file = await File.downloadFileAsync(apiBaseUrl() + path, target, {
      headers: tokens ? { Authorization: "Bearer " + tokens.access_token } : {},
      idempotent: true,
    });
  } catch {
    // The native error is in English ("response has status 401").
    throw new Error("Revisa tu conexión e intenta nuevamente.");
  }
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Este dispositivo no permite compartir archivos.");
  await Sharing.shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: title });
}
