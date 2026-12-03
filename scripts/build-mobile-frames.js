/**
 * Builds the phone frame set from the desktop one: every third frame, centre
 * cropped to a portrait canvas. The artwork sits dim behind the copy, so 400x711
 * at quality 45 is indistinguishable on a phone and roughly half the bytes of
 * the earlier 480x853/q60 set.
 *
 * Run with: bun run frames:mobile
 */
import sharp from "sharp";
import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";

const SRC = "public/frames";
const OUT = "public/frames/mobile";
const STEP = 3;
const WIDTH = 400;
const HEIGHT = 711;
const QUALITY = 45;
const EFFORT = 6;

await mkdir(OUT, { recursive: true });

const files = (await readdir(SRC))
  .filter((name) => /^f_\d{4}\.webp$/.test(name))
  .sort();

if (!files.length) {
  console.error(`No frames found in ${SRC}. Run bun run frames first.`);
  process.exit(1);
}

// Drop the previous run first: a smaller STEP would otherwise leave stale frames
// behind for the sequence to request. Only after the source check above, so a
// failed run never wipes a working set.
for (const name of await readdir(OUT)) {
  if (/^f_\d{4}\.webp$/.test(name)) await rm(path.join(OUT, name));
}

const picked = files.filter((_, index) => index % STEP === 0);

for (const [index, file] of picked.entries()) {
  await sharp(path.join(SRC, file))
    .resize(WIDTH, HEIGHT, { fit: "cover", position: "centre" })
    .webp({ quality: QUALITY, effort: EFFORT })
    .toFile(path.join(OUT, `f_${String(index).padStart(4, "0")}.webp`));

  if ((index + 1) % 10 === 0) console.log(`  ${index + 1}/${picked.length}`);
}

console.log(`Done: ${picked.length} portrait frames at ${WIDTH}x${HEIGHT} in ${OUT}`);
