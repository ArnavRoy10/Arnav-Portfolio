import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useSite } from "../lib/site-context.jsx";
import { AdminHeader, Field, ImageField, Input, Textarea, uploadFiles, useToast } from "./ui.jsx";

export default function AdminProfile() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const toast = useToast();
  const { reload } = useSite();

  useEffect(() => {
    api.admin
      .profile()
      .then(({ profile }) => setForm(profile))
      .catch((error) => toast.error(error.message));
  }, [toast]);

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event;
    setForm((current) => ({ ...current, [key]: value }));
  };

  const updateSocial = (index, key, value) => {
    const socials = [...form.socials];
    socials[index] = { ...socials[index], [key]: value };
    setForm({ ...form, socials });
  };

  const addSocial = () => setForm({ ...form, socials: [...form.socials, { label: "", href: "" }] });
  const removeSocial = (index) =>
    setForm({ ...form, socials: form.socials.filter((_, i) => i !== index) });

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { profile } = await api.admin.saveProfile(form);
      setForm(profile);
      await reload();
      toast.success("Profile saved. Public pages updated.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const uploadResume = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type !== "application/pdf") {
      toast.error("Resume must be a PDF.");
      return;
    }
    setUploadingResume(true);
    try {
      const [uploaded] = await uploadFiles([file]);
      if (uploaded) {
        setForm((current) => ({ ...current, resumeUrl: uploaded.url }));
        toast.success("Resume uploaded — save the profile to keep it.");
      }
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUploadingResume(false);
      event.target.value = "";
    }
  };

  if (!form) return <div className="admin-skeleton" />;

  return (
    <div className="admin-page">
      <AdminHeader
        code="02"
        title="Profile"
        description="The identity used across the public site, resume and contact page."
        actions={
          <button type="submit" form="profile-form" className="btn btn--solid btn--sm" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
        }
      />

      <form id="profile-form" className="project-form" onSubmit={save}>
        <div className="project-form__main">
          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Identity</span>
              <span className="mono dim">01</span>
            </div>

            <div className="form-grid">
              <Field label="Display name *">
                <Input value={form.name} onChange={set("name")} required />
              </Field>
              <Field label="Initials" hint="Used in the logo mark.">
                <Input value={form.initials} onChange={set("initials")} maxLength={3} />
              </Field>
              <Field label="Professional title" className="span-2">
                <Input value={form.title} onChange={set("title")} placeholder="Vibe Coder · Full-Stack Developer" />
              </Field>
              <Field label="Location">
                <Input value={form.location} onChange={set("location")} />
              </Field>
              <Field label="Availability">
                <Input value={form.availability} onChange={set("availability")} />
              </Field>
              <Field label="Email" className="span-2" hint="Optional — enables mail links and the resume header.">
                <Input type="email" value={form.email} onChange={set("email")} placeholder="you@example.com" />
              </Field>
            </div>

            <Field label="Hero tagline">
              <Textarea rows={2} value={form.tagline} onChange={set("tagline")} />
            </Field>
          </section>

          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Biography</span>
              <span className="mono dim">02</span>
            </div>

            <Field label="Primary bio" hint="Shown as the lead paragraph on the about page and home scene.">
              <Textarea rows={5} value={form.bio} onChange={set("bio")} />
            </Field>
            <Field label="Secondary bio">
              <Textarea rows={4} value={form.aboutSecondary} onChange={set("aboutSecondary")} />
            </Field>
          </section>

          <section className="admin-section panel panel--pad">
            <div className="admin-section__head">
              <span className="mono dim">Social links</span>
              <button type="button" className="admin-linkBtn" onClick={addSocial}>
                + Add link
              </button>
            </div>

            {form.socials.length ? (
              <div className="socials-editor">
                {form.socials.map((social, index) => (
                  <div className="socials-editor__row" key={index}>
                    <Input
                      value={social.label}
                      onChange={(event) => updateSocial(index, "label", event.target.value)}
                      placeholder="GitHub"
                      aria-label={`Social label ${index + 1}`}
                    />
                    <Input
                      value={social.href}
                      onChange={(event) => updateSocial(index, "href", event.target.value)}
                      placeholder="https://github.com/username"
                      aria-label={`Social URL ${index + 1}`}
                    />
                    <button
                      type="button"
                      className="row-action is-danger"
                      onClick={() => removeSocial(index)}
                      aria-label="Remove link"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No links yet. Add GitHub, Instagram, LinkedIn or a personal site.</p>
            )}
          </section>
        </div>

        <aside className="project-form__side">
          <div className="panel panel--pad side-panel">
            <span className="mono dim">Portrait / avatar</span>
            <ImageField label="" value={form.avatar} onChange={set("avatar")} hint="Square images work best." />
          </div>

          <div className="panel panel--pad side-panel">
            <span className="mono dim">Resume PDF</span>
            {form.resumeUrl ? (
              <div className="resume-upload">
                <a href={form.resumeUrl} target="_blank" rel="noreferrer noopener" className="link">
                  View current resume ↗
                </a>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={() => setForm({ ...form, resumeUrl: "" })}
                >
                  Remove
                </button>
              </div>
            ) : (
              <p className="muted">Upload a PDF to enable the download button on /resume.</p>
            )}
            <label className="btn btn--sm btn--ghost">
              {uploadingResume ? "Uploading…" : form.resumeUrl ? "Replace PDF" : "Upload PDF"}
              <input type="file" accept="application/pdf" onChange={uploadResume} hidden />
            </label>
            <span className="mono dim">Max 20 MB · stored in the media library</span>
          </div>

          <div className="panel panel--pad side-panel">
            <span className="mono dim">Live preview</span>
            <div className="profile-preview">
              <span className="profile-preview__avatar">
                {form.avatar ? <img src={form.avatar} alt="" /> : form.initials || "AR"}
              </span>
              <strong>{form.name || "Your name"}</strong>
              <span className="mono dim">{form.title}</span>
              <p>{form.tagline}</p>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
