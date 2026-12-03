/** Shared public navigation. `section` ties a link to the visibility toggle. */
export const NAV_LINKS = [
  { to: "/about", label: "About", section: "about" },
  { to: "/projects", label: "Projects", section: "projects" },
  { to: "/skills", label: "Skills", section: "skills" },
  { to: "/experience", label: "Journey", section: "experience" },
  { to: "/resume", label: "Resume" },
];

export const visibleLinks = (sections = {}) =>
  NAV_LINKS.filter((link) => !link.section || sections[link.section] !== false);
