import EntityManager from "./EntityManager.jsx";
import { range } from "../lib/format.js";

export default function AdminEducation() {
  return (
    <EntityManager
      entity="education"
      code="05"
      title="Education"
      singular="Qualification"
      description="Degrees, courses and qualifications. Shown on the about page, journey page and resume."
      defaults={{ institution: "", qualification: "", startDate: "", endDate: "", description: "" }}
      fields={[
        { key: "qualification", label: "Qualification", placeholder: "B.Tech, Computer Science" },
        { key: "institution", label: "Institution", placeholder: "University or school" },
        { key: "startDate", label: "Start date", type: "month" },
        { key: "endDate", label: "End date", type: "month" },
        { key: "description", label: "Description", type: "textarea", wide: true, rows: 3 },
      ]}
      columns={[
        {
          key: "qualification",
          label: "Qualification",
          render: (item) => (
            <span className="cell-stack">
              <strong>{item.qualification}</strong>
              <span className="mono dim">{item.institution}</span>
            </span>
          ),
        },
        { key: "dates", label: "Period", mono: true, render: (item) => range(item.startDate, item.endDate, false) },
      ]}
      emptyCopy="Add a qualification to populate education sections."
    />
  );
}
