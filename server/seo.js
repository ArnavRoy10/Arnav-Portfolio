/**
 * Crawler-facing metadata. Link unfurlers and search bots do not run the React
 * app, so the HTML shell is served with the tags for the requested URL, plus a
 * dynamic sitemap built from published projects only.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dbHelpers, T } from "./db.js";
import { ogImageUrl } from "./og-image.js";

const DEFAULT_IMAGE = "/og-image.png";
const META_BLOCK = /<!--seo-->[\s\S]*?<!--\/seo-->/;

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const clip = (text, length = 158) => {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= length) return clean;

  // Cut on a word boundary: look one character past the limit so a space at the
  // limit keeps the full allowed length instead of losing the last word.
  const sliced = clean.slice(0, length + 1);
  const boundary = sliced.lastIndexOf(" ");
  const cut = (boundary > 0 ? sliced.slice(0, boundary) : clean.slice(0, length)).replace(/[\s,;:–—-]+$/, "");

  // Prefer an earlier complete sentence over a sentence cut in half.
  const sentence = cut.match(/^[\s\S]*[.!?](?=\s|$)/)?.[0].trim();
  if (sentence && sentence.length >= Math.min(80, Math.floor(length / 2))) return sentence;

  // An ellipsis only earns its place when the text was cut mid-sentence.
  return /[.!?]$/.test(cut) ? cut : `${cut}…`;
};

export const publishedProject = (slug) => T.projects.get({ slug, visible: 1 });

async function siteInfo() {
  const [profile, settings] = await Promise.all([dbHelpers.getProfile(), dbHelpers.getSettings()]);
  return { profile, settings, name: profile?.name || "Arnav Roy" };
}

function staticMeta(pathname, site) {
  const { profile, settings, name } = site;
  const pages = {
    "/": {
      title: settings.seo_title || settings.site_title || name,
      description: settings.seo_description || profile?.tagline || "",
    },
    "/about": { title: `About — ${name}`, description: clip(profile?.bio || profile?.tagline) },
    "/projects": {
      title: `Projects — ${name}`,
      description: "Published case files: SaaS platforms, full-stack products and experiments.",
    },
    "/skills": {
      title: `Skills — ${name}`,
      description: "Languages, frontend, backend, databases and development tools.",
    },
    "/experience": {
      title: `Experience — ${name}`,
      description: clip(`Work experience, education and certifications for ${name}. ${profile?.availability || ""}`),
    },
    "/resume": {
      title: `Resume — ${name}`,
      description: clip(`${profile?.title || name}. A printable overview of skills, education and work.`),
    },
    "/contact": {
      title: `Contact — ${name}`,
      description: clip(`Get in touch with ${name} about projects, collaborations or freelance work.`),
    },
    "/install": {
      title: `Install the app — ${name}`,
      description: clip(`Install this portfolio as an app on iOS, Android or desktop: full screen, its own icon, no store.`),
    },
  };

  if (pages[pathname]) return pages[pathname];
  if (pathname.startsWith("/admin")) return { title: `Admin — ${name}`, description: "", noindex: true };
  return { ...pages["/"], noindex: true };
}

function projectMeta(row, site) {
  return {
    title: row.seo_title || `${row.title} — ${site.name}`,
    description: clip(row.seo_description || row.short_description || row.description),
    image: ogImageUrl(row),
    type: "article",
  };
}

function metaBlock(meta, { url, origin, siteName }) {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const image = escapeHtml(`${origin}${meta.image || DEFAULT_IMAGE}`);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<meta name="robots" content="${meta.noindex ? "noindex, nofollow" : "index, follow"}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:type" content="${meta.type || "website"}" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:image" content="${image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ];
  return tags.join("\n    ");
}

/**
 * The built index.html. `npm run build` moves it to server/shell.html so Vercel
 * does not serve it statically; every page then goes through renderShell and
 * gets its own metadata. The file never changes while a deployment is live.
 */
const SHELL_PATHS = [
  join(process.cwd(), "server", "shell.html"),
  join(dirname(fileURLToPath(import.meta.url)), "shell.html"),
];
let shell = null;

export function shellHtml() {
  if (shell === null) {
    const file = SHELL_PATHS.find((candidate) => existsSync(candidate));
    shell = file ? readFileSync(file, "utf8") : "";
  }
  return shell;
}

/** index.html with the metadata block for this route. */
export async function renderShell(pathname, origin) {
  const site = await siteInfo();
  const path = pathname.replace(/\/+$/, "") || "/";
  const slug = path.match(/^\/projects\/([^/]+)$/)?.[1];
  const project = slug && (await publishedProject(slug));
  const meta = project ? projectMeta(project, site) : staticMeta(path, site);
  const html = shellHtml();
  if (!META_BLOCK.test(html)) return html;

  const block = metaBlock(meta, {
    url: `${origin}${path}`,
    origin,
    siteName: site.name,
  });
  return html.replace(META_BLOCK, () => `<!--seo-->\n    ${block}\n    <!--/seo-->`);
}

export function robotsTxt(origin) {
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
}

export async function sitemapXml(origin) {
  const pages = [
    ["/", "weekly", "1.0"],
    ["/projects", "weekly", "0.9"],
    ["/about", "monthly", "0.8"],
    ["/skills", "monthly", "0.7"],
    ["/experience", "monthly", "0.7"],
    ["/resume", "monthly", "0.6"],
    ["/contact", "yearly", "0.6"],
    ["/install", "monthly", "0.5"],
  ].map(([path, changefreq, priority]) => ({ loc: `${origin}${path}`, changefreq, priority }));

  const pagesAndProjects = [
    ...pages,
    ...(await T.projects.all({ visible: 1 })).map((row) => ({
        loc: `${origin}/projects/${row.slug}`,
        lastmod: String(row.updated_at || "").slice(0, 10),
        changefreq: "monthly",
        priority: "0.8",
      })),
  ];

  const entries = pagesAndProjects
    .map(
      (entry) =>
        `  <url>\n    <loc>${escapeHtml(entry.loc)}</loc>` +
        (entry.lastmod ? `\n    <lastmod>${entry.lastmod}</lastmod>` : "") +
        `\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
