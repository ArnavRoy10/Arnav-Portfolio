/**
 * Thin fetch wrapper. Same-origin cookies carry the admin session.
 */
export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || null;
  }
}

async function request(path, { method = "GET", body, signal } = {}) {
  const isForm = body instanceof FormData;
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    signal,
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new ApiError(payload?.error || `Request failed (${response.status})`, response.status, payload?.errors);
  }
  return payload;
}

const query = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "" && value !== null) search.set(key, value);
  });
  const string = search.toString();
  return string ? `?${string}` : "";
};

export const api = {
  site: () => request("/api/site"),
  projects: (params) => request(`/api/projects${query(params)}`),
  project: (slug) => request(`/api/projects/${encodeURIComponent(slug)}`),
  contact: (body) => request("/api/contact", { method: "POST", body }),

  session: () => request("/api/session"),
  login: (body) => request("/api/auth/login", { method: "POST", body }),
  logout: () => request("/api/auth/logout", { method: "POST" }),

  admin: {
    stats: () => request("/api/admin/stats"),
    activity: () => request("/api/admin/activity"),

    projects: () => request("/api/admin/projects"),
    project: (id) => request(`/api/admin/projects/${id}`),
    createProject: (body) => request("/api/admin/projects", { method: "POST", body }),
    updateProject: (id, body) => request(`/api/admin/projects/${id}`, { method: "PUT", body }),
    flagProject: (id, body) => request(`/api/admin/projects/${id}/flags`, { method: "PATCH", body }),
    duplicateProject: (id) => request(`/api/admin/projects/${id}/duplicate`, { method: "POST" }),
    deleteProject: (id) => request(`/api/admin/projects/${id}`, { method: "DELETE" }),

    profile: () => request("/api/admin/profile"),
    saveProfile: (body) => request("/api/admin/profile", { method: "PUT", body }),
    changePassword: (body) => request("/api/admin/password", { method: "POST", body }),

    settings: () => request("/api/admin/settings"),
    saveSettings: (body) => request("/api/admin/settings", { method: "PUT", body }),

    list: (entity) => request(`/api/admin/${entity}`),
    create: (entity, body) => request(`/api/admin/${entity}`, { method: "POST", body }),
    update: (entity, id, body) => request(`/api/admin/${entity}/${id}`, { method: "PUT", body }),
    remove: (entity, id) => request(`/api/admin/${entity}/${id}`, { method: "DELETE" }),
    reorder: (entity, ids) => request("/api/admin/reorder", { method: "POST", body: { entity, ids } }),

    media: () => request("/api/admin/media"),
    upload: (formData) => request("/api/admin/upload", { method: "POST", body: formData }),
    deleteMedia: (id) => request(`/api/admin/media/${id}`, { method: "DELETE" }),

    messages: (params) => request(`/api/admin/messages${query(params)}`),
    updateMessage: (id, body) => request(`/api/admin/messages/${id}`, { method: "PATCH", body }),
    deleteMessage: (id) => request(`/api/admin/messages/${id}`, { method: "DELETE" }),
  },
};
