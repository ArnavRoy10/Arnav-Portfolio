/**
 * Public read-only API + contact form. Every query here is scoped to
 * published content, so drafts can never leak through a public endpoint.
 */
import { Hono } from "hono";
import { camel, dbHelpers, parseProject, rateLimit, T } from "../db.js";
import { getFile } from "../files.js";
import { clientKey } from "../auth.js";

const app = new Hono();

// Public reads may sit on the CDN for a few seconds; edits show up right after.
const CDN_CACHE = "public, max-age=0, s-maxage=15, stale-while-revalidate=60";

const publicProjects = async () =>
  (await T.projects.all({ visible: 1 }, { sort: { featured: -1, sort_order: 1, id: 1 } })).map(parseProject);

app.get("/site", async (c) => {
  const [profile, settings, skillRows, categoryRows, experienceRows, educationRows, certificationRows, projects] =
    await Promise.all([
      dbHelpers.getProfile(),
      dbHelpers.getSettings(),
      T.skills.all({ visible: 1 }),
      T.skillCategories.all(),
      T.experience.all(),
      T.education.all(),
      T.certifications.all(),
      publicProjects(),
    ]);

  const skills = skillRows.map(camel);
  const experience = experienceRows.map(camel);
  const education = educationRows.map(camel);

  c.header("Cache-Control", CDN_CACHE);
  return c.json({
    profile,
    settings,
    skills,
    skillCategories: categoryRows.map((row) => row.name),
    experience,
    education,
    certifications: certificationRows.map(camel),
    counts: {
      publishedProjects: projects.length,
      skills: skills.length,
      experience: experience.length,
      education: education.length,
    },
  });
});

app.get("/projects", async (c) => {
  const query = (c.req.query("q") || "").trim().toLowerCase();
  const category = c.req.query("category") || "";
  const sort = c.req.query("sort") || "newest";
  const featuredOnly = c.req.query("featured") === "1";

  let projects = await publicProjects();
  const categories = [...new Set(projects.map((project) => project.category).filter(Boolean))].sort();

  if (query) {
    projects = projects.filter((project) =>
      [project.title, project.shortDescription, project.description, project.category, ...project.tech]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }
  if (category && category !== "All") {
    projects = projects.filter((project) => project.category === category);
  }
  if (featuredOnly) projects = projects.filter((project) => project.featured);

  const sorters = {
    newest: (a, b) => String(b.completedAt || b.createdAt).localeCompare(String(a.completedAt || a.createdAt)),
    oldest: (a, b) => String(a.completedAt || a.createdAt).localeCompare(String(b.completedAt || b.createdAt)),
    title: (a, b) => a.title.localeCompare(b.title),
    featured: (a, b) => b.featured - a.featured || a.sortOrder - b.sortOrder,
  };
  projects.sort(sorters[sort] || sorters.newest);

  c.header("Cache-Control", CDN_CACHE);
  return c.json({ projects, categories });
});

app.get("/projects/:slug", async (c) => {
  const project = await T.projects.get({ slug: c.req.param("slug"), visible: 1 });
  if (!project) return c.json({ error: "Project not found" }, 404);

  const siblings = (await T.projects.all({ visible: 1 })).map(({ id, slug, title, cover, thumbnail }) => ({
    id,
    slug,
    title,
    cover,
    thumbnail,
  }));
  const index = siblings.findIndex((row) => row.id === project.id);

  c.header("Cache-Control", CDN_CACHE);
  return c.json({
    project: parseProject(project),
    next: siblings[(index + 1) % siblings.length] || null,
    previous: siblings[(index - 1 + siblings.length) % siblings.length] || null,
  });
});

app.post("/contact", async (c) => {
  let body;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid request body" }, 400);
  }

  // Honeypot: real visitors never fill this field.
  if (body.website) return c.json({ ok: true });

  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim();
  const subject = String(body.subject || "").trim();
  const message = String(body.message || "").trim();
  const errors = {};

  if (name.length < 2 || name.length > 80) errors.name = "Please enter your name (2–80 characters).";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "Please enter a valid email address.";
  if (subject.length < 3 || subject.length > 140) errors.subject = "Subject should be 3–140 characters.";
  if (message.length < 10 || message.length > 4000) errors.message = "Message should be 10–4000 characters.";

  if (Object.keys(errors).length) return c.json({ error: "Please check the form.", errors }, 422);

  const rate = await rateLimit(`contact:${clientKey(c)}`, 5, 10 * 60 * 1000);
  if (!rate.ok) {
    return c.json({ error: "Too many messages sent. Please try again later." }, 429);
  }

  await T.messages.insert({ name, email, subject, message });
  await dbHelpers.logActivity("visitor", "contact.received", "message", "");

  return c.json({ ok: true, message: "Message received. I'll get back to you soon." });
});

// Uploaded media. File names are unique, so they can be cached for a year.
app.get("/files/:name", async (c) => {
  const file = await getFile(c.req.param("name"));
  if (!file) return c.json({ error: "File not found" }, 404);
  return c.body(file.data, 200, {
    "Content-Type": file.mime,
    "Cache-Control": "public, max-age=31536000, immutable",
  });
});

export default app;
