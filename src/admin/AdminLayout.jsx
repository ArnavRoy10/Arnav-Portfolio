import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api.js";
import { DialogProvider, ToastProvider, useToast } from "./ui.jsx";

const NAV = [
  { to: "/admin/dashboard", label: "Overview", code: "00" },
  { to: "/admin/projects", label: "Projects", code: "01" },
  { to: "/admin/profile", label: "Profile", code: "02" },
  { to: "/admin/skills", label: "Skills", code: "03" },
  { to: "/admin/experience", label: "Experience", code: "04" },
  { to: "/admin/education", label: "Education", code: "05" },
  { to: "/admin/media", label: "Media", code: "06" },
  { to: "/admin/messages", label: "Messages", code: "07" },
  { to: "/admin/settings", label: "Settings", code: "08" },
];

export default function AdminLayout() {
  return (
    <ToastProvider>
      <DialogProvider>
        <AdminShell />
      </DialogProvider>
    </ToastProvider>
  );
}

function AdminShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [search, setSearch] = useState("");
  const profileRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .session()
      .then(({ user: sessionUser }) => {
        if (!active) return;
        if (!sessionUser) {
          navigate("/admin/login", { replace: true, state: { from: location.pathname } });
          return;
        }
        setUser(sessionUser);
      })
      .catch(() => {
        if (active) navigate("/admin/login", { replace: true });
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [navigate, location.pathname]);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    api.admin
      .stats()
      .then((data) => {
        if (active) setUnread(data.stats.unread || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) setProfileOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      /* session may already be gone */
    }
    toast.success("Signed out.");
    navigate("/admin/login", { replace: true });
  };

  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/admin/projects?q=${encodeURIComponent(search.trim())}`);
  };

  if (checking) {
    return (
      <div className="admin-boot">
        <div className="admin-boot__inner">
          <span className="mono dim">Authenticating session</span>
          <span className="admin-boot__bar">
            <i />
          </span>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className={`admin ${menuOpen ? "is-menu-open" : ""}`}>
      <aside className="admin__sidebar">
        <Link to="/admin/dashboard" className="admin__brand">
          <span className="brand__mark">AR</span>
          <span>
            <strong>Control</strong>
            <span className="mono">Admin console</span>
          </span>
        </Link>

        <nav className="admin__nav" aria-label="Admin">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `admin__navLink ${isActive ? "is-active" : ""}`}
            >
              <span className="mono">{item.code}</span>
              {item.label}
              {item.label === "Messages" && unread ? <span className="admin__badge">{unread}</span> : null}
            </NavLink>
          ))}
        </nav>

        <div className="admin__sidebarFoot">
          <Link to="/" className="mono">
            ↗ View public site
          </Link>
          <button type="button" onClick={logout} className="mono admin__logout">
            Sign out
          </button>
        </div>
      </aside>

      <div className="admin__main">
        <header className="admin__topbar">
          <button
            type="button"
            className="admin__burger"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label="Toggle navigation"
          >
            <span />
            <span />
            <span />
          </button>

          <form className="admin__search" onSubmit={submitSearch}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M10.5 10.5 14 14" />
            </svg>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search projects and content…"
              aria-label="Search admin content"
            />
            <span className="mono dim">↵</span>
          </form>

          <div className="admin__topActions">
            <Link to="/admin/messages" className="admin__iconBtn" aria-label={`${unread} unread messages`}>
              <svg viewBox="0 0 16 16">
                <path d="M2 4h12v8H2z" />
                <path d="m2 4 6 5 6-5" />
              </svg>
              {unread ? <span className="admin__dot" /> : null}
            </Link>

            <div className="admin__profile" ref={profileRef}>
              <button
                type="button"
                className="admin__profileBtn"
                onClick={() => setProfileOpen((value) => !value)}
                aria-expanded={profileOpen}
              >
                <span className="admin__avatar">{user.name?.slice(0, 1) || "A"}</span>
                <span className="admin__profileName">
                  <strong>{user.name}</strong>
                  <span className="mono">Administrator</span>
                </span>
              </button>

              {profileOpen ? (
                <div className="admin__dropdown">
                  <span className="mono dim">{user.email}</span>
                  <Link to="/admin/profile">Edit profile</Link>
                  <Link to="/admin/settings">Website settings</Link>
                  <button type="button" onClick={logout}>
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <div className="admin__content">
          <Outlet />
        </div>
      </div>

      {menuOpen ? <div className="admin__scrim" onClick={() => setMenuOpen(false)} /> : null}
    </div>
  );
}
