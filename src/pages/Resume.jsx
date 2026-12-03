import PageHeader from "../components/PageHeader.jsx";
import Seo from "../components/Seo.jsx";
import { useSite } from "../lib/site-context.jsx";
import { formatDate, range } from "../lib/format.js";

export default function Resume() {
  const { profile, site, skills, skillCategories } = useSite();
  const experience = site?.experience || [];
  const education = site?.education || [];
  const certifications = site?.certifications || [];

  const grouped = new Map();
  for (const skill of skills) {
    if (!grouped.has(skill.category)) grouped.set(skill.category, []);
    grouped.get(skill.category).push(skill.name);
  }

  const print = () => window.print();

  return (
    <div className="page">
      <Seo title={`Resume — ${profile?.name || "Arnav Roy"}`} description={profile?.title} />
      <PageHeader
        code="05"
        label="Resume"
        title={
          <>
            The short <em>version.</em>
          </>
        }
        intro="A print-ready overview of the same data that drives this site. Download the PDF or print this page directly."
        meta={new Date().getFullYear()}
      />

      <section className="section">
        <div className="container">
          <div className="resume-actions" data-reveal>
            {profile?.resumeUrl ? (
              <a href={profile.resumeUrl} download className="btn btn--solid">
                Download PDF
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 3v8M4.5 8 8 11.5 11.5 8M3 13h10" />
                </svg>
              </a>
            ) : null}
            <button type="button" className="btn btn--ghost" onClick={print}>
              Print / Save as PDF
            </button>
            {!profile?.resumeUrl ? (
              <p className="mono dim resume-actions__note">
                Upload a PDF in the dashboard to enable the download button.
              </p>
            ) : null}
          </div>

          <article className="resume" data-reveal>
            <header className="resume__head">
              <div>
                <h2>{profile?.name}</h2>
                <p className="resume__role">{profile?.title}</p>
              </div>
              <div className="resume__contact">
                {profile?.email ? <span>{profile.email}</span> : null}
                {profile?.location ? <span>{profile.location}</span> : null}
                {(profile?.socials || []).map((social) => (
                  <span key={social.href}>{social.href.replace(/^https?:\/\//, "")}</span>
                ))}
              </div>
            </header>

            {profile?.tagline ? (
              <section className="resume__block">
                <h3 className="mono">Profile</h3>
                <p>{profile.tagline}</p>
              </section>
            ) : null}

            {profile?.bio ? (
              <section className="resume__block">
                <h3 className="mono">Summary</h3>
                <p>{profile.bio}</p>
              </section>
            ) : null}

            {grouped.size ? (
              <section className="resume__block">
                <h3 className="mono">Technical skills</h3>
                <div className="resume__skills">
                  {[...grouped.entries()].map(([category, names]) => (
                    <div key={category}>
                      <span className="mono dim">{category}</span>
                      <p>{names.join(" · ")}</p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {experience.length ? (
              <section className="resume__block">
                <h3 className="mono">Experience</h3>
                {experience.map((item) => (
                  <div className="resume__entry" key={item.id}>
                    <div className="resume__entryHead">
                      <strong>{item.role}</strong>
                      <span className="mono dim">{range(item.startDate, item.endDate, item.current)}</span>
                    </div>
                    <p className="mono">{item.organization}</p>
                    {item.description ? <p>{item.description}</p> : null}
                  </div>
                ))}
              </section>
            ) : null}

            {education.length ? (
              <section className="resume__block">
                <h3 className="mono">Education</h3>
                {education.map((item) => (
                  <div className="resume__entry" key={item.id}>
                    <div className="resume__entryHead">
                      <strong>{item.qualification}</strong>
                      <span className="mono dim">{range(item.startDate, item.endDate, false)}</span>
                    </div>
                    <p className="mono">{item.institution}</p>
                    {item.description ? <p>{item.description}</p> : null}
                  </div>
                ))}
              </section>
            ) : null}

            {certifications.length ? (
              <section className="resume__block">
                <h3 className="mono">Certifications</h3>
                <ul className="resume__certs">
                  {certifications.map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      <span className="mono dim">
                        {item.issuer}
                        {item.date ? ` · ${formatDate(item.date)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <footer className="resume__foot mono">
              Generated from the live portfolio database — {new Date().toLocaleDateString("en-GB")}
            </footer>
          </article>
        </div>
      </section>
    </div>
  );
}
