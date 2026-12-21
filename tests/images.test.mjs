// Business logos and photos are compressed before storage (December 18,
// 2026): big phone photos come out small, upright, without metadata, and
// still sharp; logos keep transparency; broken files and bombs are refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { cleanVerificationImage, compressBusinessImage, MEDIA_LIMITS } from "../lib/platform/image-compress.ts";

/** A detailed, photo-like JPEG (noise compresses worst of all). */
async function photo(width, height, orientation) {
  const raw = Buffer.alloc(width * height * 3);
  let seed = 1;
  for (let i = 0; i < raw.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    // Smooth gradients plus grain, like a real photo.
    const x = (i / 3) % width;
    raw[i] = Math.min(255, Math.max(0, ((x / width) * 200 + (seed % 60)) | 0));
  }
  let img = sharp(raw, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 });
  if (orientation) img = img.withMetadata({ orientation, exif: { IFD0: { Make: "PruebaCam" } } });
  return img.toBuffer();
}

test("a 12-megapixel phone photo becomes a light, sharp WebP", async () => {
  const input = await photo(4032, 3024);
  assert.ok(input.length > 2 * 1024 * 1024, "the test photo is a real heavy one (" + input.length + " bytes)");
  const out = await compressBusinessImage(input, "photo");
  assert.ok(out);
  assert.equal(out.contentType, "image/webp");
  assert.ok(out.bytes.length <= MEDIA_LIMITS.photo.ceiling, "stored size " + out.bytes.length);
  assert.equal(Math.max(out.width, out.height), 1600);
  assert.equal(out.width, 1600);
  assert.equal(out.height, 1200);
  const meta = await sharp(out.bytes).metadata();
  assert.equal(meta.format, "webp");
});

test("a photo taken sideways is stored upright, with no camera data", async () => {
  // Orientation 6: the camera was turned; the pixels are landscape.
  const out = await compressBusinessImage(await photo(2000, 1500, 6), "photo");
  assert.ok(out);
  assert.ok(out.height > out.width, "rotated to portrait: " + out.width + "x" + out.height);
  const meta = await sharp(out.bytes).metadata();
  assert.equal(meta.exif, undefined);
  assert.equal(meta.orientation, undefined);
});

test("small images are never enlarged", async () => {
  const out = await compressBusinessImage(await photo(640, 480), "photo");
  assert.ok(out);
  assert.equal(out.width, 640);
});

test("a logo is 512 px at most and keeps its transparency", async () => {
  const logo = await sharp({
    create: { width: 2000, height: 2000, channels: 4, background: { r: 0, g: 127, b: 250, alpha: 0 } },
  })
    .composite([{ input: Buffer.from('<svg width="2000" height="2000"><circle cx="1000" cy="1000" r="800" fill="#007ffa"/></svg>') }])
    .png()
    .toBuffer();
  const out = await compressBusinessImage(logo, "logo");
  assert.ok(out);
  assert.equal(out.width, 512);
  assert.ok(out.bytes.length <= MEDIA_LIMITS.logo.ceiling);
  const meta = await sharp(out.bytes).metadata();
  assert.equal(meta.hasAlpha, true);
});

test("broken files and decompression bombs are refused", async () => {
  assert.equal(await compressBusinessImage(Buffer.from("no es una imagen"), "photo"), null);
  const truncated = (await photo(800, 600)).subarray(0, 2000);
  assert.equal(await compressBusinessImage(truncated, "photo"), null);
  // 10,000 x 10,000 = 100 million pixels: over the 50 million limit.
  const bomb = await sharp({ create: { width: 10000, height: 10000, channels: 3, background: "#fff" } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  assert.equal(await compressBusinessImage(bomb, "photo"), null);
});

test("a verification photo is stored upright, without location or camera data, and still full size", async () => {
  const input = await photo(1500, 2000, 6);
  assert.ok((await sharp(input).metadata()).exif, "the test photo carries EXIF");
  const out = await cleanVerificationImage(input, "jpg");
  assert.ok(out);
  const meta = await sharp(out.bytes).metadata();
  assert.equal(meta.format, "jpeg");
  assert.equal(meta.exif, undefined);
  assert.deepEqual([meta.width, meta.height], [2000, 1500]);
  assert.equal(await cleanVerificationImage(Buffer.from("no es una imagen"), "jpg"), null);
});

test("a PNG screenshot stays PNG, or becomes a JPG when it wouldn't fit in the bucket", async () => {
  const flat = await sharp({ create: { width: 1170, height: 2532, channels: 3, background: "#fff" } }).png().toBuffer();
  assert.equal((await cleanVerificationImage(flat, "png")).ext, "png");
  const heavy = await sharp(await photo(2400, 1800)).png().toBuffer();
  const out = await cleanVerificationImage(heavy, "png");
  assert.ok(out && out.bytes.length <= 5 * 1024 * 1024);
});
