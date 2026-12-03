/**
 * Per-project social cards (1200x630). A project's cover image is cropped to
 * the card size; projects without a cover use the site-wide /og-image.png.
 *
 * Text is deliberately not drawn on the card: a serverless function has no
 * system fonts, so SVG text would render as empty boxes.
 */
import { createHash } from "node:crypto";

const WIDTH = 1200;
const HEIGHT = 630;

const version = (project) =>
  createHash("sha1")
    .update([project.id, project.title, project.cover, project.updated_at].join("|"))
    .digest("hex")
    .slice(0, 10);

/** URL of the card for a project, or null when the default image should be used. */
export const ogImageUrl = (project) => (project.cover ? `/og/${project.slug}.png?v=${version(project)}` : null);

/** PNG bytes for a project, or null when it has no usable cover image. */
export async function projectCard(project, origin) {
  if (!project.cover) return null;
  const source = /^https?:\/\//i.test(project.cover) ? project.cover : `${origin}${project.cover}`;

  const response = await fetch(source, { signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!response?.ok) return null;
  if (Number(response.headers.get("content-length") || 0) > 8 * 1024 * 1024) return null;

  const { default: sharp } = await import("sharp");
  try {
    return await sharp(Buffer.from(await response.arrayBuffer()))
      .resize(WIDTH, HEIGHT, { fit: "cover" })
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}
