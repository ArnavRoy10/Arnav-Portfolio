/**
 * Turns the raw 240-frame sequence in tmp_frames/ into web-weight WebP frames
 * in public/frames/. Every second frame is kept (120 total) at 1280x720,
 * which is enough for a smooth scrub without shipping 58 MB of JPEGs.
 *
 * Run with: bun run frames
 */
import sharp from "sharp";
import { readdir, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const SRC = "tmp_frames";
const OUT = "public/frames";
const STEP = 2;
const WIDTH = 1280;
const HEIGHT = 720;

await mkdir(OUT, { recursive: true });

const files = (await readdir(SRC))
  .filter((name) => name.toLowerCase().endsWith(".jpg"))
  .sort();

if (!files.length) {
  console.error(`No frames found in ${SRC}. Unzip portfolio_frames.zip first.`);
  process.exit(1);
}

const picked = files.filter((_, index) => index % STEP === 0);
let written = 0;

for (const [index, file] of picked.entries()) {
  const name = `f_${String(index).padStart(4, "0")}.webp`;
  await sharp(path.join(SRC, file))
    .rotate()
    .resize(WIDTH, HEIGHT, { fit: "cover", position: "centre" })
    .webp({ quality: 70, effort: 4 })
    .toFile(path.join(OUT, name));
  written += 1;
  if (written % 20 === 0) console.log(`  ${written}/${picked.length}`);
}

await writeFile(
  path.join(OUT, "manifest.json"),
  JSON.stringify({ count: written, width: WIDTH, height: HEIGHT, prefix: "f_", extension: "webp" }, null, 2),
);

console.log(`Done: ${written} frames at ${WIDTH}x${HEIGHT} in ${OUT}`);
