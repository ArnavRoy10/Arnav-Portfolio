/**
 * Admin API. Every route below is behind requireAdmin, which validates the
 * session cookie against the sessions table on each request.
 */
import { Hono } from "hono";
import { camel, dbHelpers, parseProject, parseProfile, slugify, snakeKeys, T } from "../db.js";
import { destroyUserSessions, hashPassword, requireAdmin, verifyPassword } from "../auth.js";
import { deleteFile, fileUrl, putFile } from "../files.js";

const app = new Hono();
app.use("*", requireAdmin);

const actor = (c) => c.get("user")?.email || "admin";

/* ------------------------------------------------------------------ helpers */

const insertRow = (table, data) => table.insert(snakeKeys(data));
const updateRow = (table, id, data) => table.update({ id }, snakeKeys(data));

const ENTITIES = {
  skills: {
    table: T.skills,
    required: ["name"],
    fields: { name: "text", category: "text", level: "number", visible: "bool", sortOrder: "number" },
  },
  experience: {
    table: T.experience,
    required: ["organization", "role"],
    fields: {
      organization: "text",
      role: "text",
      startDate: "text",
      endDate: "text",
      current: "bool",
      description: "text",
      sortOrder: "number",
    },
  },
  education: {
    table: T.education,
    required: ["institution"],
    fields: {
      institution: "text",
      qualification: "text",
      startDate: "text",
      endDate: "text",
      description: "text",
      sortOrder: "number",
    },
  },
  certifications: {
    table: T.certifications,
    required: ["title"],
    fields: { title: "text", issuer: "text", date: "text", url: "text", sortOrder: "number" },
  },
};

function normalize(spec, body) {
  const data = {};
  for (const [key, type] of Object.entries(spec.fields)) {
    if (body[key] === undefined) continue;
    let value = body[key];
    if (type === "number") value = Number(value) || 0;
    if (type === "bool") value = value ? 1 : 0;
    if (type === "text") value = String(value ?? "");
    data[key] = value;
  }
  return data;
}

/* ----------------------------------------------------------------- projects */

const PROJECT_TEXT = [
  "title",
  "shortDescription",
  "description",
  "category",
  "status",
  "cover",
  "thumbnail",
  "videoUrl",
  "liveUrl",
  "githubUrl",
  "duration",
  "completedAt",
  "challenges",
  "solutions",
  "seoTitle",
  "seoDescription",
];
const PROJECT_JSON = ["gallery", "tech", "features"];
const PROJECT_FLAGS = ["featured", "visible", "sortOrder"];

async function uniqueSlug(base, excludeId = 0) {
  const root = slugify(base);
  let candidate = root;
  let n = 2;
  while (await T.projects.get({ slug: candidate, id: { $ne: excludeId } })) {
    candidate = `${root}-${n}`;
    n += 1;
  }
  return candidate;
}

function projectPayload(body) {
  const data = {};
  for (const key of PROJECT_TEXT) {
    if (body[key] !== undefined) data[key] = String(body[key] ?? "");
  }
  for (const key of PROJECT_JSON) {
    if (body[key] !== undefined) {
      const value = Array.isArray(body[key])
        ? body[key]
        : String(body[key] || "")
            .split(/\n|,/)
            .map((item) => item.trim())
            .filter(Boolean);
      data[key] = JSON.stringify(value);
    }
  }
  for (const key of PROJECT_FLAGS) {
    if (body[key] !== undefined) data[key] = Number(body[key]) ? 1 : 0;
  }
  return data;
}

const loadProject = async (id) => parseProject(await T.projects.get({ id }));

app.get("/projects", async (c) => {
  const projects = (await T.projects.all()).map(parseProject);
  return c.json({ projects });
});

app.get("/projects/:id", async (c) => {
  const row = await T.projects.get({ id: Number(c.req.param("id")) });
  if (!row) return c.json({ error: "Project not found" }, 404);
  return c.json({ project: parseProject(row) });
});

app.post("/projects", async (c) => {
  const body = await c.req.json();
  const data = projectPayload(body);
  if (!String(data.title || "").trim()) return c.json({ error: "Project name is required." }, 422);

  data.slug = await uniqueSlug(body.slug || data.title);
  data.category = data.category || "Web Development";
  data.status = data.status || "Planning";
  data.sortOrder = data.sortOrder ?? (await T.projects.maxOf("sort_order")) + 1;
  data.createdAt = new Date().toISOString();
  data.updatedAt = data.createdAt;

  const id = await insertRow(T.projects, data);
  await dbHelpers.logActivity(actor(c), "project.created", "project", id);
  return c.json({ project: await loadProject(id) }, 201);
});

app.put("/projects/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await T.projects.get({ id });
  if (!existing) return c.json({ error: "Project not found" }, 404);

  const body = await c.req.json();
  const data = projectPayload(body);
  if (!String(data.title ?? existing.title).trim()) {
    return c.json({ error: "Project name is required." }, 422);
  }
  if (body.slug !== undefined) data.slug = await uniqueSlug(body.slug || data.title || existing.title, id);
  data.updatedAt = new Date().toISOString();

  await updateRow(T.projects, id, data);
  await dbHelpers.logActivity(actor(c), "project.updated", "project", id);
  return c.json({ project: await loadProject(id) });
});

app.patch("/projects/:id/flags", async (c) => {
  const id = Number(c.req.param("id"));
  const existing = await T.projects.get({ id });
  if (!existing) return c.json({ error: "Project not found" }, 404);

  const body = await c.req.json();
  const data = {};
  for (const key of ["visible", "featured"]) {
    if (body[key] !== undefined) data[key] = body[key] ? 1 : 0;
  }
  data.updatedAt = new Date().toISOString();
  await updateRow(T.projects, id, data);
  const action =
    body.visible === undefined ? "project.featured" : body.visible ? "project.published" : "project.unpublished";
  await dbHelpers.logActivity(actor(c), action, "project", id);
  return c.json({ project: await loadProject(id) });
});

app.post("/projects/:id/duplicate", async (c) => {
  const id = Number(c.req.param("id"));
  const row = await T.projects.get({ id });
  if (!row) return c.json({ error: "Project not found" }, 404);

  const now = new Date().toISOString();
  const data = { ...row };
  delete data.id;
  data.title = `${row.title} (copy)`;
  data.slug = await uniqueSlug(`${row.slug}-copy`);
  data.visible = 0;
  data.featured = 0;
  data.sort_order = row.sort_order + 1;
  data.created_at = now;
  data.updated_at = now;

  const newId = await T.projects.insert(data);
  await dbHelpers.logActivity(actor(c), "project.duplicated", "project", newId);
  return c.json({ project: await loadProject(newId) }, 201);
});

app.delete("/projects/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const row = await T.projects.get({ id });
  if (!row) return c.json({ error: "Project not found" }, 404);
  await T.projects.remove({ id });
  await dbHelpers.logActivity(actor(c), "project.deleted", "project", id);
  return c.json({ ok: true });
});

/* ---------------------------------------------------------- profile/settings */

app.get("/profile", async (c) => c.json({ profile: await dbHelpers.getProfile() }));

app.put("/profile", async (c) => {
  const body = await c.req.json();
  const allowed = [
    "name",
    "initials",
    "title",
    "tagline",
    "bio",
    "aboutSecondary",
    "email",
    "location",
    "availability",
    "avatar",
    "resumeUrl",
  ];
  const data = {};
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = String(body[key] ?? "");
  }
  if (body.socials !== undefined) {
    const socials = (Array.isArray(body.socials) ? body.socials : [])
      .map((item) => ({ label: String(item.label || "").trim(), href: String(item.href || "").trim() }))
      .filter((item) => item.label && item.href);
    data.socials = JSON.stringify(socials);
  }
  if (!String(data.name ?? (await dbHelpers.getProfile()).name).trim()) {
    return c.json({ error: "Display name is required." }, 422);
  }
  data.updatedAt = new Date().toISOString();
  await updateRow(T.profile, 1, data);
  await dbHelpers.logActivity(actor(c), "profile.updated", "profile", 1);
  return c.json({ profile: await dbHelpers.getProfile() });
});

app.post("/password", async (c) => {
  const body = await c.req.json();
  const current = String(body.current || "");
  const next = String(body.next || "");
  if (next.length < 8) return c.json({ error: "New password must be at least 8 characters." }, 422);

  const user = await T.adminUsers.get({ id: c.get("user").id });
  if (!(await verifyPassword(current, user.password_hash))) {
    return c.json({ error: "Current password is incorrect." }, 401);
  }
  await T.adminUsers.update({ id: user.id }, { password_hash: await hashPassword(next) });
  await destroyUserSessions(user.id);
  await dbHelpers.logActivity(actor(c), "auth.password.changed", "admin", user.id);
  return c.json({ ok: true, message: "Password updated. Please sign in again." });
});

app.get("/settings", async (c) => {
  const settings = await dbHelpers.getSettings();
  const categories = (await T.skillCategories.all()).map(camel);
  return c.json({ settings, skillCategories: categories });
});

app.put("/settings", async (c) => {
  const body = await c.req.json();
  const allowed = [
    "site_title",
    "site_description",
    "accent",
    "accent_secondary",
    "footer_text",
    "seo_title",
    "seo_description",
    "favicon",
    "theme",
  ];
  for (const key of allowed) {
    if (body[key] !== undefined) await dbHelpers.setSetting(key, String(body[key]));
  }
  if (body.sections !== undefined) await dbHelpers.setSetting("sections", JSON.stringify(body.sections));
  await dbHelpers.logActivity(actor(c), "settings.updated", "settings", "");
  return c.json({ settings: await dbHelpers.getSettings() });
});

/* --------------------------------------------------- skills/experience/etc. */

for (const [name, spec] of Object.entries(ENTITIES)) {
  app.get(`/${name}`, async (c) => {
    const items = (await spec.table.all()).map(camel);
    return c.json({ items });
  });

  app.post(`/${name}`, async (c) => {
    const body = await c.req.json();
    for (const key of spec.required) {
      if (!String(body[key] || "").trim()) {
        return c.json({ error: `${key} is required.` }, 422);
      }
    }
    const data = normalize(spec, body);
    if (data.sortOrder === undefined) data.sortOrder = (await spec.table.maxOf("sort_order")) + 1;
    if (data.visible === undefined && name === "skills") data.visible = 1;
    const id = await insertRow(spec.table, data);
    await dbHelpers.logActivity(actor(c), `${name}.created`, name, id);
    return c.json({ item: camel(await spec.table.get({ id })) }, 201);
  });

  app.put(`/${name}/:id`, async (c) => {
    const id = Number(c.req.param("id"));
    const existing = await spec.table.get({ id });
    if (!existing) return c.json({ error: "Entry not found" }, 404);
    const data = normalize(spec, await c.req.json());
    await updateRow(spec.table, id, data);
    await dbHelpers.logActivity(actor(c), `${name}.updated`, name, id);
    return c.json({ item: camel(await spec.table.get({ id })) });
  });

  app.delete(`/${name}/:id`, async (c) => {
    const id = Number(c.req.param("id"));
    const existing = await spec.table.get({ id });
    if (!existing) return c.json({ error: "Entry not found" }, 404);
    await spec.table.remove({ id });
    await dbHelpers.logActivity(actor(c), `${name}.deleted`, name, id);
    return c.json({ ok: true });
  });
}

app.post("/reorder", async (c) => {
  const { entity, ids } = await c.req.json();
  const tables = {
    projects: T.projects,
    skills: T.skills,
    experience: T.experience,
    education: T.education,
    certifications: T.certifications,
  };
  const table = tables[entity];
  if (!table || !Array.isArray(ids)) return c.json({ error: "Invalid reorder request" }, 422);
  for (const [index, id] of ids.entries()) {
    await table.update({ id: Number(id) }, { sort_order: index });
  }
  await dbHelpers.logActivity(actor(c), `${entity}.reordered`, entity, "");
  return c.json({ ok: true });
});

/* ------------------------------------------------------------------- media */

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];
// A Vercel function rejects request bodies over 4.5 MB, so stay safely under it.
const MAX_BYTES = 4 * 1024 * 1024;

async function recordMedia(info) {
  await T.media.insert(info);
  return info;
}

async function storeFile(file) {
  if (!(file instanceof Blob)) return null;
  if (file.size > MAX_BYTES) {
    throw new Error("File is larger than 4 MB. Resize it, or paste a link to a hosted file instead.");
  }
  const type = file.type || "application/octet-stream";
  const buffer = Buffer.from(await file.arrayBuffer());
  const stamp = Date.now();
  const random = Math.random().toString(36).slice(2, 8);

  if (IMAGE_TYPES.includes(type)) {
    const { default: sharp } = await import("sharp");
    const name = `${stamp}-${random}.webp`;
    const optimized = await sharp(buffer)
      .rotate()
      .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    await putFile(name, optimized, "image/webp");
    return recordMedia({ filename: name, url: fileUrl(name), mime: "image/webp", size: optimized.length });
  }

  if (type === "application/pdf" || VIDEO_TYPES.includes(type)) {
    const ext = type === "application/pdf" ? "pdf" : type === "video/mp4" ? "mp4" : "webm";
    const name = `${stamp}-${random}.${ext}`;
    await putFile(name, buffer, type);
    return recordMedia({ filename: name, url: fileUrl(name), mime: type, size: buffer.length });
  }

  throw new Error("Unsupported file type. Use JPG, PNG, WebP, GIF, MP4, WebM or PDF.");
}

app.get("/media", async (c) => {
  const items = (await T.media.all({}, { sort: { id: -1 } })).map(camel);
  return c.json({ items });
});

app.post("/upload", async (c) => {
  let form;
  try {
    form = await c.req.parseBody({ all: true });
  } catch {
    return c.json({ error: "Invalid upload" }, 400);
  }
  const raw = form.files ?? form.file;
  const files = Array.isArray(raw) ? raw : raw ? [raw] : [];
  if (!files.length) return c.json({ error: "No file received." }, 400);
  if (files.length > 10) return c.json({ error: "Upload up to 10 files at once." }, 400);

  const stored = [];
  const errors = [];
  for (const file of files) {
    try {
      const info = await storeFile(file);
      if (info) stored.push(info);
    } catch (error) {
      errors.push(error.message);
    }
  }
  if (!stored.length) return c.json({ error: errors[0] || "Upload failed." }, 422);
  await dbHelpers.logActivity(actor(c), "media.uploaded", "media", stored.length);
  return c.json({ files: stored, errors });
});

app.delete("/media/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const item = await T.media.get({ id });
  if (!item) return c.json({ error: "File not found" }, 404);
  await deleteFile(item.filename);
  await T.media.remove({ id });
  await dbHelpers.logActivity(actor(c), "media.deleted", "media", id);
  return c.json({ ok: true });
});

/* ---------------------------------------------------------------- messages */

app.get("/messages", async (c) => {
  const status = c.req.query("status") || "inbox";
  const search = (c.req.query("q") || "").toLowerCase();
  let rows = (await T.messages.all({}, { sort: { created_at: -1, id: -1 } })).map(camel);
  if (status === "unread") rows = rows.filter((row) => !row.isRead && !row.archived);
  if (status === "archived") rows = rows.filter((row) => row.archived);
  if (status === "inbox") rows = rows.filter((row) => !row.archived);
  if (search) {
    rows = rows.filter((row) =>
      [row.name, row.email, row.subject, row.message].join(" ").toLowerCase().includes(search),
    );
  }
  const counts = {
    total: await T.messages.count(),
    unread: await T.messages.count({ is_read: 0, archived: 0 }),
    archived: await T.messages.count({ archived: 1 }),
  };
  return c.json({ messages: rows, counts });
});

app.patch("/messages/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json();
  const data = {};
  if (body.isRead !== undefined) data.isRead = body.isRead ? 1 : 0;
  if (body.archived !== undefined) data.archived = body.archived ? 1 : 0;
  await updateRow(T.messages, id, data);
  return c.json({ ok: true });
});

app.delete("/messages/:id", async (c) => {
  await T.messages.remove({ id: Number(c.req.param("id")) });
  return c.json({ ok: true });
});

/* ------------------------------------------------------- dashboard + logs */

app.get("/stats", async (c) => {
  const [
    projects,
    published,
    drafts,
    featured,
    messages,
    unread,
    skills,
    media,
    recentActivity,
    recentMessages,
    profile,
  ] = await Promise.all([
    T.projects.count(),
    T.projects.count({ visible: 1 }),
    T.projects.count({ visible: 0 }),
    T.projects.count({ featured: 1 }),
    T.messages.count(),
    T.messages.count({ is_read: 0, archived: 0 }),
    T.skills.count(),
    T.media.count(),
    T.activity.all({}, { sort: { id: -1 }, limit: 12 }),
    T.messages.all({}, { sort: { id: -1 }, limit: 4 }),
    T.profile.get({ id: 1 }),
  ]);
  return c.json({
    stats: { projects, published, drafts, featured, messages, unread, skills, media },
    recentActivity: recentActivity.map(camel),
    recentMessages: recentMessages.map(camel),
    profile: parseProfile(profile),
  });
});

app.get("/activity", async (c) => {
  const items = (await T.activity.all({}, { sort: { id: -1 }, limit: 60 })).map(camel);
  return c.json({ items });
});

export default app;
