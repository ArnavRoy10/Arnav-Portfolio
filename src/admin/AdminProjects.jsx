import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { relativeTime } from "../lib/format.js";
import { AdminHeader, StatusBadge, useDialog, useToast } from "./ui.jsx";

const STATUSES = ["All", "Planning", "In Development", "Completed", "Archived"];
const VISIBILITY = ["All", "Published", "Drafts"];

export default function AdminProjects() {
  const [params, setParams] = useSearchParams();
  const [projects, setProjects] = useState(null);
  const [search, setSearch] = useState(params.get("q") || "");
  const [status, setStatus] = useState("All");
  const [visibility, setVisibility] = useState("All");
  const [busy, setBusy] = useState(0);
  const toast = useToast();
  const { confirm } = useDialog();

  const load = useCallback(async () => {
    try {
      const data = await api.admin.projects();
      setProjects(data.projects);
    } catch (error) {
      toast.error(error.message);
      setProjects([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setSearch(params.get("q") || "");
  }, [params]);

  const filtered = useMemo(() => {
    if (!projects) return [];
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      if (query && ![project.title, project.slug, project.category].join(" ").toLowerCase().includes(query)) {
        return false;
      }
      if (status !== "All" && project.status !== status) return false;
      if (visibility === "Published" && !project.visible) return false;
      if (visibility === "Drafts" && project.visible) return false;
      return true;
    });
  }, [projects, search, status, visibility]);

  const mutate = async (id, action) => {
    setBusy(id);
    try {
      await action();
      await load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setBusy(0);
    }
  };

  const toggleVisible = (project) =>
    mutate(project.id, async () => {
      await api.admin.flagProject(project.id, { visible: !project.visible });
      toast.success(project.visible ? `“${project.title}” unpublished.` : `“${project.title}” published.`);
    });

  const toggleFeatured = (project) =>
    mutate(project.id, async () => {
      await api.admin.flagProject(project.id, { featured: !project.featured });
      toast.success(project.featured ? "Removed from featured." : "Marked as featured.");
    });

  const duplicate = (project) =>
    mutate(project.id, async () => {
      const result = await api.admin.duplicateProject(project.id);
      toast.success(`Duplicated as “${result.project.title}”.`);
    });

  const remove = async (project) => {
    const ok = await confirm({
      title: `Delete “${project.title}”?`,
      message: "This permanently removes the project and its gallery references. Uploaded images stay in the media library.",
      confirmLabel: "Delete project",
      danger: true,
    });
    if (!ok) return;
    mutate(project.id, async () => {
      await api.admin.deleteProject(project.id);
      toast.success("Project deleted.");
    });
  };

  const reorder = async (index, direction) => {
    if (!projects) return;
    const target = index + direction;
    if (target < 0 || target >= projects.length) return;
    const next = [...projects];
    [next[index], next[target]] = [next[target], next[index]];
    setProjects(next);
    try {
      await api.admin.reorder("projects", next.map((project) => project.id));
    } catch (error) {
      toast.error(error.message);
      load();
    }
  };

  return (
    <div className="admin-page">
      <AdminHeader
        code="01"
        title="Projects"
        description="Create, publish, feature and reorder case files. Drafts are invisible to visitors."
        actions={
          <Link to="/admin/projects/new" className="btn btn--solid btn--sm">
            New project
          </Link>
        }
      />

      <div className="admin-toolbar">
        <div className="admin-toolbar__search">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5 14 14" />
          </svg>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter by name, slug or category"
            aria-label="Filter projects"
          />
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                params.delete("q");
                setParams(params, { replace: true });
              }}
              aria-label="Clear search"
            >
              ×
            </button>
          ) : null}
        </div>

        <div className="admin-toolbar__group">
          <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
            {STATUSES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            value={visibility}
            onChange={(event) => setVisibility(event.target.value)}
            aria-label="Filter by visibility"
          >
            {VISIBILITY.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      </div>

      {projects === null ? (
        <div className="admin-skeleton" />
      ) : filtered.length ? (
        <div className="admin-tableWrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 44 }}>#</th>
                <th>Project</th>
                <th>Category</th>
                <th>Status</th>
                <th>Visibility</th>
                <th>Updated</th>
                <th className="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((project) => {
                const realIndex = projects.findIndex((item) => item.id === project.id);
                return (
                  <tr key={project.id} className={busy === project.id ? "is-busy" : ""}>
                    <td>
                      <div className="reorder">
                        <button type="button" onClick={() => reorder(realIndex, -1)} aria-label="Move up">
                          ↑
                        </button>
                        <span className="mono dim">{String(realIndex + 1).padStart(2, "0")}</span>
                        <button type="button" onClick={() => reorder(realIndex, 1)} aria-label="Move down">
                          ↓
                        </button>
                      </div>
                    </td>
                    <td>
                      <Link to={`/admin/projects/${project.id}/edit`} className="admin-table__title">
                        <span className="admin-table__thumb">
                          {project.cover || project.thumbnail ? (
                            <img src={project.cover || project.thumbnail} alt="" />
                          ) : (
                            <i>{project.title.slice(0, 1)}</i>
                          )}
                        </span>
                        <span>
                          <strong>{project.title}</strong>
                          <span className="mono dim">/{project.slug}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="mono dim">{project.category}</td>
                    <td>
                      <StatusBadge status={project.status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`state ${project.visible ? "is-on" : ""}`}
                        onClick={() => toggleVisible(project)}
                        title={project.visible ? "Unpublish" : "Publish"}
                      >
                        <span className="dot" />
                        {project.visible ? "Published" : "Draft"}
                      </button>
                    </td>
                    <td className="mono dim">{relativeTime(project.updatedAt)}</td>
                    <td>
                      <div className="row-actions">
                        <Link to={`/admin/projects/${project.id}/edit`} className="row-action" title="Edit">
                          Edit
                        </Link>
                        <button
                          type="button"
                          className={`row-action ${project.featured ? "is-on" : ""}`}
                          onClick={() => toggleFeatured(project)}
                          title={project.featured ? "Unfeature" : "Feature"}
                        >
                          {project.featured ? "★" : "☆"}
                        </button>
                        <button type="button" className="row-action" onClick={() => duplicate(project)} title="Duplicate">
                          ⧉
                        </button>
                        {project.visible ? (
                          <a
                            href={`/projects/${project.slug}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="row-action"
                            title="Preview"
                          >
                            ↗
                          </a>
                        ) : null}
                        <button type="button" className="row-action is-danger" onClick={() => remove(project)} title="Delete">
                          ×
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="admin-empty panel panel--pad">
          <h3>No projects match</h3>
          <p className="muted">
            {projects.length ? "Adjust the filters or clear the search." : "Create your first case file."}
          </p>
          <Link to="/admin/projects/new" className="btn btn--solid btn--sm">
            New project
          </Link>
        </div>
      )}
    </div>
  );
}
