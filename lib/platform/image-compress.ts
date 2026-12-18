import sharp from "sharp";

// Server code only (sharp is a native module); kept apart from images.ts,
// which is marked server-only, so tests/images.test.mjs can run it.

/**
 * A business's logo or photo, made light before it's stored (December 18,
 * 2026, the user's request: no heavy images in storage). Every upload, from
 * the web, the app or the admin, is turned upright (EXIF), shrunk to fit
 * 1600 px (photos) or 512 px (logos), never enlarged, and saved as WebP
 * with its metadata stripped (no GPS or camera data). A 4 MB phone photo
 * ends up around 150-350 KB and still looks sharp on a phone; if it's still
 * over the ceiling, it is re-encoded at a lower quality. Logos keep their
 * transparency. null when the bytes aren't a readable image.
 */
export const MEDIA_LIMITS = {
  photo: { side: 1600, quality: [80, 70, 60], ceiling: 450 * 1024 },
  logo: { side: 512, quality: [88, 80, 70], ceiling: 150 * 1024 },
} as const;

export async function compressBusinessImage(bytes: Buffer, kind: "logo" | "photo") {
  const limits = MEDIA_LIMITS[kind];
  try {
    // A decompression bomb (a tiny file that unpacks to billions of
    // pixels) is refused before it's decoded.
    const base = sharp(bytes, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate()
      .resize({ width: limits.side, height: limits.side, fit: "inside", withoutEnlargement: true });
    let out: Buffer | null = null;
    for (const quality of limits.quality) {
      out = await base.clone().webp({ quality, effort: 4, alphaQuality: 90 }).toBuffer();
      if (out.length <= limits.ceiling) break;
    }
    if (!out) return null;
    const meta = await sharp(out).metadata();
    return {
      bytes: out,
      ext: "webp" as const,
      contentType: "image/webp" as const,
      width: meta.width ?? 0,
      height: meta.height ?? 0,
    };
  } catch {
    return null;
  }
}
