import ContactForm from "../components/ContactForm.jsx";
import PageHeader from "../components/PageHeader.jsx";
import Seo from "../components/Seo.jsx";
import { useSite } from "../lib/site-context.jsx";

export default function Contact() {
  const { profile } = useSite();

  return (
    <div className="page">
      <Seo
        title="Contact — Arnav Roy"
        description="Send a message about a project, collaboration or idea."
      />
      <PageHeader
        code="06"
        label="Contact"
        title={
          <>
            Open a <em>channel.</em>
          </>
        }
        intro="Projects, collaborations, or a question about how something was built — the inbox is monitored."
        meta={profile?.availability || "Available"}
      />

      <section className="section">
        <div className="container contact-page">
          <div className="contact-page__form panel panel--pad" data-reveal>
            <div className="contact-page__formHead">
              <span className="hud-label">Transmission</span>
              <span className="mono dim">Encrypted · stored privately</span>
            </div>
            <ContactForm />
          </div>

          <aside className="contact-page__side">
            <div className="panel panel--pad" data-reveal>
              <span className="mono dim">Direct</span>
              <div className="contact-page__links">
                {profile?.email ? (
                  <a href={`mailto:${profile.email}`} className="link">
                    {profile.email}
                  </a>
                ) : null}
                {(profile?.socials || []).map((social) => (
                  <a key={social.href} href={social.href} target="_blank" rel="noreferrer noopener" className="link">
                    {social.label} ↗
                  </a>
                ))}
              </div>
            </div>

            <div className="panel panel--pad" data-reveal>
              <span className="mono dim">Location</span>
              <p>{profile?.location || "Assam, India"}</p>
              <span className="mono dim">Availability</span>
              <p>{profile?.availability || "Open to new opportunities"}</p>
            </div>

            <div className="panel panel--pad contact-page__note" data-reveal>
              <span className="mono dim">What happens next</span>
              <p>
                Messages arrive in the private dashboard inbox. Replies come from the address you provide.
                No newsletters, no lists.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
