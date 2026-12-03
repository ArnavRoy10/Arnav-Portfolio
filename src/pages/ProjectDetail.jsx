import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";
import Seo from "../components/Seo.jsx";
import { api } from "../lib/api.js";
import { formatDate } from "../lib/format.js";

function videoSource(url) {
  if (!url) return null;
  const youtube = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (youtube) return { kind: "iframe", src: `https://www.youtube.com/embed/${youtube[1]}` };
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { kind: "iframe", src: `https://player.vimeo.com/video/${vimeo[1]}` };
  if (/\.(mp4|webm)(\?|$)/i.test(url)) return { kind: "video", src: url };
  return { kind: "link", src: url };
}

export default function ProjectDetail() {
  const { slug } = useParams();
  const [state, setState] = useState({ loading: true, project: null, next: null, previous: null, error: null });
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    let active = true;
    setState({ loading: true, project: null, next: null, previous: null, error: null });
    api
      .project(slug)
      .then((data) => {
        if (active) setState({ loading: false, ...data, error: null });
      })
      .catch((error) => {
        if (active) setState({ loading: false, project: null, next: null, previous: null, error: error.message });
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (lightbox === null) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  if (state.loading) {
    return (
      <div className="page">
        <div className="container" style={{ padding: "8rem 0" }}>
          <div className="detail-skeleton" />
        </div>
      </div>
    );
  }

  if (!state.project) {
    return (
      <div className="page">
        <Seo title="Project not found" />
        <div className="container" style={{ padding: "8rem 0" }}>
          <EmptyState
            code="404 / SEALED"
            title="This case file isn't public"
            action={
              <Link to="/projects" className="btn btn--ghost">
                Back to projects
              </Link>
            }
          >
            {state.error || "It may be unpublished, renamed or deleted."}
          </EmptyState>
        </div>
      </div>
    );
  }

  const { project, next, previous } = state;
  const gallery = project.gallery || [];
  const video = videoSource(project.videoUrl);

  return (
    <div className="page detail">
      <Seo
        title={project.seoTitle || `${project.title} — Arnav Roy`}
        description={project.seoDescription || project.shortDescription}
        image={`/og/${project.slug}.png`}
        type="article"
      />

      <div className="container">
        <div className="detail__crumbs mono">
          <Link to="/">Home</Link>
          <span>/</span>
          <Link to="/projects">Projects</Link>
          <span>/</span>
          <span className="dim">{project.title}</span>
        </div>

        <header className="detail__head">
          <div className="detail__titles">
            <span className="hud-label">
              {project.category} <span className="num">·</span> {project.status}
            </span>
            <h1>{project.title}</h1>
            <p className="lead">{project.shortDescription}</p>
          </div>

          <dl className="detail__meta">
            <div>
              <dt className="mono dim">Category</dt>
              <dd>{project.category}</dd>
            </div>
            <div>
              <dt className="mono dim">Status</dt>
              <dd>{project.status}</dd>
            </div>
            {project.duration ? (
              <div>
                <dt className="mono dim">Duration</dt>
                <dd>{project.duration}</dd>
              </div>
            ) : null}
            {project.completedAt ? (
              <div>
                <dt className="mono dim">Completed</dt>
                <dd>{formatDate(project.completedAt)}</dd>
              </div>
            ) : null}
          </dl>
        </header>

        {project.liveUrl || project.githubUrl ? (
          <div className="detail__actions">
            {project.liveUrl ? (
              <a href={project.liveUrl} target="_blank" rel="noreferrer noopener" className="btn btn--solid">
                Visit live site ↗
              </a>
            ) : null}
            {project.githubUrl ? (
              <a href={project.githubUrl} target="_blank" rel="noreferrer noopener" className="btn btn--ghost">
                GitHub repository ↗
              </a>
            ) : null}
          </div>
        ) : null}

        <div className="detail__cover frame">
          {project.cover ? (
            <img src={project.cover} alt={`${project.title} cover`} />
          ) : (
            <div className="detail__coverFallback">
              <span>{project.title}</span>
              <span className="mono dim">No cover image yet</span>
            </div>
          )}
        </div>

        <div className="detail__grid">
          <div className="detail__main">
            {project.description ? (
              <section className="detail__section" data-reveal>
                <span className="hud-label">01 — Overview</span>
                <p className="detail__prose">{project.description}</p>
              </section>
            ) : null}

            {project.features?.length ? (
              <section className="detail__section" data-reveal>
                <span className="hud-label">02 — Key features</span>
                <ul className="feature-list">
                  {project.features.map((feature) => (
                    <li key={feature}>
                      <span className="mono">+</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {project.challenges ? (
              <section className="detail__section" data-reveal>
                <span className="hud-label">03 — Challenges</span>
                <p className="detail__prose">{project.challenges}</p>
              </section>
            ) : null}

            {project.solutions ? (
              <section className="detail__section" data-reveal>
                <span className="hud-label">04 — Solution</span>
                <p className="detail__prose">{project.solutions}</p>
              </section>
            ) : null}

            {video ? (
              <section className="detail__section" data-reveal>
                <span className="hud-label">05 — Preview</span>
                <div className="detail__video">
                  {video.kind === "iframe" ? (
                    <iframe src={video.src} title={`${project.title} preview`} allowFullScreen loading="lazy" />
                  ) : video.kind === "video" ? (
                    <video src={video.src} controls preload="metadata" />
                  ) : (
                    <a href={video.src} target="_blank" rel="noreferrer noopener" className="link">
                      Watch preview ↗
                    </a>
                  )}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="detail__side">
            <div className="panel panel--pad" data-reveal>
              <span className="mono dim">Stack</span>
              {project.tech?.length ? (
                <ul className="tech-list">
                  {project.tech.map((tech) => (
                    <li key={tech} className="tag">
                      {tech}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Stack details are being finalised.</p>
              )}
            </div>

            <div className="panel panel--pad" data-reveal>
              <span className="mono dim">Project index</span>
              <div className="detail__sideLinks">
                {previous ? <Link to={`/projects/${previous.slug}`}>← {previous.title}</Link> : null}
                {next ? <Link to={`/projects/${next.slug}`}>{next.title} →</Link> : null}
              </div>
            </div>
          </aside>
        </div>

        {gallery.length ? (
          <section className="detail__section">
            <span className="hud-label">Gallery</span>
            <div className="gallery">
              {gallery.map((src, index) => (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  className="gallery__item"
                  onClick={() => setLightbox(index)}
                  aria-label={`Open image ${index + 1}`}
                >
                  <img src={src} alt={`${project.title} gallery image ${index + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <nav className="detail__pager">
          {previous ? (
            <Link to={`/projects/${previous.slug}`} className="pager">
              <span className="mono dim">Previous</span>
              <strong>{previous.title}</strong>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link to={`/projects/${next.slug}`} className="pager pager--next">
              <span className="mono dim">Next</span>
              <strong>{next.title}</strong>
            </Link>
          ) : null}
        </nav>
      </div>

      {lightbox !== null && gallery[lightbox] ? (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <button type="button" className="lightbox__close" aria-label="Close">
            ×
          </button>
          <img
            src={gallery[lightbox]}
            alt={`${project.title} image ${lightbox + 1}`}
            onClick={(event) => event.stopPropagation()}
          />
          <div className="lightbox__nav" onClick={(event) => event.stopPropagation()}>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setLightbox((lightbox - 1 + gallery.length) % gallery.length)}
            >
              ← Prev
            </button>
            <span className="mono">
              {lightbox + 1} / {gallery.length}
            </span>
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => setLightbox((lightbox + 1) % gallery.length)}
            >
              Next →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
