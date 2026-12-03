import { useMemo, useState } from "react";
import PageHeader from "../components/PageHeader.jsx";
import Seo from "../components/Seo.jsx";
import { useSite } from "../lib/site-context.jsx";
import { levelLabel } from "../lib/format.js";

const DESCRIPTIONS = {
  Languages: "The syntax I write day to day.",
  Frontend: "Interfaces, animation and 3D on the web.",
  Backend: "Servers, APIs and the logic behind them.",
  Databases: "Data models, queries and persistence.",
  Tools: "The workshop: editors, design, version control.",
  Other: "The way I build with AI in the loop.",
};

export default function Skills() {
  const { skills, skillCategories } = useSite();
  const [filter, setFilter] = useState("All");

  const grouped = useMemo(() => {
    const map = new Map();
    for (const skill of skills) {
      if (!map.has(skill.category)) map.set(skill.category, []);
      map.get(skill.category).push(skill);
    }
    return map;
  }, [skills]);

  const categories = skillCategories.filter((category) => grouped.has(category));
  const visible = filter === "All" ? categories : categories.filter((category) => category === filter);
  const average =
    skills.length ? Math.round((skills.reduce((sum, skill) => sum + skill.level, 0) / skills.length) * 10) / 10 : 0;

  return (
    <div className="page">
      <Seo title="Skills — Arnav Roy" description="Languages, frontend, backend, databases and development tools." />
      <PageHeader
        code="03"
        label="Capabilities"
        title={
          <>
            The stack behind <em>the build.</em>
          </>
        }
        intro="A working map of the languages, frameworks and tools I use — kept current from the private dashboard, not a static resume list."
        meta={`${skills.length} technologies`}
      />

      <section className="section">
        <div className="container">
          <div className="skills-page__top" data-reveal>
            <div className="skills-page__stats">
              <div>
                <span className="mono dim">Tracked</span>
                <strong>{String(skills.length).padStart(2, "0")}</strong>
              </div>
              <div>
                <span className="mono dim">Categories</span>
                <strong>{String(categories.length).padStart(2, "0")}</strong>
              </div>
              <div>
                <span className="mono dim">Avg. proficiency</span>
                <strong>{average}/5</strong>
              </div>
            </div>

            <div className="filters__chips">
              {["All", ...categories].map((category) => (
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

          <div className="skill-groups">
            {visible.map((category) => (
              <section className="skill-group" key={category} data-reveal>
                <div className="skill-group__head">
                  <div>
                    <h2>{category}</h2>
                    <p className="muted">{DESCRIPTIONS[category] || "Additional technical skills."}</p>
                  </div>
                  <span className="mono dim">{grouped.get(category).length} entries</span>
                </div>

                <ul className="skill-group__list">
                  {grouped.get(category).map((skill) => (
                    <li key={skill.id}>
                      <div className="skill-group__row">
                        <span>{skill.name}</span>
                        <span className="mono dim">{levelLabel(skill.level)}</span>
                      </div>
                      <span className="skill-group__track">
                        <i style={{ width: `${(skill.level / 5) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
