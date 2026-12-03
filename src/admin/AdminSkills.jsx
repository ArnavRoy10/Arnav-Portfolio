import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import EntityManager from "./EntityManager.jsx";
import { levelLabel } from "../lib/format.js";

export default function AdminSkills() {
  const [categories, setCategories] = useState(["Languages", "Frontend", "Backend", "Databases", "Tools", "Other"]);

  useEffect(() => {
    api.admin
      .settings()
      .then(({ skillCategories }) => {
        const names = skillCategories.map((category) => category.name);
        if (names.length) setCategories(names);
      })
      .catch(() => {});
  }, []);

  return (
    <EntityManager
      entity="skills"
      code="03"
      title="Skills"
      singular="Skill"
      description="Every visible skill feeds the public skills page and the home scene. Hidden skills stay in the dashboard."
      defaults={{ name: "", category: categories[0], level: 3, visible: 1 }}
      fields={[
        { key: "name", label: "Skill name", placeholder: "TypeScript" },
        { key: "category", label: "Category", type: "select", options: categories },
        { key: "level", label: "Proficiency (1–5)", type: "number", hint: "1 learning → 5 expert" },
        { key: "visible", label: "Visible", type: "toggle" },
      ]}
      columns={[
        { key: "name", label: "Skill", render: (item) => <strong>{item.name}</strong> },
        { key: "category", label: "Category", mono: true },
        {
          key: "level",
          label: "Level",
          render: (item) => (
            <span className="level">
              <span className="level__track">
                <i style={{ width: `${(item.level / 5) * 100}%` }} />
              </span>
              <span className="mono dim">{levelLabel(item.level)}</span>
            </span>
          ),
        },
      ]}
      emptyCopy="Add a skill to populate the capability map."
    />
  );
}
