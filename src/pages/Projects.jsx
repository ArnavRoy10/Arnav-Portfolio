import { useEffect, useMemo, useState } from "react";
import PageHeader from "../components/PageHeader.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import EmptyState from "../components/EmptyState.jsx";
import Seo from "../components/Seo.jsx";
import { api } from "../lib/api.js";

export default function Projects() {
  const [data, setData] = useState({ projects: [], categories: [] });
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [layout, setLayout] = useState("grid");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .projects({ q: debounced, category, sort })
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setData({ projects: [], categories: [] });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debounced, category, sort]);

  const counts = useMemo(() => data.projects.length, [data.projects]);

  return (
    <div className="page">
      <Seo
        title="Projects — Arnav Roy"
        description="Published case files: SaaS platforms, full-stack products and experiments."
      />
      <PageHeader
        code="02"
        label="Projects"
        title={
          <>
            Case files, <em>declassified.</em>
          </>
        }
        intro="Every published project, with the problem, the build and the stack behind it. Drafts stay sealed until they're ready."
        meta={`${counts} visible`}
      />

      <section className="section">
        <div className="container">
          <div className="filters" data-reveal>
            <div className="filters__search">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.5" />
                <path d="M10.5 10.5 14 14" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search projects, stacks, keywords…"
                aria-label="Search projects"
              />
            </div>

            <div className="filters__chips">
              {["All", ...data.categories].map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`chip ${category === item ? "is-active" : ""}`}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="filters__right">
              <label className="select">
                <span className="mono dim">Sort</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="title">A–Z</option>
                  <option value="featured">Featured</option>
                </select>
              </label>

              <div className="view-toggle" role="group" aria-label="Layout">
                <button
                  type="button"
                  className={layout === "grid" ? "is-active" : ""}
                  onClick={() => setLayout("grid")}
                  aria-label="Grid view"
                >
                  <svg viewBox="0 0 16 16">
                    <rect x="2" y="2" width="5" height="5" />
                    <rect x="9" y="2" width="5" height="5" />
                    <rect x="2" y="9" width="5" height="5" />
                    <rect x="9" y="9" width="5" height="5" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={layout === "list" ? "is-active" : ""}
                  onClick={() => setLayout("list")}
                  aria-label="List view"
                >
                  <svg viewBox="0 0 16 16">
                    <path d="M2 4h12M2 8h12M2 12h12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className={`project-grid project-grid--${layout}`}>
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="skeleton-card" />
              ))}
            </div>
          ) : data.projects.length ? (
            <div className={`project-grid project-grid--${layout}`}>
              {data.projects.map((project, index) => (
                <ProjectCard key={project.id} project={project} index={index} variant={layout} />
              ))}
            </div>
          ) : (
            <EmptyState
              code={debounced || category !== "All" ? "NO MATCH" : "ARCHIVE SEALED"}
              title={debounced || category !== "All" ? "Nothing matches that filter" : "Projects are being declassified"}
            >
              {debounced || category !== "All"
                ? "Try a different keyword or clear the category filter."
                : "Published projects will appear here. Draft case files stay private until they are verified and published from the dashboard."}
            </EmptyState>
          )}
        </div>
      </section>
    </div>
  );
}
