export default function PageHeader({ code, label, title, intro, meta }) {
  return (
    <header className="page-head">
      <div className="container">
        <div className="page-head__row">
          <span className="hud-label">
            <span className="num">{code}</span> {label}
          </span>
          {meta ? <span className="mono page-head__meta">{meta}</span> : null}
        </div>
        <h1>{title}</h1>
        {intro ? <p className="lead page-head__intro">{intro}</p> : null}
      </div>
    </header>
  );
}
