import { Link } from "react-router-dom";
import Seo from "../components/Seo.jsx";

export default function NotFound() {
  return (
    <div className="page notfound">
      <Seo title="404 — Signal lost" />
      <div className="container notfound__inner">
        <span className="hud-label">
          <span className="num">ERR</span> 404 · signal lost
        </span>
        <h1 className="notfound__code" aria-hidden="true">
          4<span>0</span>4
        </h1>
        <h2>This coordinate doesn&apos;t exist.</h2>
        <p className="muted">
          The page may have moved, been renamed, or never existed in this dimension. Re-establish the link
          from home.
        </p>
        <div className="notfound__actions">
          <Link to="/" className="btn btn--solid">
            Return home
          </Link>
          <Link to="/projects" className="btn btn--ghost">
            Browse projects
          </Link>
        </div>
        <div className="notfound__scan" aria-hidden="true" />
      </div>
    </div>
  );
}
