/**
 * Uploaded media is stored in MongoDB (collection "files") and served from
 * /api/files/:name, because a Vercel function has no disk that survives between
 * requests. Uploads are capped at 4 MB, far below Mongo's 16 MB document limit.
 */
import { Binary } from "mongodb";
import { collection } from "./db.js";

export const fileUrl = (name) => `/api/files/${encodeURIComponent(name)}`;

export async function putFile(name, buffer, mime) {
  await (await collection("files")).insertOne({
    _id: name,
    data: new Binary(buffer),
    mime,
    size: buffer.length,
    created_at: new Date(),
  });
}

/** `{ data: Uint8Array, mime }` or null. */
export async function getFile(name) {
  const doc = await (await collection("files")).findOne({ _id: name });
  if (!doc) return null;
  return { data: doc.data.buffer, mime: doc.mime };
}

export async function deleteFile(name) {
  await (await collection("files")).deleteOne({ _id: name });
}
