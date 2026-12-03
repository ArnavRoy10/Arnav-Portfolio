import { useState } from "react";
import { api, ApiError } from "../lib/api.js";

const EMPTY = { name: "", email: "", subject: "", message: "", website: "" };

export default function ContactForm({ compact = false }) {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState("idle");
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState("");

  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    if (status === "sending") return;

    setStatus("sending");
    setErrors({});
    setNotice("");
    try {
      const result = await api.contact(form);
      setStatus("ok");
      setNotice(result.message || "Message received.");
      setForm(EMPTY);
    } catch (error) {
      setStatus("error");
      setErrors(error instanceof ApiError ? error.errors || {} : {});
      setNotice(error instanceof ApiError ? error.message : "Could not send the message.");
    }
  }

  return (
    <form className={`cform ${compact ? "cform--compact" : ""}`} onSubmit={submit}>
      <div className="cform__grid">
        <label className="field">
          <span className="field__label mono">Name *</span>
          <input
            className="input"
            value={form.name}
            onChange={update("name")}
            placeholder="Your name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name ? <em className="field__error">{errors.name}</em> : null}
        </label>

        <label className="field">
          <span className="field__label mono">Email *</span>
          <input
            className="input"
            type="email"
            value={form.email}
            onChange={update("email")}
            placeholder="you@company.com"
            autoComplete="email"
            required
            maxLength={120}
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email ? <em className="field__error">{errors.email}</em> : null}
        </label>
      </div>

      <label className="field">
        <span className="field__label mono">Subject *</span>
        <input
          className="input"
          value={form.subject}
          onChange={update("subject")}
          placeholder="Project, collaboration, hello…"
          required
          minLength={3}
          maxLength={140}
          aria-invalid={Boolean(errors.subject)}
        />
        {errors.subject ? <em className="field__error">{errors.subject}</em> : null}
      </label>

      <label className="field">
        <span className="field__label mono">Message *</span>
        <textarea
          className="input input--area"
          rows={compact ? 3 : 5}
          value={form.message}
          onChange={update("message")}
          placeholder="A few lines about what you have in mind."
          required
          minLength={10}
          maxLength={4000}
          aria-invalid={Boolean(errors.message)}
        />
        {errors.message ? <em className="field__error">{errors.message}</em> : null}
      </label>

      <input
        className="cform__honey"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={form.website}
        onChange={update("website")}
        name="website"
      />

      <div className="cform__foot">
        <button type="submit" className="btn btn--solid" disabled={status === "sending"}>
          {status === "sending" ? "Transmitting…" : "Send message"}
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h9M8.5 4l4 4-4 4" />
          </svg>
        </button>
        {notice ? (
          <p className={`cform__notice ${status === "ok" ? "is-ok" : "is-error"}`} role="status">
            {notice}
          </p>
        ) : (
          <p className="mono dim cform__hint">Messages land in the private admin inbox.</p>
        )}
      </div>
    </form>
  );
}
