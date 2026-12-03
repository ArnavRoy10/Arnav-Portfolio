import EntityManager from "./EntityManager.jsx";
import { range } from "../lib/format.js";

export default function AdminExperience() {
  return (
    <div className="admin-stack">
      <EntityManager
        entity="experience"
        code="04"
        title="Experience"
        singular="Role"
        description="Work history and milestones. Entries appear on the journey page, the resume and the home timeline scene."
        defaults={{
          organization: "",
          role: "",
          startDate: "",
          endDate: "",
          current: 0,
          description: "",
        }}
        fields={[
          { key: "role", label: "Role / title", placeholder: "Full-Stack Developer" },
          { key: "organization", label: "Organization", placeholder: "Company or team" },
          { key: "startDate", label: "Start date", type: "month" },
          { key: "endDate", label: "End date", type: "month", hint: "Leave blank while current." },
          { key: "current", label: "Current role", type: "toggle" },
          { key: "description", label: "Description", type: "textarea", wide: true, rows: 4 },
        ]}
        columns={[
          {
            key: "role",
            label: "Role",
            render: (item) => (
              <span className="cell-stack">
                <strong>{item.role}</strong>
                <span className="mono dim">{item.organization}</span>
              </span>
            ),
          },
          {
            key: "dates",
            label: "Period",
            mono: true,
            render: (item) => range(item.startDate, item.endDate, item.current),
          },
        ]}
        emptyCopy="Add roles as they happen — nothing is invented for you."
      />

      <EntityManager
        entity="certifications"
        code="04b"
        title="Certifications"
        singular="Certification"
        description="Verified courses and credentials shown alongside the timeline."
        defaults={{ title: "", issuer: "", date: "", url: "" }}
        fields={[
          { key: "title", label: "Certification title", placeholder: "Meta Front-End Developer" },
          { key: "issuer", label: "Issuer" },
          { key: "date", label: "Date", type: "date" },
          { key: "url", label: "Verification URL", wide: true },
        ]}
        columns={[
          { key: "title", label: "Title", render: (item) => <strong>{item.title}</strong> },
          { key: "issuer", label: "Issuer", mono: true },
          { key: "date", label: "Date", mono: true },
        ]}
      />
    </div>
  );
}
