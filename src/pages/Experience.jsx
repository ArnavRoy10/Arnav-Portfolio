import PageHeader from "../components/PageHeader.jsx";
import Seo from "../components/Seo.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { useSite } from "../lib/site-context.jsx";
import { formatDate, range } from "../lib/format.js";

export default function Experience() {
  const { site } = useSite();
  const experience = site?.experience || [];
  const education = site?.education || [];
  const certifications = site?.certifications || [];

  return (
    <div className="page">
      <Seo
        title="Experience & Journey — Arnav Roy"
        description="Work experience, education, certifications and milestones."
      />
      <PageHeader
        code="04"
        label="Journey"
        title={
          <>
            The path so <em>far.</em>
          </>
        }
        intro="Roles, education and certifications — a single timeline that grows as the work does."
        meta={`${experience.length + education.length + certifications.length} entries`}
      />

      <section className="section">
        <div className="container">
          <div className="journey-grid">
            <div className="journey-col">
              <div className="journey-col__head" data-reveal>
                <span className="hud-label">01 — Experience</span>
                <h2>Work</h2>
              </div>

              {experience.length ? (
                <ol className="timeline">
                  {experience.map((item) => (
                    <li className="timeline__item" key={item.id} data-reveal>
                      <span className="timeline__marker" aria-hidden="true" />
                      <span className="mono dim">{range(item.startDate, item.endDate, item.current)}</span>
                      <h3>{item.role}</h3>
                      <p className="mono timeline__org">{item.organization}</p>
                      {item.description ? <p className="muted">{item.description}</p> : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState code="TIMELINE EMPTY" title="No roles published yet">
                  Work history is added from the private dashboard and appears here the moment it is saved.
                </EmptyState>
              )}
            </div>

            <div className="journey-col">
              <div className="journey-col__head" data-reveal>
                <span className="hud-label">02 — Education</span>
                <h2>Study</h2>
              </div>

              {education.length ? (
                <ol className="timeline timeline--edu">
                  {education.map((item) => (
                    <li className="timeline__item" key={item.id} data-reveal>
                      <span className="timeline__marker" aria-hidden="true" />
                      <span className="mono dim">{range(item.startDate, item.endDate, false)}</span>
                      <h3>{item.qualification}</h3>
                      <p className="mono timeline__org">{item.institution}</p>
                      {item.description ? <p className="muted">{item.description}</p> : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState code="NO RECORDS" title="Education entries coming soon">
                  Qualifications and institutions are managed from the dashboard.
                </EmptyState>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="section-head" data-reveal>
            <div>
              <span className="hud-label">03 — Certifications</span>
              <h2>
                Verified <em>learning.</em>
              </h2>
            </div>
          </div>

          {certifications.length ? (
            <div className="cert-grid">
              {certifications.map((item, index) => (
                <article className="cert-card" key={item.id} data-reveal style={{ "--d": `${index * 60}ms` }}>
                  <span className="mono dim">{item.date ? formatDate(item.date) : "—"}</span>
                  <h3>{item.title}</h3>
                  <p className="mono">{item.issuer}</p>
                  {item.url ? (
                    <a href={item.url} target="_blank" rel="noreferrer noopener" className="link">
                      Verify ↗
                    </a>
                  ) : null}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState code="NO CERTS" title="Certifications will be listed here">
              Add a title, issuer and verification link from the dashboard.
            </EmptyState>
          )}
        </div>
      </section>
    </div>
  );
}
