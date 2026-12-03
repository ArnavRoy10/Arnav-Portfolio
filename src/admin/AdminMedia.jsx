import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { AdminHeader, uploadFiles, useDialog, useToast } from "./ui.jsx";
import { formatDate } from "../lib/format.js";

const FILTERS = ["All", "Images", "Videos", "Documents"];

export default function AdminMedia() {
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState("All");
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
  const { confirm } = useDialog();

  const load = async () => {
    try {
      const data = await api.admin.media();
      setItems(data.items);
    } catch (error) {
      toast.error(error.message);
      setItems([]);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    if (!items) return [];
    if (filter === "All") return items;
    if (filter === "Images") return items.filter((item) => item.mime.startsWith("image/"));
    if (filter === "Videos") return items.filter((item) => item.mime.startsWith("video/"));
    return items.filter((item) => item.mime === "application/pdf");
  }, [items, filter]);

  const upload = async (event) => {
    const files = event.target.files;
    if (!files?.length) return;
    setUploading(true);
    try {
      const uploaded = await uploadFiles(files);
      toast.success(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} uploaded.`);
      await load();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const copy = async (item) => {
    const url = `${window.location.origin}${item.url}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL copied to clipboard.");
    } catch {
      toast.error("Clipboard blocked — open the file and copy its address.");
    }
  };

  const remove = async (item) => {
    const ok = await confirm({
      title: `Delete ${item.filename}?`,
      message: "Pages still referencing this file will show a broken image. This cannot be undone.",
      confirmLabel: "Delete file",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.admin.deleteMedia(item.id);
      toast.success("File deleted.");
      await load();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const totalSize = (items || []).reduce((sum, item) => sum + item.size, 0);

  return (
    <div className="admin-page">
      <AdminHeader
        code="06"
        title="Media library"
        description={`${(items || []).length} files · ${(totalSize / 1024 / 1024).toFixed(1)} MB stored. Uploads are optimised to WebP.`}
        actions={
          <label className="btn btn--solid btn--sm">
            {uploading ? "Uploading…" : "Upload files"}
            <input
              type="file"
              accept="image/*,video/mp4,video/webm,application/pdf"
              multiple
              onChange={upload}
              hidden
            />
          </label>
        }
      />

      <div className="admin-toolbar">
        <div className="filters__chips">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip ${filter === item ? "is-active" : ""}`}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <span className="mono dim">{filtered.length} files</span>
      </div>

      {items === null ? (
        <div className="admin-skeleton" />
      ) : filtered.length ? (
        <div className="media-grid">
          {filtered.map((item) => (
            <article className="media-card" key={item.id}>
              <div className="media-card__preview">
                {item.mime.startsWith("image/") ? (
                  <img src={item.url} alt={item.filename} loading="lazy" />
                ) : item.mime.startsWith("video/") ? (
                  <video src={item.url} muted preload="metadata" />
                ) : (
                  <span className="media-card__doc mono">PDF</span>
                )}
              </div>
              <div className="media-card__body">
                <span className="media-card__name mono">{item.filename}</span>
                <span className="mono dim">
                  {(item.size / 1024).toFixed(0)} KB · {formatDate(item.createdAt)}
                </span>
                <div className="media-card__actions">
                  <button type="button" className="row-action" onClick={() => copy(item)}>
                    Copy URL
                  </button>
                  <a href={item.url} target="_blank" rel="noreferrer noopener" className="row-action">
                    Open
                  </a>
                  <button type="button" className="row-action is-danger" onClick={() => remove(item)}>
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-empty panel panel--pad">
          <h3>No files in this filter</h3>
          <p className="muted">Upload images, MP4/WebM videos or PDFs up to 20 MB each.</p>
        </div>
      )}
    </div>
  );
}
