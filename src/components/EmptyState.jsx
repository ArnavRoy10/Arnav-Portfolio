export default function EmptyState({ code = "NO DATA", title, children, action }) {
  return (
    <div className="empty frame">
      <span className="empty__code mono">{code}</span>
      <h3>{title}</h3>
      {children ? <p className="muted">{children}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}
