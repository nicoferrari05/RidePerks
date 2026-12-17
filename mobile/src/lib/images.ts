import { Platform } from "react-native";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

// Photos picked on the phone are shrunk before they go up (long side at
// most 1600px, JPEG): they upload fast on mobile data and stay well under
// the server's limits (5 MB verification, 2 MB business media).

export type PickedImage = { uri: string; name: string; type: "image/jpeg" };

export async function pickImage(name: string): Promise<PickedImage | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
  if (picked.canceled || !picked.assets[0]) return null;
  const asset = picked.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1600)
    context.resize(asset.width >= asset.height ? { width: 1600 } : { height: 1600 });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
  return { uri: saved.uri, name, type: "image/jpeg" };
}

/**
 * A picked image as a multipart field. Expo's fetch (the global fetch since
 * SDK 54) does not read React Native's `{ uri, name, type }` parts: it
 * throws "Unsupported FormDataPart implementation", which the app showed as
 * "No pudimos conectar" (TestFlight, December 2026). It reads any part with
 * name, type and bytes(), so the file's bytes go in that shape; on the web
 * the picked image is a blob: URL and goes up as a real File.
 */
export async function imagePart(image: PickedImage): Promise<Blob> {
  if (Platform.OS === "web") {
    const blob = await (await fetch(image.uri)).blob();
    return new globalThis.File([blob], image.name, { type: image.type });
  }
  const file = new File(image.uri);
  return { name: image.name, type: image.type, bytes: () => file.bytes() } as unknown as Blob;
}
