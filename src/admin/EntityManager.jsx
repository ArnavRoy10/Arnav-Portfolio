import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { AdminHeader, Field, Input, Select, Textarea, Toggle, useDialog, useToast } from "./ui.jsx";

/**
 * One reusable CRUD surface for small ordered entities.
 * Handles listing, create/edit forms, visibility, reordering and deletion.
 */
export default function EntityManager({
  entity,
  code,
  title,
  description,
  singular,
  fields,
  columns,
  defaults,
  emptyCopy,
}) {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(defaults);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const toast = useToast();
  const { confirm } = useDialog();

  const load = useCallback(async () => {
    try {
      const data = await api.admin.list(entity);
      setItems(data.items);
    } catch (error) {
      toast.error(error.message);
      setItems([]);
    }
  }, [entity, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const startNew = () => {
    setDraft(defaults);
    setEditing("new");
  };

  const startEdit = (item) => {
    setDraft({ ...defaults, ...item });
    setEditing(item.id);
  };

  const change = (key, type) => (event) => {
    const value = type === "toggle" ? event : event.target.value;
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (editing === "new") {
        await api.admin.create(entity, draft);
        toast.success(`${singular} added.`);
      } else {
        await api.admin.update(entity, editing, draft);
        toast.success(`${singular} updated.`);
      }
      setEditing(null);
      await load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    const ok = await confirm({
      title: `Delete this ${singular.toLowerCase()}?`,
      message: "It will be removed from the public site immediately.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.admin.remove(entity, item.id);
      toast.success(`${singular} deleted.`);
      await load();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const toggle = async (item, key) => {
    try {
      await api.admin.update(entity, item.id, { [key]: item[key] ? 0 : 1 });
      await load();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const move = async (index, direction) => {
    const target = index + direction;
    if (!items || target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    try {
      await api.admin.reorder(entity, next.map((item) => item.id));
    } catch (error) {
      toast.error(error.message);
      load();
    }
  };

  const filtered = useMemo(() => {
    if (!items) return [];
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) =>
      Object.values(item)
        .filter((value) => typeof value === "string")
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [items, search]);

  return (
    <div className="admin-page">
      <AdminHeader
        code={code}
        title={title}
        description={description}
        actions={
          <button type="button" className="btn btn--solid btn--sm" onClick={startNew}>
            Add {singular.toLowerCase()}
          </button>
        }
      />

      {editing !== null ? (
        <form className="panel panel--pad entity-form" onSubmit={save}>
          <div className="admin-section__head">
            <span className="mono dim">{editing === "new" ? `New ${singular.toLowerCase()}` : `Edit ${singular.toLowerCase()}`}</span>
            <button type="button" className="admin-linkBtn" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>

          <div className="form-grid">
            {fields.map((field) => (
              <Field
                key={field.key}
                label={field.label}
                hint={field.hint}
                className={field.wide ? "span-2" : ""}
              >
                {field.type === "textarea" ? (
                  <Textarea
                    rows={field.rows || 3}
                    value={draft[field.key] ?? ""}
                    onChange={change(field.key, "text")}
                    placeholder={field.placeholder}
                  />
                ) : field.type === "select" ? (
                  <Select
                    options={field.options}
                    value={draft[field.key] ?? field.options?.[0]}
                    onChange={change(field.key, "text")}
                  />
                ) : field.type === "toggle" ? (
                  <Toggle
                    checked={Boolean(draft[field.key])}
                    onChange={(value) => setDraft((current) => ({ ...current, [field.key]: value ? 1 : 0 }))}
                    label={field.label}
                  />
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={draft[field.key] ?? ""}
                    onChange={change(field.key, "text")}
                    placeholder={field.placeholder}
                  />
                )}
              </Field>
            ))}
          </div>

          <div className="entity-form__actions">
            <button type="submit" className="btn btn--solid btn--sm" disabled={saving}>
              {saving ? "Saving…" : editing === "new" ? `Add ${singular.toLowerCase()}` : "Save changes"}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="admin-toolbar">
        <div className="admin-toolbar__search">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5 14 14" />
          </svg>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={`Filter ${title.toLowerCase()}…`}
            aria-label={`Filter ${title}`}
          />
        </div>
        <span className="mono dim">{filtered.length} entries</span>
      </div>

      {items === null ? (
        <div className="admin-skeleton" />
      ) : filtered.length ? (
        <div className="admin-tableWrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th style={{ width: 44 }}>#</th>
                {columns.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
                {fields.some((field) => field.key === "visible") ? <th>Visible</th> : null}
                <th className="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const index = items.findIndex((entry) => entry.id === item.id);
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="reorder">
                        <button type="button" onClick={() => move(index, -1)} aria-label="Move up">
                          ↑
                        </button>
                        <span className="mono dim">{String(index + 1).padStart(2, "0")}</span>
                        <button type="button" onClick={() => move(index, 1)} aria-label="Move down">
                          ↓
                        </button>
                      </div>
                    </td>
                    {columns.map((column) => (
                      <td key={column.key} className={column.mono ? "mono dim" : ""}>
                        {column.render ? column.render(item) : item[column.key] || "—"}
                      </td>
                    ))}
                    {fields.some((field) => field.key === "visible") ? (
                      <td>
                        <button
                          type="button"
                          className={`state ${item.visible ? "is-on" : ""}`}
                          onClick={() => toggle(item, "visible")}
                        >
                          <span className="dot" />
                          {item.visible ? "On" : "Off"}
                        </button>
                      </td>
                    ) : null}
                    <td>
                      <div className="row-actions">
                        <button type="button" className="row-action" onClick={() => startEdit(item)}>
                          Edit
                        </button>
                        <button type="button" className="row-action is-danger" onClick={() => remove(item)}>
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
          <h3>Nothing here yet</h3>
          <p className="muted">{emptyCopy || `Add your first ${singular.toLowerCase()}.`}</p>
          <button type="button" className="btn btn--solid btn--sm" onClick={startNew}>
            Add {singular.toLowerCase()}
          </button>
        </div>
      )}
    </div>
  );
}
