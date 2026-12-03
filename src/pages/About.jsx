import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader.jsx";
import Seo from "../components/Seo.jsx";
import { useSite } from "../lib/site-context.jsx";
import { range } from "../lib/format.js";

export default function About() {
  const { profile, site, skillCategories, skills } = useSite();
  const education = site?.education || [];

  return (
    <div className="page">
      <Seo
        title={`About — ${profile?.name || "Arnav Roy"}`}
        description={profile?.tagline}
      />
      <PageHeader
        code="01"
        label="About"
        title={
          <>
            A builder of <em>ideas into systems.</em>
          </>
        }
        intro={profile?.tagline}
        meta={profile?.location || "Assam, India"}
      />

      <section className="section">
        <div className="container about-page">
          <div className="about-page__main">
            <div className="about-page__portrait frame" data-reveal>
                            {profile?.avatar ? (
                <img className="about-page__photo" src={profile.avatar} alt={profile?.name || ""} />
              ) : (
                <span className="about-page__initials">{profile?.initials || "AR"}</span>
              )}
              <span className="about-page__scan" aria-hidden="true" />
              <div className="about-page__id">
                <span className="mono dim">Identity</span>
                <strong>{profile?.name}</strong>
                <span className="mono">{profile?.title}</span>
              </div>
            </div>

            <div className="about-page__copy" data-reveal>
              <p className="lead">{profile?.bio}</p>
              <p className="muted">{profile?.aboutSecondary}</p>

              <div className="about-page__pairs">
                <div>
                  <span className="mono dim">Base</span>
                  <p>{profile?.location || "—"}</p>
                </div>
                <div>
                  <span className="mono dim">Status</span>
                  <p>{profile?.availability || "—"}</p>
                </div>
                <div>
                  <span className="mono dim">Focus</span>
                  <p>{skillCategories.slice(0, 3).join(" · ")}</p>
                </div>
                <div>
                  <span className="mono dim">Toolkit</span>
                  <p>{skills.length} tracked technologies</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="hud-label">02 — Philosophy</span>
              <h2>
                How I <em>work.</em>
              </h2>
            </div>
          </div>

          <div className="principle-grid">
            {[
              {
                title: "Ship, then refine",
                copy: "A working version teaches more than a perfect plan. I build the smallest real thing, then iterate with feedback.",
              },
              {
                title: "AI as a collaborator",
                copy: "I use AI tooling to move through boilerplate fast, then review, test and own every line that ships.",
              },
              {
                title: "Interface with intent",
                copy: "Typography, spacing and motion are part of the product. Interfaces should feel calm before they feel impressive.",
              },
              {
                title: "Depth over decoration",
                copy: "3D and motion exist to orient the visitor, not to show off. Every effect has a job and a reduced-motion fallback.",
              },
            ].map((item, index) => (
              <article key={item.title} className="principle" data-reveal style={{ "--d": `${index * 70}ms` }}>
                <span className="mono dim">{String(index + 1).padStart(2, "0")}</span>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="hud-label">03 — Education</span>
              <h2>
                Learning <em>in public.</em>
              </h2>
            </div>
            <Link to="/experience" className="link">
              Full journey
            </Link>
          </div>

          {education.length ? (
            <div className="edu-list">
              {education.map((item) => (
                <div className="edu-row" key={item.id} data-reveal>
                  <span className="mono dim">{range(item.startDate, item.endDate, false)}</span>
                  <div>
                    <h3>{item.qualification}</h3>
                    <p className="mono">{item.institution}</p>
                    {item.description ? <p className="muted">{item.description}</p> : null}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="panel panel--pad empty-inline" data-reveal>
              <p className="mono dim">Education entries will appear here once added.</p>
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-strip frame" data-reveal>
            <div>
              <span className="hud-label">Next</span>
              <h2>
                See the <em>work.</em>
              </h2>
            </div>
            <div className="cta-strip__actions">
              <Link to="/projects" className="btn btn--solid">
                Projects
              </Link>
              <Link to="/contact" className="btn btn--ghost">
                Get in touch
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
