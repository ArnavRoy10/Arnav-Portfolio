import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ContactForm from "../components/ContactForm.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { range } from "../lib/format.js";
import { levelLabel } from "../lib/format.js";

export function SceneIntro({ profile, counts, goTo }) {
  return (
    <div className="scene__inner hero">
      <div className="hero__top">
        <span className="hud-label">
          <span className="num">01</span> Introduction
        </span>
        <span className="mono dim">{profile?.location || "India"} · Portfolio 2026</span>
      </div>

      <h1 className="hero__title">
        <span className="hero__hello">Hello, I&apos;m</span>
        <span className="hero__name">{profile?.name || "Arnav Roy"}</span>
        <span className="hero__role">{profile?.title || "Vibe Coder & Full-Stack Developer"}</span>
      </h1>

      <p className="hero__tagline">{profile?.tagline}</p>

      <div className="hero__actions">
        <button type="button" className="btn btn--solid" onClick={() => goTo("projects")}>
          Explore my work
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 8h9M8.5 4l4 4-4 4" />
          </svg>
        </button>
        <Link to="/about" className="btn btn--ghost">
          About me
        </Link>
        <Link to="/contact" className="btn btn--ghost">
          Contact
        </Link>
      </div>

      <dl className="hero__stats">
        <div>
          <dt className="mono">Case files</dt>
          <dd>{String(counts.publishedProjects).padStart(2, "0")}</dd>
        </div>
        <div>
          <dt className="mono">Technologies</dt>
          <dd>{String(counts.skills).padStart(2, "0")}</dd>
        </div>
        <div>
          <dt className="mono">Status</dt>
          <dd className="hero__status">
            <span className="dot" /> Online
          </dd>
        </div>
      </dl>

      <div className="hero__scroll mono" aria-hidden="true">
        <span>Scroll to enter the world</span>
        <i />
      </div>
    </div>
  );
}

export function SceneAbout({ profile, skills, categories, goTo }) {
  const groups = useMemo(() => new Set(skills.map((skill) => skill.category)).size, [skills]);

  return (
    <div className="scene__inner">
      <div className="scene__head">
        <span className="hud-label">
          <span className="num">02</span> About
        </span>
        <span className="mono dim">Identity / Background</span>
      </div>

      <div className="about-scene">
        <div className="about-scene__lead">
          <h2>
            Building at the edge of <em>ideas and intelligence.</em>
          </h2>
          <p className="lead">{profile?.bio}</p>
          <p className="muted">{profile?.aboutSecondary}</p>
          <div className="about-scene__actions">
            <button type="button" className="link" onClick={() => goTo("skills")}>
              See the stack ↓
            </button>
            <Link to="/about" className="link">
              Full biography
            </Link>
          </div>
        </div>

        <div className="about-scene__panels">
          <div className="info-panel frame">
            <span className="mono dim">Focus</span>
            <p>{categories.slice(0, 4).join(" · ")}</p>
            <span className="info-panel__bar">
              <i style={{ width: `${Math.min(100, 20 + groups * 10)}%` }} />
            </span>
          </div>
          <div className="info-panel frame">
            <span className="mono dim">Base</span>
            <p>{profile?.location || "Assam, India"}</p>
            <span className="mono dim info-panel__sub">Remote-first, worldwide</span>
          </div>
          <div className="info-panel frame">
            <span className="mono dim">Availability</span>
            <p>{profile?.availability || "Open to new opportunities"}</p>
            <span className="mono dim info-panel__sub">{new Date().getFullYear()} · Taking on projects</span>
          </div>
          <div className="info-panel info-panel--accent">
            <span className="mono">Philosophy</span>
            <p>Ship real things, learn in public, let AI handle the boilerplate.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SceneSkills({ skills, categories }) {
  const grouped = useMemo(() => {
    const map = new Map();
    for (const skill of skills) {
      if (!map.has(skill.category)) map.set(skill.category, []);
      map.get(skill.category).push(skill);
    }
    return map;
  }, [skills]);

  const tabs = categories.filter((category) => grouped.has(category));
  const [active, setActive] = useState(null);
  const current = active && grouped.has(active) ? active : tabs[0];
  const items = grouped.get(current) || [];

  return (
    <div className="scene__inner">
      <div className="scene__head">
        <span className="hud-label">
          <span className="num">03</span> Skills
        </span>
        <span className="mono dim">System capabilities</span>
      </div>

      <div className="skills-scene">
        <div className="skills-scene__copy">
          <h2>
            A stack chosen for <em>shipping.</em>
          </h2>
          <p className="muted">
            Select a system to inspect the tools I reach for — from interface craft to databases, auth and
            AI-assisted development.
          </p>
          <Link to="/skills" className="link">
            Full capability map
          </Link>
        </div>

        <div className="skills-scene__panel frame">
          <div className="skills-scene__tabs" role="tablist" aria-label="Skill categories">
            {tabs.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={category === current}
                className={`skills-scene__tab ${category === current ? "is-active" : ""}`}
                onClick={() => setActive(category)}
              >
                {category}
                <span className="mono">{grouped.get(category).length}</span>
              </button>
            ))}
          </div>

          <ul className="skill-bars">
            {items.map((skill) => (
              <li key={skill.id}>
                <div className="skill-bars__row">
                  <span>{skill.name}</span>
                  <span className="mono dim">{levelLabel(skill.level)}</span>
                </div>
                <span className="skill-bars__track">
                  <i style={{ width: `${(skill.level / 5) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function SceneProjects({ projects, goTo }) {
  const categories = useMemo(() => ["All", ...new Set(projects.map((p) => p.category))], [projects]);
  const [filter, setFilter] = useState("All");
  const visible = projects.filter((project) => filter === "All" || project.category === filter);

  return (
    <div className="scene__inner">
      <div className="scene__head">
        <span className="hud-label">
          <span className="num">04</span> Selected work
        </span>
        <span className="mono dim">Case files · {projects.length} declassified</span>
      </div>

      <div className="work-scene">
        <div className="work-scene__head">
          <h2>
            Things I&apos;ve <em>shipped.</em>
          </h2>
          <div className="work-scene__filters">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={`chip ${filter === category ? "is-active" : ""}`}
                onClick={() => setFilter(category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {visible.length ? (
          <div className="work-scene__grid">
            {visible.slice(0, 2).map((project) => (
              <Link key={project.id} to={`/projects/${project.slug}`} className="work-card">
                <div className="work-card__media">
                  {project.cover || project.thumbnail ? (
                    <img src={project.cover || project.thumbnail} alt="" loading="lazy" />
                  ) : (
                    <span className="work-card__glyph">{project.title}</span>
                  )}
                  <span className="work-card__status mono">{project.status}</span>
                </div>
                <div className="work-card__body">
                  <span className="mono dim">{project.category}</span>
                  <h3>{project.title}</h3>
                  <p>{project.shortDescription}</p>
                  <span className="work-card__cue mono">Open case file ↗</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState code="ARCHIVE SEALED" title="Case files are being prepared">
            Projects stay invisible until they are published from the private dashboard. Draft work is never
            shown publicly.
          </EmptyState>
        )}

        <div className="work-scene__foot">
          <Link to="/projects" className="link">
            All projects
          </Link>
          <button type="button" className="link" onClick={() => goTo("experience")}>
            Continue the journey ↓
          </button>
        </div>
      </div>
    </div>
  );
}

export function SceneExperience({ experience, certifications }) {
  return (
    <div className="scene__inner">
      <div className="scene__head">
        <span className="hud-label">
          <span className="num">05</span> Journey
        </span>
        <span className="mono dim">Timeline / Milestones</span>
      </div>

      <div className="timeline-scene">
        <div className="timeline-scene__copy">
          <h2>
            Still early in the <em>story.</em>
          </h2>
          <p className="muted">
            Education, roles, certifications and milestones live here as they happen. Everything is managed
            from the private dashboard.
          </p>
          <Link to="/experience" className="link">
            Full timeline
          </Link>
        </div>

        <div className="timeline-scene__list">
          {experience.length ? (
            experience.slice(0, 4).map((item) => (
              <div className="timeline-row" key={item.id}>
                <span className="timeline-row__date mono">{range(item.startDate, item.endDate, item.current)}</span>
                <div>
                  <h3>{item.role}</h3>
                  <p className="mono dim">{item.organization}</p>
                </div>
              </div>
            ))
          ) : (
            <div className="timeline-placeholder frame">
              <span className="mono dim">Timeline</span>
              <p>No entries published yet.</p>
              <span className="mono dim">Add roles and milestones from the admin dashboard.</span>
            </div>
          )}

          {certifications.slice(0, 3).map((item) => (
            <div className="timeline-row timeline-row--cert" key={`cert-${item.id}`}>
              <span className="timeline-row__date mono">{item.date}</span>
              <div>
                <h3>{item.title}</h3>
                <p className="mono dim">{item.issuer}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SceneContact({ profile }) {
  return (
    <div className="scene__inner">
      <div className="scene__head">
        <span className="hud-label">
          <span className="num">06</span> Contact
        </span>
        <span className="mono dim">Signal open</span>
      </div>

      <div className="contact-scene">
        <div className="contact-scene__copy">
          <h2>
            Let&apos;s build something <em>unreal.</em>
          </h2>
          <p className="muted">
            Have a product idea, a half-finished build, or just want to talk about AI-assisted development?
            Send a signal.
          </p>
          <div className="contact-scene__links">
            {(profile?.socials || []).map((social) => (
              <a key={social.href} href={social.href} target="_blank" rel="noreferrer noopener" className="link">
                {social.label} ↗
              </a>
            ))}
            {profile?.email ? (
              <a href={`mailto:${profile.email}`} className="link">
                {profile.email}
              </a>
            ) : null}
          </div>
          <Link to="/contact" className="link">
            Open full contact page ↓
          </Link>
        </div>

        <div className="contact-scene__form panel panel--pad">
          <ContactForm compact />
        </div>
      </div>
    </div>
  );
}
