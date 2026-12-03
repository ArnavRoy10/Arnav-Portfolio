import { Link } from "react-router-dom";
import Brand from "./Brand.jsx";
import { visibleLinks } from "../lib/navigation.js";
import { useSite } from "../lib/site-context.jsx";

export default function Footer() {
  const { profile, settings } = useSite();
  const socials = profile?.socials || [];
  const links = visibleLinks(settings.sections);

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Brand subtitle={profile?.title || "Developer"} />
            <p className="muted footer__note">
              {profile?.availability || "Open to new opportunities"} — {profile?.location || "India"}
            </p>
          </div>

          <nav className="footer__nav" aria-label="Footer">
            <p className="mono footer__heading">Navigate</p>
            {links.map((link) => (
              <Link key={link.to} to={link.to}>
                {link.label}
              </Link>
            ))}
            <Link to="/contact">Contact</Link>
            <Link to="/install">Install app</Link>
          </nav>

          <div className="footer__nav">
            <p className="mono footer__heading">Connect</p>
            {socials.map((social) => (
              <a key={social.href} href={social.href} target="_blank" rel="noreferrer noopener">
                {social.label}
                <span className="mono footer__arrow">↗</span>
              </a>
            ))}
            {profile?.email ? <a href={`mailto:${profile.email}`}>{profile.email}</a> : null}
          </div>
        </div>

        <div className="footer__bottom">
          <p className="mono">© {new Date().getFullYear()} {profile?.name || "Arnav Roy"}</p>
          <p className="mono footer__system">
            <span className="dot" /> System operational · v1.0
          </p>
          <div className="footer__legal">
            <Link to="/admin" className="mono">Admin</Link>
            <span className="mono">Built with React · Three.js · Bun</span>
          </div>
        </div>
        {settings.footer_text ? <p className="footer__fine mono">{settings.footer_text}</p> : null}
      </div>
    </footer>
  );
}
