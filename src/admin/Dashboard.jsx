import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api.js";
import { relativeTime } from "../lib/format.js";
import { AdminHeader } from "./ui.jsx";

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.admin
      .stats()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((apiError) => {
        if (active) setError(apiError.message);
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p className="admin-error">{error}</p>;
  if (!data) return <div className="admin-skeleton" />;

  const { stats, recentActivity, recentMessages, profile } = data;

  const cards = [
    { label: "Total projects", value: stats.projects, note: `${stats.published} published` },
    { label: "Published", value: stats.published, note: "Visible on the site" },
    { label: "Drafts", value: stats.drafts, note: "Never public" },
    { label: "Featured", value: stats.featured, note: "Highlighted in scenes" },
    { label: "Messages", value: stats.messages, note: `${stats.unread} unread` },
    { label: "Skills", value: stats.skills, note: "Across all categories" },
    { label: "Media files", value: stats.media, note: "Images, videos, PDFs" },
  ];

  return (
    <div className="admin-page">
      <AdminHeader
        code="00"
        title="Overview"
        description={`Signed in as ${profile?.name || "administrator"} · live database`}
        actions={
          <>
            <Link to="/admin/projects/new" className="btn btn--solid btn--sm">
              New project
            </Link>
            <Link to="/admin/messages" className="btn btn--ghost btn--sm">
              Inbox {stats.unread ? `(${stats.unread})` : ""}
            </Link>
          </>
        }
      />

      <div className="stat-grid">
        {cards.map((card, index) => (
          <article className="stat-card" key={card.label} style={{ "--d": `${index * 40}ms` }}>
            <span className="mono dim">{card.label}</span>
            <strong>{String(card.value).padStart(2, "0")}</strong>
            <span className="stat-card__note">{card.note}</span>
          </article>
        ))}
      </div>

      <div className="dash-grid">
        <section className="panel panel--pad dash-panel">
          <div className="dash-panel__head">
            <span className="mono dim">Recent activity</span>
            <span className="mono dim">Live log</span>
          </div>
          {recentActivity.length ? (
            <ul className="activity">
              {recentActivity.map((item) => (
                <li key={item.id}>
                  <span className="activity__dot" />
                  <div>
                    <p>{item.action.replaceAll(".", " ")}</p>
                    <span className="mono dim">
                      {item.entity} {item.entityId ? `#${item.entityId}` : ""} · {relativeTime(item.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No activity yet. Create or edit content to populate the log.</p>
          )}
        </section>

        <section className="panel panel--pad dash-panel">
          <div className="dash-panel__head">
            <span className="mono dim">Latest messages</span>
            <Link to="/admin/messages" className="mono">
              Inbox →
            </Link>
          </div>
          {recentMessages.length ? (
            <ul className="msg-preview">
              {recentMessages.map((message) => (
                <li key={message.id}>
                  <div>
                    <strong>{message.subject || "(no subject)"}</strong>
                    <span className="mono dim">
                      {message.name} · {relativeTime(message.createdAt)}
                    </span>
                  </div>
                  {message.isRead ? null : <span className="tag tag--accent">New</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No messages yet. Contact form submissions land here.</p>
          )}

          <div className="dash-actions">
            <Link to="/admin/profile" className="dash-action">
              <span className="mono dim">02</span>
              Profile
            </Link>
            <Link to="/admin/skills" className="dash-action">
              <span className="mono dim">03</span>
              Skills
            </Link>
            <Link to="/admin/media" className="dash-action">
              <span className="mono dim">06</span>
              Media
            </Link>
            <Link to="/admin/settings" className="dash-action">
              <span className="mono dim">08</span>
              Settings
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
