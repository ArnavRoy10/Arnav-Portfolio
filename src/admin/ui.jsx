import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { api, ApiError } from "../lib/api.js";

/* ------------------------------------------------------------------ toasts */

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, tone = "ok") => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, message, tone }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 5000);
  }, []);

  const value = useMemo(
    () => ({
      success: (message) => push(message, "ok"),
      error: (message) => push(message, "error"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.tone}`}>
            <div>
              <strong>{toast.tone === "ok" ? "Success" : "Error"}</strong>
              {toast.message}
            </div>
            <button
              type="button"
              onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

/* ----------------------------------------------------------------- dialogs */

const DialogContext = createContext(null);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);

  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        setDialog({ ...options, resolve });
      }),
    [],
  );

  const close = (value) => {
    if (!dialog) return;
    dialog.resolve(value);
    setDialog(null);
  };

  return (
    <DialogContext.Provider value={{ confirm }}>
      {children}
      {dialog ? (
        <div className="modal" role="dialog" aria-modal="true" aria-label={dialog.title} onClick={() => close(false)}>
          <div className="modal__card" onClick={(event) => event.stopPropagation()}>
            <span className="mono dim">Confirm action</span>
            <h3>{dialog.title}</h3>
            {dialog.message ? <p className="muted">{dialog.message}</p> : null}
            <div className="modal__actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => close(false)}>
                {dialog.cancelLabel || "Cancel"}
              </button>
              <button
                type="button"
                className={`btn btn--sm ${dialog.danger ? "btn--danger" : "btn--solid"}`}
                onClick={() => close(true)}
                autoFocus
              >
                {dialog.confirmLabel || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </DialogContext.Provider>
  );
}

export const useDialog = () => useContext(DialogContext);

/* ------------------------------------------------------------------ fields */

export function Field({ label, hint, error, children, className = "" }) {
  return (
    <label className={`field ${className}`}>
      <span className="field__label mono">{label}</span>
      {children}
      {hint && !error ? <span className="field__hint mono dim">{hint}</span> : null}
      {error ? <em className="field__error">{error}</em> : null}
    </label>
  );
}

export function Input(props) {
  return <input {...props} className={`input ${props.className || ""}`} />;
}

export function Textarea(props) {
  return <textarea {...props} className={`input input--area ${props.className || ""}`} />;
}

export function Select({ options, ...props }) {
  return (
    <select {...props} className={`input ${props.className || ""}`}>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" className={`toggle ${checked ? "is-on" : ""}`} onClick={() => onChange(!checked)}>
      <span className="toggle__track">
        <i />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function AdminHeader({ code, title, description, actions }) {
  return (
    <header className="admin-head">
      <div>
        <span className="hud-label">
          <span className="num">{code}</span>
          {title}
        </span>
        {description ? <p className="muted">{description}</p> : null}
      </div>
      {actions ? <div className="admin-head__actions">{actions}</div> : null}
    </header>
  );
}

const STATUS_TONES = {
  Completed: "ok",
  "In Development": "accent",
  Archived: "",
  Planning: "warn",
};

export function StatusBadge({ status }) {
  const tone = STATUS_TONES[status] ?? "warn";
  return <span className={`tag ${tone ? `tag--${tone}` : ""}`}>{status}</span>;
}

/* ------------------------------------------------------------------ upload */

// Vercel rejects request bodies over 4.5 MB, so large photos are shrunk in the
// browser first. The server then converts them to WebP like before.
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function shrinkImage(file) {
  const shrinkable = file.type.startsWith("image/") && !["image/gif", "image/svg+xml"].includes(file.type);
  if (!shrinkable || file.size < 1.5 * 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

export async function uploadFiles(files) {
  const prepared = await Promise.all([...files].map(shrinkImage));
  const tooBig = prepared.find((file) => file.size > MAX_UPLOAD_BYTES);
  if (tooBig) {
    throw new ApiError(
      `${tooBig.name} is larger than 4 MB. Use a smaller file, or paste a link to a hosted copy instead.`,
      413,
    );
  }
  const form = new FormData();
  prepared.forEach((file) => form.append("files", file));
  const result = await api.admin.upload(form);
  return result.files || [];
}

function UploadButton({ accept, multiple, onDone, label = "Upload" }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const change = async (event) => {
    const files = event.target.files;
    if (!files?.length) return;
    setBusy(true);
    try {
      const uploaded = await uploadFiles(files);
      onDone(uploaded);
      toast.success(`${uploaded.length} file${uploaded.length === 1 ? "" : "s"} uploaded.`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };

  return (
    <span className="upload">
      <label className={`btn btn--sm btn--ghost ${busy ? "is-busy" : ""}`}>
        {busy ? "Uploading…" : label}
        <input type="file" accept={accept} multiple={multiple} onChange={change} hidden />
      </label>
    </span>
  );
}

export function ImageField({ label, value, onChange, hint }) {
  return (
    <Field label={label} hint={hint}>
      <div className="imgfield">
        <div className="imgfield__preview">
          {value ? <img src={value} alt="" /> : <span className="mono dim">No image</span>}
        </div>
        <div className="imgfield__controls">
          <Input
            value={value || ""}
            onChange={(event) => onChange(event.target.value)}
            placeholder="https://…"
          />
          <div className="imgfield__buttons">
            <UploadButton accept="image/*" onDone={(files) => onChange(files[0]?.url || "")} label="Upload image" />
            {value ? (
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => onChange("")}>
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </Field>
  );
}

export function GalleryField({ images, onChange }) {
  const move = (index, direction) => {
    const next = [...images];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="field">
      <span className="field__label mono">Gallery images</span>
      <div className="gallery-field">
        {images.map((src, index) => (
          <div className="gallery-field__item" key={`${src}-${index}`}>
            <img src={src} alt={`Gallery ${index + 1}`} />
            <div className="gallery-field__tools">
              <button type="button" onClick={() => move(index, -1)} aria-label="Move left">
                ←
              </button>
              <button type="button" onClick={() => move(index, 1)} aria-label="Move right">
                →
              </button>
              <button
                type="button"
                onClick={() => onChange(images.filter((_, i) => i !== index))}
                aria-label="Remove image"
              >
                ×
              </button>
            </div>
          </div>
        ))}

        <UploadButton
          accept="image/*"
          multiple
          label="+ Add images"
          onDone={(files) => onChange([...images, ...files.map((file) => file.url)])}
        />
      </div>
      <span className="field__hint mono dim">Images are converted to WebP and resized on upload.</span>
    </div>
  );
}

