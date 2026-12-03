/**
 * MongoDB access (Atlas). Documents keep the same shape the SQL rows had
 * (snake_case fields, numeric ids, JSON text for lists, 0/1 flags), so the API
 * and the React app see exactly the same data as before.
 *
 * Serverless note: the client is cached on globalThis so a warm instance reuses
 * its connection instead of opening a new one on every request.
 */
import { MongoClient } from "mongodb";

const GLOBAL_KEY = "__portfolioMongo";

export async function getDb() {
  const cache = (globalThis[GLOBAL_KEY] ??= {});
  if (!cache.promise) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set. Add your MongoDB Atlas connection string.");
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
    });
    cache.client = client;
    cache.promise = client
      .connect()
      .then(() => client.db(process.env.MONGODB_DB || undefined))
      .catch((error) => {
        // Let the next request try again instead of caching the failure.
        cache.promise = null;
        throw error;
      });
  }
  return cache.promise;
}

export async function closeDb() {
  const cache = globalThis[GLOBAL_KEY];
  if (cache?.client) await cache.client.close();
  globalThis[GLOBAL_KEY] = undefined;
}

export const collection = async (name) => (await getDb()).collection(name);

/* --------------------------------------------------------------------- rows */

const stamp = () => new Date().toISOString().slice(0, 19).replace("T", " ");

/** Values a new document gets when the caller leaves a field out. */
const DEFAULTS = {
  admin_users: () => ({ created_at: stamp() }),
  projects: () => ({
    short_description: "",
    description: "",
    category: "Web Development",
    status: "Planning",
    cover: "",
    thumbnail: "",
    gallery: "[]",
    video_url: "",
    live_url: "",
    github_url: "",
    tech: "[]",
    features: "[]",
    duration: "",
    completed_at: "",
    challenges: "",
    solutions: "",
    featured: 0,
    visible: 0,
    seo_title: "",
    seo_description: "",
    sort_order: 0,
    created_at: stamp(),
    updated_at: stamp(),
  }),
  skill_categories: () => ({ sort_order: 0 }),
  skills: () => ({ category: "Other", level: 3, visible: 1, sort_order: 0, created_at: stamp() }),
  experience: () => ({
    start_date: "",
    end_date: "",
    current: 0,
    description: "",
    sort_order: 0,
    created_at: stamp(),
  }),
  education: () => ({ qualification: "", start_date: "", end_date: "", description: "", sort_order: 0, created_at: stamp() }),
  certifications: () => ({ issuer: "", date: "", url: "", sort_order: 0, created_at: stamp() }),
  messages: () => ({ subject: "", is_read: 0, archived: 0, created_at: stamp() }),
  media: () => ({ mime: "", size: 0, created_at: stamp() }),
  activity: () => ({ actor: "admin", entity: "", entity_id: "", created_at: stamp() }),
};

/** `id` is stored as Mongo's _id so it stays a unique number. */
const mapKeys = (object = {}) =>
  Object.fromEntries(Object.entries(object).map(([key, value]) => [key === "id" ? "_id" : key, value]));

const toRow = (doc) => {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id, ...rest };
};

async function nextId(name) {
  const counters = await collection("counters");
  const result = await counters.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  // Older drivers wrap the document in { value }.
  const doc = result && "seq" in result ? result : result?.value;
  return doc.seq;
}

/**
 * A small table-like API over one collection.
 *   all(filter, { sort, limit })   → rows
 *   get(filter)                    → row | null
 *   insert(data)                   → new id
 *   update(filter, data)           → void
 *   remove(filter)                 → void
 *   count(filter)                  → number
 *   maxOf(field)                   → highest value, or -1 when empty
 * Filters and sorts may use `id`.
 */
export function table(name) {
  const col = () => collection(name);
  return {
    async all(filter = {}, { sort = { sort_order: 1, id: 1 }, limit = 0 } = {}) {
      let cursor = (await col()).find(mapKeys(filter)).sort(mapKeys(sort));
      if (limit) cursor = cursor.limit(limit);
      return (await cursor.toArray()).map(toRow);
    },
    async get(filter) {
      return toRow(await (await col()).findOne(mapKeys(filter)));
    },
    async insert(data, explicitId) {
      const id = explicitId ?? (await nextId(name));
      const defaults = DEFAULTS[name]?.() ?? {};
      await (await col()).insertOne({ _id: id, ...defaults, ...data });
      return id;
    },
    async update(filter, data) {
      if (!Object.keys(data).length) return;
      await (await col()).updateOne(mapKeys(filter), { $set: data });
    },
    async remove(filter) {
      await (await col()).deleteMany(mapKeys(filter));
    },
    async count(filter = {}) {
      return (await col()).countDocuments(mapKeys(filter));
    },
    async maxOf(field) {
      const [top] = await (await col()).find({}).sort({ [field]: -1 }).limit(1).toArray();
      return top && typeof top[field] === "number" ? top[field] : -1;
    },
  };
}

export const T = {
  adminUsers: table("admin_users"),
  profile: table("profile"),
  projects: table("projects"),
  skillCategories: table("skill_categories"),
  skills: table("skills"),
  experience: table("experience"),
  education: table("education"),
  certifications: table("certifications"),
  messages: table("messages"),
  media: table("media"),
  activity: table("activity"),
};

/* ------------------------------------------------------------------ helpers */

export const camel = (row) => {
  if (!row) return row;
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    out[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())] = value;
  }
  return out;
};

export const toSnake = (key) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

export const snakeKeys = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [toSnake(key), value]));

export function parseProject(row) {
  if (!row) return null;
  const project = camel(row);
  for (const key of ["tech", "features", "gallery"]) {
    try {
      project[key] = JSON.parse(row[key] || "[]");
    } catch {
      project[key] = [];
    }
  }
  return project;
}

export function parseProfile(row) {
  if (!row) return null;
  const profile = camel(row);
  try {
    profile.socials = JSON.parse(profile.socials || "[]");
  } catch {
    profile.socials = [];
  }
  return profile;
}

export function slugify(value) {
  return (
    String(value || "")
      .toLowerCase()
      .trim()
      .replace(/['"]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "project"
  );
}

export const dbHelpers = {
  getProfile: async () => parseProfile(await T.profile.get({ id: 1 })),
  getSettings: async () => {
    const docs = await (await collection("settings")).find({}).toArray();
    const settings = Object.fromEntries(docs.map((doc) => [doc._id, doc.value]));
    try {
      settings.sections = JSON.parse(settings.sections || "{}");
    } catch {
      settings.sections = {};
    }
    return settings;
  },
  setSetting: async (key, value) =>
    (await collection("settings")).updateOne({ _id: key }, { $set: { value } }, { upsert: true }),
  logActivity: (actor, action, entity = "", entityId = "") =>
    T.activity.insert({ actor, action, entity, entity_id: String(entityId) }),
};

/**
 * Fixed-window rate limit shared by every serverless instance. The window is
 * reset first if it has expired, then the counter is incremented atomically.
 */
export async function rateLimit(key, limit, windowMs) {
  const col = await collection("rate_limits");
  const now = new Date();
  await col.updateOne({ _id: key, window_start: { $lt: new Date(now.getTime() - windowMs) } }, { $set: { window_start: now, count: 0 } });

  const bump = () =>
    col.findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 }, $setOnInsert: { window_start: now } },
      { upsert: true, returnDocument: "after" },
    );
  let result;
  try {
    result = await bump();
  } catch (error) {
    // Two first requests can race to create the document; the loser retries.
    if (error?.code !== 11000) throw error;
    result = await bump();
  }
  const doc = result && "count" in result ? result : result?.value;
  if (doc.count <= limit) return { ok: true };
  const retryAfter = Math.max(1, Math.ceil((new Date(doc.window_start).getTime() + windowMs - Date.now()) / 1000));
  return { ok: false, retryAfter };
}

export async function resetRateLimit(key) {
  await (await collection("rate_limits")).deleteOne({ _id: key });
}

/** Indexes. Safe to run repeatedly; called by `npm run db:setup`. */
export async function ensureIndexes() {
  const db = await getDb();
  await db.collection("admin_users").createIndex({ email: 1 }, { unique: true });
  await db.collection("projects").createIndex({ slug: 1 }, { unique: true });
  await db.collection("projects").createIndex({ visible: 1, featured: -1, sort_order: 1 });
  await db.collection("skill_categories").createIndex({ name: 1 }, { unique: true });
  await db.collection("messages").createIndex({ archived: 1, is_read: 1 });
  // Expired sessions and old rate-limit windows delete themselves.
  await db.collection("sessions").createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 });
  await db.collection("rate_limits").createIndex({ window_start: 1 }, { expireAfterSeconds: 86400 });
}
