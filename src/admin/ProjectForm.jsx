import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api.js";
import { AdminHeader, Field, GalleryField, ImageField, Input, Select, Textarea, Toggle, useDialog, useToast } from "./ui.jsx";

const CATEGORIES = [
  "Web Development",
  "Full-Stack Development",
  "SaaS",
  "AI Projects",
  "UI/UX",
  "Experiments",
  "Other",
];
const STATUSES = ["Planning", "In Development", "Completed", "Archived"];

const EMPTY = {
  title: "",
  slug: "",
  shortDescription: "",
  description: "",
  category: "Web Development",
  status: "Planning",
  cover: "",
  thumbnail: "",
  gallery: [],
  videoUrl: "",
  liveUrl: "",
  githubUrl: "",
  duration: "",
  completedAt: "",
  challenges: "",
  solutions: "",
  featured: 0,
  visible: 0,
  seoTitle: "",
  seoDescription: "",
};

const slugify = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export default function ProjectForm() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const { confirm } = useDialog();

  const [form, setForm] = useState(EMPTY);
  const [techText, setTechText] = useState("");
  const [featuresText, setFeaturesText] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState("");

  const loadProject = (project) => {
    setForm({ ...EMPTY, ...project, gallery: project.gallery || [] });
    setTechText((project.tech || []).join(", "));
    setFeaturesText((project.features || []).join("\n"));
  };

  useEffect(() => {
    if (isNew) {
      loadProject(EMPTY);
      setSlugTouched(false);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    api.admin
      .project(id)
      .then(({ project }) => {
        if (!active) return;
        loadProject(project);
        setSlugTouched(true);
      })
      .catch((error) => {
        toast.error(error.message);
        navigate("/admin/projects", { replace: true });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isNew, navigate, toast]);

  const update = (key, value) => {
    if (key === "slug") setSlugTouched(true);
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(value);
      return next;
    });
  };

  const set = (key) => (event) => update(key, event.target.value);

  const payload = useMemo(
    () => ({
      ...form,
      title: form.title.trim(),
      slug: form.slug.trim() || slugify(form.title),
      completedAt: form.completedAt ? form.completedAt.slice(0, 10) : "",
      tech: techText
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      features: featuresText
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
    }),
    [form, techText, featuresText],
  );

  const save = async (mode) => {
    if (!form.title.trim()) {
      toast.error("Project name is required.");
      return;
    }
    setSaving(mode);
    try {
      const body =
        mode === "publish"
          ? { ...payload, visible: 1 }
          : mode === "draft"
            ? { ...payload, visible: 0 }
            : payload;

      const result = isNew
        ? await api.admin.createProject(body)
        : await api.admin.updateProject(id, body);

      const project = result.project;
      toast.success(
        mode === "publish"
          ? `“${project.title}” is live on the site.`
          : mode === "draft"
            ? `“${project.title}” saved as a draft.`
            : "Project saved.",
      );

      if (isNew) {
        navigate(`/admin/projects/${project.id}/edit`, { replace: true });
      } else {
        loadProject(project);
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving("");
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Delete “${form.title}”?`,
      message: "This cannot be undone. The project disappears from the admin list and the public site.",
      confirmLabel: "Delete project",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.admin.deleteProject(id);
      toast.success("Project deleted.");
      navigate("/admin/projects");
    } catch (error) {
      toast.error(error.message);
    }
  };

  const duplicate = async () => {
    if (isNew) return;
    try {
      const result = await api.admin.duplicateProject(id);
      toast.success("Duplicate created as a draft.");
      navigate(`/admin/projects/${result.project.id}/edit`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const preview = () => {
    if (!form.visible) {
      toast.error("Publish the project first — drafts are private.");
      return;
    }
    window.open(`/projects/${form.slug}`, "_blank", "noopener");
  };

  if (loading) return <div className="admin-skeleton" />;

  return (
    <div className="admin-page">
      <AdminHeader
        code="01"
        title={isNew ? "New project" : "Edit project"}
        description={
          form.visible
            ? "This project is published and visible on the public site."
            : "This project is a draft. Visitors cannot see it."
        }
        actions={
          <>
            <Link to="/admin/projects" className="btn btn--ghost btn--sm">
              Back to list
            </Link>
            <button type="button" className="btn btn--ghost btn--sm" onClick={preview}>
              Preview
            </button>
            <button
              type="button"
              className="btn btn--solid btn--sm"
              onClick={() => save(form.visible ? "save" : "draft")}
              disabled={Boolean(saving)}
            >
              {saving ? "Saving…" : form.visible ? "Save & publish" : "Save draft"}
            </button>
          </>
        }
      />

      <form className="project-form" onSubmit={(event) => event.preventDefault()}>
        <div className="project-form__main">
          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Identity</span>
              <span className="mono dim">01</span>
            </div>

            <div className="form-grid">
              <Field label="Project name *">
                <Input value={form.title} onChange={set("title")} placeholder="ClassPilotHub" required />
              </Field>

              <Field label="URL slug" hint={`Public URL: /projects/${form.slug || "your-project"}`}>
                <Input value={form.slug} onChange={set("slug")} placeholder="classpilothub" />
              </Field>
            </div>

            <Field label="Short description" hint="One line used on cards and search results.">
              <Textarea
                rows={2}
                value={form.shortDescription}
                onChange={set("shortDescription")}
                placeholder="An all-in-one coaching management and tutor discovery platform."
              />
            </Field>

            <Field label="Full description" hint="The overview shown on the project page.">
              <Textarea
                rows={6}
                value={form.description}
                onChange={set("description")}
                placeholder="What the product is, who it's for, and what you built."
              />
            </Field>
          </section>

          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Story</span>
              <span className="mono dim">02</span>
            </div>

            <div className="form-grid">
              <Field label="Challenges" hint="What was hard about building it.">
                <Textarea rows={5} value={form.challenges} onChange={set("challenges")} />
              </Field>
              <Field label="Solutions" hint="How you solved those problems.">
                <Textarea rows={5} value={form.solutions} onChange={set("solutions")} />
              </Field>
            </div>

            <Field label="Key features" hint="One feature per line.">
              <Textarea
                rows={5}
                value={featuresText}
                onChange={(event) => setFeaturesText(event.target.value)}
                placeholder={"Student & teacher management\nAttendance tracking\nFee collection"}
              />
            </Field>
          </section>

          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Media</span>
              <span className="mono dim">03</span>
            </div>

            <div className="form-grid">
              <ImageField label="Cover image" value={form.cover} onChange={(value) => update("cover", value)} />
              <ImageField
                label="Thumbnail"
                hint="Falls back to the cover when empty."
                value={form.thumbnail}
                onChange={(value) => update("thumbnail", value)}
              />
            </div>

            <GalleryField images={form.gallery} onChange={(images) => update("gallery", images)} />

            <Field label="Video preview URL" hint="YouTube, Vimeo or an MP4/WebM link from the media library.">
              <Input value={form.videoUrl} onChange={set("videoUrl")} placeholder="https://youtube.com/watch?v=…" />
            </Field>
          </section>

          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Links & classification</span>
              <span className="mono dim">04</span>
            </div>

            <div className="form-grid">
              <Field label="Live website URL">
                <Input value={form.liveUrl} onChange={set("liveUrl")} placeholder="https://classpilothub.me" />
              </Field>
              <Field label="GitHub repository URL">
                <Input value={form.githubUrl} onChange={set("githubUrl")} placeholder="https://github.com/…" />
              </Field>
              <Field label="Category">
                <Select options={CATEGORIES} value={form.category} onChange={set("category")} />
              </Field>
              <Field label="Status">
                <Select options={STATUSES} value={form.status} onChange={set("status")} />
              </Field>
              <Field label="Development duration" hint="e.g. 6 weeks">
                <Input value={form.duration} onChange={set("duration")} />
              </Field>
              <Field label="Completion date">
                <Input type="date" value={(form.completedAt || "").slice(0, 10)} onChange={set("completedAt")} />
              </Field>
            </div>

            <Field label="Technology stack" hint="Comma separated — shown as tags.">
              <Input
                value={techText}
                onChange={(event) => setTechText(event.target.value)}
                placeholder="Next.js, TypeScript, PostgreSQL, Tailwind"
              />
            </Field>
          </section>

          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">SEO</span>
              <span className="mono dim">05</span>
            </div>

            <Field label="SEO title" hint="Falls back to the project name.">
              <Input value={form.seoTitle} onChange={set("seoTitle")} placeholder={`${form.title || "Project"} — Arnav Roy`} />
            </Field>
            <Field label="SEO description">
              <Textarea rows={2} value={form.seoDescription} onChange={set("seoDescription")} />
            </Field>
          </section>
        </div>

        <aside className="project-form__side">
          <div className="panel panel--pad side-panel">
            <span className="mono dim">Publishing</span>

            <Toggle
              checked={Boolean(form.visible)}
              onChange={(value) => update("visible", value ? 1 : 0)}
              label={form.visible ? "Published — live on site" : "Draft — hidden from site"}
            />
            <Toggle
              checked={Boolean(form.featured)}
              onChange={(value) => update("featured", value ? 1 : 0)}
              label="Featured project"
            />

            <div className="side-panel__stack">
              <button
                type="button"
                className="btn btn--solid btn--sm"
                onClick={() => save("save")}
                disabled={Boolean(saving)}
              >
                {saving === "save" ? "Saving…" : "Save changes"}
              </button>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => save(form.visible ? "draft" : "publish")}
                disabled={Boolean(saving)}
              >
                {form.visible ? "Unpublish (save draft)" : "Publish now"}
              </button>
              {!isNew ? (
                <>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={duplicate}>
                    Duplicate project
                  </button>
                  <button type="button" className="btn btn--sm btn--danger" onClick={remove}>
                    Delete project
                  </button>
                </>
              ) : null}
            </div>
          </div>

          <div className="panel panel--pad side-panel">
            <span className="mono dim">Preview card</span>
            <div className="preview-card">
              <div className="preview-card__media">
                {form.cover || form.thumbnail ? (
                  <img src={form.cover || form.thumbnail} alt="" />
                ) : (
                  <span>{form.title || "Untitled"}</span>
                )}
              </div>
              <span className="mono dim">{form.category}</span>
              <strong>{form.title || "Untitled project"}</strong>
              <p>{form.shortDescription || "Short description appears here."}</p>
            </div>
          </div>

          <div className="panel panel--pad side-panel">
            <span className="mono dim">Checklist</span>
            <ul className="checklist">
              {[
                ["Name", Boolean(form.title)],
                ["Slug", Boolean(form.slug)],
                ["Short description", Boolean(form.shortDescription)],
                ["Overview", Boolean(form.description)],
                ["Cover image", Boolean(form.cover)],
                ["Stack", Boolean(techText.trim())],
              ].map(([label, done]) => (
                <li key={label} className={done ? "is-done" : ""}>
                  <span className="mono">{done ? "✓" : "○"}</span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>
    </div>
  );
}
