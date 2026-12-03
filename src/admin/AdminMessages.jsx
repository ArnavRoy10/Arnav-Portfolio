import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { formatDate, relativeTime } from "../lib/format.js";
import { AdminHeader, useDialog, useToast } from "./ui.jsx";

const TABS = [
  { key: "inbox", label: "Inbox" },
  { key: "unread", label: "Unread" },
  { key: "archived", label: "Archived" },
];

export default function AdminMessages() {
  const [status, setStatus] = useState("inbox");
  const [query, setQuery] = useState("");
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const toast = useToast();
  const { confirm } = useDialog();

  const load = useCallback(async () => {
    try {
      const result = await api.admin.messages({ status, q: query });
      setData(result);
      setSelected(
        (current) =>
          result.messages.find((message) => message.id === current?.id) || result.messages[0] || null,
      );
    } catch (error) {
      toast.error(error.message);
    }
  }, [status, query, toast]);

  useEffect(() => {
    const timer = setTimeout(() => load(), 200);
    return () => clearTimeout(timer);
  }, [load]);

  const open = async (message) => {
    setSelected(message);
    if (!message.isRead) {
      try {
        await api.admin.updateMessage(message.id, { isRead: true });
        setData((current) => ({
          ...current,
          messages: current.messages.map((item) => (item.id === message.id ? { ...item, isRead: 1 } : item)),
          counts: { ...current.counts, unread: Math.max(0, current.counts.unread - 1) },
        }));
        setSelected({ ...message, isRead: 1 });
      } catch {
        /* non-critical */
      }
    }
  };

  const archive = async (message, archived) => {
    try {
      await api.admin.updateMessage(message.id, { archived: archived ? 1 : 0 });
      toast.success(archived ? "Message archived." : "Message restored to inbox.");
      await load();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const markUnread = async (message) => {
    try {
      await api.admin.updateMessage(message.id, { isRead: 0 });
      await load();
      setSelected({ ...message, isRead: 0 });
    } catch (error) {
      toast.error(error.message);
    }
  };

  const remove = async (message) => {
    const ok = await confirm({
      title: "Delete this message?",
      message: "The message is permanently removed from the database.",
      confirmLabel: "Delete message",
      danger: true,
    });
    if (!ok) return;
    try {
      await api.admin.deleteMessage(message.id);
      toast.success("Message deleted.");
      setSelected(null);
      await load();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const counts = data?.counts || { total: 0, unread: 0, archived: 0 };

  return (
    <div className="admin-page">
      <AdminHeader
        code="07"
        title="Messages"
        description={`${counts.total} total · ${counts.unread} unread · ${counts.archived} archived`}
      />

      <div className="admin-toolbar">
        <div className="filters__chips">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`chip ${status === tab.key ? "is-active" : ""}`}
              onClick={() => setStatus(tab.key)}
            >
              {tab.label}
              {tab.key === "unread" && counts.unread ? ` (${counts.unread})` : ""}
            </button>
          ))}
        </div>

        <div className="admin-toolbar__search">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5 14 14" />
          </svg>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, subject or text"
            aria-label="Search messages"
          />
        </div>
      </div>

      {data === null ? (
        <div className="admin-skeleton" />
      ) : data.messages.length ? (
        <div className="messages">
          <ul className="messages__list">
            {data.messages.map((message) => (
              <li key={message.id}>
                <button
                  type="button"
                  className={`message-row ${selected?.id === message.id ? "is-active" : ""} ${
                    message.isRead ? "" : "is-unread"
                  }`}
                  onClick={() => open(message)}
                >
                  <span className="message-row__top">
                    <strong>{message.name}</strong>
                    <span className="mono dim">{relativeTime(message.createdAt)}</span>
                  </span>
                  <span className="message-row__subject">{message.subject || "(no subject)"}</span>
                  <span className="message-row__snippet">{message.message}</span>
                  <span className="message-row__flags">
                    {message.isRead ? null : <span className="tag tag--accent">New</span>}
                    {message.archived ? <span className="tag">Archived</span> : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="messages__detail panel">
            {selected ? (
              <>
                <div className="messages__head">
                  <div>
                    <span className="mono dim">{formatDate(selected.createdAt)}</span>
                    <h2>{selected.subject || "(no subject)"}</h2>
                    <span className="mono">
                      {selected.name} · <a href={`mailto:${selected.email}`}>{selected.email}</a>
                    </span>
                  </div>
                  <div className="messages__actions">
                    <a href={`mailto:${selected.email}?subject=Re: ${encodeURIComponent(selected.subject)}`} className="btn btn--sm btn--solid">
                      Reply
                    </a>
                    <button type="button" className="btn btn--sm btn--ghost" onClick={() => markUnread(selected)}>
                      Mark unread
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      onClick={() => archive(selected, !selected.archived)}
                    >
                      {selected.archived ? "Restore" : "Archive"}
                    </button>
                    <button type="button" className="btn btn--sm btn--danger" onClick={() => remove(selected)}>
                      Delete
                    </button>
                  </div>
                </div>
                <div className="messages__body">{selected.message}</div>
              </>
            ) : (
              <p className="muted">Select a message to read it.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="admin-empty panel panel--pad">
          <h3>No messages here</h3>
          <p className="muted">
            {status === "archived"
              ? "Archived messages will appear here."
              : "Contact form submissions land in this inbox."}
          </p>
        </div>
      )}
    </div>
  );
}
