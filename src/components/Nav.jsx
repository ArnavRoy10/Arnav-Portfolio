import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import Brand from "./Brand.jsx";
import { visibleLinks } from "../lib/navigation.js";
import { useSite } from "../lib/site-context.jsx";

export default function Nav() {
  const { settings } = useSite();
  const links = visibleLinks(settings.sections);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-locked", open);
    return () => document.body.classList.remove("is-locked");
  }, [open]);

  return (
    <>
      <header className={`nav ${scrolled ? "is-scrolled" : ""} ${open ? "is-open" : ""}`}>
        <div className="nav__inner container">
          <Brand />

          <nav className="nav__links" aria-label="Primary">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => `nav__link ${isActive ? "is-active" : ""}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="nav__actions">
            <span className="nav__status mono">
              <span className="dot" /> Online
            </span>
            <Link to="/contact" className="btn btn--sm nav__cta">
              Contact
            </Link>
            <button
              type="button"
              className="nav__burger"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div className={`mobile-menu ${open ? "is-open" : ""}`}>
        <div className="container">
          <p className="hud-label">Index</p>
          <nav aria-label="Mobile">
            {[{ to: "/", label: "Home" }, ...links, { to: "/contact", label: "Contact" }].map(
              (link, index) => (
                <NavLink key={link.to} to={link.to} className="mobile-menu__link">
                  <span className="mono">0{index + 1}</span>
                  {link.label}
                </NavLink>
              ),
            )}
          </nav>
          <div className="mobile-menu__foot">
            <Link to="/admin" className="mono">
              Admin access
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
