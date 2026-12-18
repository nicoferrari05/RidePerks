import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-server";
import { MEDIA_BUCKET } from "./data";
import { compressBusinessImage, readImage } from "./images";
import type { ActionState, Business } from "./types";

// A business's logo and photos (up to 6) in the public media bucket. Shared
// by the owner's portal and app (business-actions.ts) and by Admin → the
// business's page (admin-actions.ts), so both follow the same rules. Each
// caller checks who may act and refreshes its own pages.

export const MAX_PHOTOS = 6;
type MediaBusiness = Pick<Business, "id" | "logo_path" | "photo_paths">;

export async function addBusinessMedia(
  business: MediaBusiness,
  kind: "logo" | "photo",
  file: FormDataEntryValue | null,
): Promise<ActionState> {
  // Up to 4 MB in (Vercel refuses request bodies over 4.5 MB); what is
  // stored is far smaller (compressBusinessImage).
  const original = await readImage(file, 4 * 1024 * 1024);
  if (!original)
    return { error: "Selecciona una imagen JPG, PNG o WebP de hasta 4 MB." };
  const photos = business.photo_paths || [];
  if (kind === "photo" && photos.length >= MAX_PHOTOS)
    return { error: "Puedes tener hasta 6 fotos. Quita una para subir otra." };
  const image = await compressBusinessImage(original.bytes, kind);
  if (!image)
    return { error: "No pudimos leer esa imagen. Prueba con otra foto." };
  const db = getSupabaseAdmin();
  const path = business.id + "/" + crypto.randomUUID() + "." + image.ext;
  const uploaded = await db.storage
    .from(MEDIA_BUCKET)
    .upload(path, image.bytes, { contentType: image.contentType, upsert: false });
  if (uploaded.error)
    return { error: "No pudimos subir la imagen. Intenta nuevamente." };
  const saved = await db
    .from("rp_businesses")
    .update(
      kind === "logo" ? { logo_path: path } : { photo_paths: [...photos, path] },
    )
    .eq("id", business.id);
  if (saved.error) {
    await db.storage.from(MEDIA_BUCKET).remove([path]);
    return { error: "No pudimos guardar la imagen." };
  }
  if (kind === "logo" && business.logo_path)
    await db.storage.from(MEDIA_BUCKET).remove([business.logo_path]);
  return { success: kind === "logo" ? "Logo actualizado." : "Foto agregada." };
}

export async function removeBusinessMediaFile(
  business: MediaBusiness,
  path: string,
): Promise<ActionState> {
  const isLogo = path !== "" && path === business.logo_path;
  const photos = business.photo_paths || [];
  if (!isLogo && !photos.includes(path)) return { error: "Imagen inválida." };
  const db = getSupabaseAdmin();
  const { error } = await db
    .from("rp_businesses")
    .update(
      isLogo
        ? { logo_path: null }
        : { photo_paths: photos.filter((p) => p !== path) },
    )
    .eq("id", business.id);
  if (error) return { error: "No pudimos quitar la imagen." };
  await db.storage.from(MEDIA_BUCKET).remove([path]);
  return { success: "Imagen quitada." };
}
