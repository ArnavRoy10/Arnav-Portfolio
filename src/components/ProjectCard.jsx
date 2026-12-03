import { Link } from "react-router-dom";
import { formatDate } from "../lib/format.js";

export default function ProjectCard({ project, index = 0, variant = "default" }) {
  const image = project.cover || project.thumbnail;

  return (
    <Link
      to={`/projects/${project.slug}`}
      className={`pcard pcard--${variant}`}
      data-reveal
      style={{ "--d": `${Math.min(index * 70, 350)}ms` }}
    >
      <div className="pcard__media">
        {image ? (
          <img src={image} alt={`${project.title} cover`} loading="lazy" />
        ) : (
          <div className="pcard__fallback" aria-hidden="true">
            <span className="pcard__glyph">{project.title.slice(0, 1)}</span>
            <span className="pcard__wordmark">{project.title}</span>
          </div>
        )}
        <span className="pcard__scan" aria-hidden="true" />
        <span className="pcard__index mono">{String(index + 1).padStart(2, "0")}</span>
        {project.featured ? <span className="pcard__flag mono">Featured</span> : null}
        <span className="pcard__status mono">{project.status}</span>
      </div>

      <div className="pcard__body">
        <div className="pcard__meta mono">
          <span>{project.category}</span>
          <span>{project.completedAt ? formatDate(project.completedAt) : project.status}</span>
        </div>
        <h3>{project.title}</h3>
        <p className="pcard__blurb">{project.shortDescription}</p>
        <span className="link pcard__cue">
          Open case file
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h9M8.5 4l4 4-4 4" />
          </svg>
        </span>
      </div>
    </Link>
  );
}
