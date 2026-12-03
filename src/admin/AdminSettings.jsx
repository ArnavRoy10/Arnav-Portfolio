import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useSite } from "../lib/site-context.jsx";
import { AdminHeader, Field, ImageField, Input, Textarea, Toggle, useToast } from "./ui.jsx";

const SECTION_LABELS = [
  ["about", "About scene & page"],
  ["skills", "Skills scene & page"],
  ["projects", "Projects scene & gallery"],
  ["experience", "Journey timeline"],
  ["contact", "Contact scene & form"],
];

export default function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
  const [changing, setChanging] = useState(false);
  const toast = useToast();
  const { reload } = useSite();

  useEffect(() => {
    api.admin
      .settings()
      .then(({ settings: values }) => setSettings(values))
      .catch((error) => toast.error(error.message));
  }, [toast]);

  const set = (key) => (event) => {
    const value = event?.target ? event.target.value : event;
    setSettings((current) => ({ ...current, [key]: value }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { settings: saved } = await api.admin.saveSettings(settings);
      setSettings(saved);
      await reload();
      toast.success("Settings saved. The public site picks them up immediately.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    if (password.next !== password.confirm) {
      toast.error("New passwords do not match.");
      return;
    }
    setChanging(true);
    try {
      await api.admin.changePassword({ current: password.current, next: password.next });
      toast.success("Password changed. Sign in again with the new password.");
      setPassword({ current: "", next: "", confirm: "" });
      setTimeout(() => {
        window.location.href = "/admin/login";
      }, 1200);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setChanging(false);
    }
  };

  if (!settings) return <div className="admin-skeleton" />;

  const sections = settings.sections || {};

  return (
    <div className="admin-page">
      <AdminHeader
        code="08"
        title="Website settings"
        description="Global metadata, accents, section visibility and account security."
        actions={
          <button type="submit" form="settings-form" className="btn btn--solid btn--sm" disabled={saving}>
            {saving ? "Saving…" : "Save settings"}
          </button>
        }
      />

      <form id="settings-form" className="settings-grid" onSubmit={save}>
        <section className="admin-section panel panel--pad">
          <div className="admin-section__head">
            <span className="mono dim">Metadata</span>
            <span className="mono dim">01</span>
          </div>

          <Field label="Website title">
            <Input value={settings.site_title || ""} onChange={set("site_title")} />
          </Field>
          <Field label="Website description">
            <Textarea rows={2} value={settings.site_description || ""} onChange={set("site_description")} />
          </Field>
          <Field label="SEO title">
            <Input value={settings.seo_title || ""} onChange={set("seo_title")} />
          </Field>
          <Field label="SEO description">
            <Textarea rows={2} value={settings.seo_description || ""} onChange={set("seo_description")} />
          </Field>
          <Field label="Footer text">
            <Input value={settings.footer_text || ""} onChange={set("footer_text")} />
          </Field>

          <ImageField
            label="Favicon"
            hint="Square PNG or WebP. Leave empty for the built-in mark."
            value={settings.favicon || ""}
            onChange={set("favicon")}
          />
        </section>

        <section className="admin-section panel panel--pad">
          <div className="admin-section__head">
            <span className="mono dim">Appearance</span>
            <span className="mono dim">02</span>
          </div>

          <div className="form-grid">
            <Field label="Accent colour">
              <div className="color-field">
                <input type="color" value={settings.accent || "#35e6ff"} onChange={set("accent")} />
                <Input value={settings.accent || ""} onChange={set("accent")} />
              </div>
            </Field>
            <Field label="Secondary accent">
              <div className="color-field">
                <input
                  type="color"
                  value={settings.accent_secondary || "#2b6bff"}
                  onChange={set("accent_secondary")}
                />
                <Input value={settings.accent_secondary || ""} onChange={set("accent_secondary")} />
              </div>
            </Field>
          </div>

          <div className="admin-section__head admin-section__head--sub">
            <span className="mono dim">Visible sections</span>
          </div>

          <div className="toggle-list">
            {SECTION_LABELS.map(([key, label]) => (
              <Toggle
                key={key}
                checked={sections[key] !== false}
                onChange={(value) =>
                  setSettings((current) => ({
                    ...current,
                    sections: { ...current.sections, [key]: value },
                  }))
                }
                label={label}
              />
            ))}
          </div>
          <p className="mono dim">
            Disabled sections disappear from the navigation and the home scroll journey.
          </p>
        </section>
      </form>

      <section className="admin-section panel panel--pad">
        <div className="admin-section__head">
          <span className="mono dim">Security</span>
          <span className="mono dim">03</span>
        </div>

        <form className="form-grid" onSubmit={changePassword}>
          <Field label="Current password">
            <Input
              type="password"
              autoComplete="current-password"
              value={password.current}
              onChange={(event) => setPassword({ ...password, current: event.target.value })}
              required
            />
          </Field>
          <Field label="New password" hint="Minimum 8 characters.">
            <Input
              type="password"
              autoComplete="new-password"
              value={password.next}
              onChange={(event) => setPassword({ ...password, next: event.target.value })}
              required
            />
          </Field>
          <Field label="Confirm new password">
            <Input
              type="password"
              autoComplete="new-password"
              value={password.confirm}
              onChange={(event) => setPassword({ ...password, confirm: event.target.value })}
              required
            />
          </Field>
          <div className="span-2">
            <button type="submit" className="btn btn--ghost btn--sm" disabled={changing}>
              {changing ? "Updating…" : "Change password"}
            </button>
            <p className="mono dim">Changing the password signs out every active session.</p>
          </div>
        </form>
      </section>
    </div>
  );
}
