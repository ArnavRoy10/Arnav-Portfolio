/**
 * First-run content. Inserted only when the tables are empty, so running the
 * setup again never overwrites anything edited in the admin.
 */
import { collection, T } from "./db.js";

const DEFAULT_SETTINGS = {
  site_title: "Arnav Roy — Vibe Coder & Full-Stack Developer",
  site_description:
    "Portfolio of Arnav Roy — AI-powered full-stack developer building web apps, SaaS products and interactive 3D experiences.",
  accent: "#35e6ff",
  accent_secondary: "#2b6bff",
  footer_text: "Designed and built by Arnav Roy. Powered by AI, curiosity and a lot of late nights.",
  seo_title: "Arnav Roy — Vibe Coder & Full-Stack Developer",
  seo_description:
    "Full-stack developer from Assam, India. Building AI-powered products, SaaS platforms and interactive 3D experiences.",
  sections: JSON.stringify({ about: true, skills: true, projects: true, experience: true, contact: true }),
  theme: "dark",
  favicon: "",
};

const SKILLS = [
  ["JavaScript", "Languages", 4],
  ["TypeScript", "Languages", 4],
  ["HTML", "Languages", 5],
  ["CSS", "Languages", 5],
  ["React", "Frontend", 4],
  ["Next.js", "Frontend", 4],
  ["Tailwind CSS", "Frontend", 4],
  ["Three.js", "Frontend", 3],
  ["React Three Fiber", "Frontend", 3],
  ["Framer Motion", "Frontend", 3],
  ["Node.js", "Backend", 4],
  ["Express.js", "Backend", 3],
  ["REST APIs", "Backend", 4],
  ["Authentication", "Backend", 4],
  ["MongoDB", "Databases", 3],
  ["PostgreSQL", "Databases", 3],
  ["Supabase", "Databases", 4],
  ["Git", "Tools", 4],
  ["GitHub", "Tools", 4],
  ["Figma", "Tools", 4],
  ["AI-assisted development", "Other", 5],
  ["Vibe coding", "Other", 5],
];

const DRAFT_PROJECTS = [
  {
    slug: "borrowbuddy",
    title: "BorrowBuddy",
    short: "A peer-to-peer borrowing and lending platform for things people already own.",
    description:
      "BorrowBuddy is a community borrowing platform where people list the things they own and borrow what they need from people nearby instead of buying new. The project is in development — description, screenshots and links are being completed.",
    category: "Full-Stack Development",
    status: "In Development",
    liveUrl: "",
    order: 0,
  },
  {
    slug: "classpilothub",
    title: "ClassPilotHub",
    short: "An all-in-one coaching management and tutor discovery platform.",
    description:
      "ClassPilotHub brings coaching centres and independent tutors into one place: students, teachers, attendance, fees, tests, results and tutor discovery. Live at classpilothub.me.",
    category: "SaaS",
    status: "In Development",
    liveUrl: "https://classpilothub.me",
    order: 1,
  },
];

export async function seed() {
  if (!(await T.profile.get({ id: 1 }))) {
    await T.profile.insert(
      {
        name: "Arnav Roy",
        initials: "AR",
        title: "Vibe Coder · AI-Powered Full-Stack Developer",
        tagline:
          "I turn ideas into reality through AI, code and creativity — building digital experiences, intelligent applications and products that push beyond imagination.",
        bio: "I'm a vibe coder and AI-powered product builder who turns ideas into functional digital experiences. I enjoy experimenting with AI tools, designing modern interfaces, and building web applications that solve real-world problems — including BorrowBuddy, a community borrowing platform, and ClassPilotHub, a coaching management and discovery platform.",
        about_secondary:
          "I combine creativity, problem-solving and AI-assisted development to bring concepts to life, from UI design and frontend work to backend systems, databases and interactive 3D experiences. I'm constantly learning, building and exploring new technology.",
        email: "",
        location: "Assam, India",
        availability: "Open to freelance & new opportunities",
        avatar: "",
        resume_url: "",
        socials: JSON.stringify([
          { label: "GitHub", href: "https://github.com/ArnavRoy10" },
          { label: "Instagram", href: "https://www.instagram.com/arnav_09865/" },
        ]),
        updated_at: new Date().toISOString(),
      },
      1,
    );
  }

  // Only fills in settings that do not exist yet, so edits are never overwritten.
  const settings = await collection("settings");
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await settings.updateOne({ _id: key }, { $setOnInsert: { value } }, { upsert: true });
  }

  const categories = ["Languages", "Frontend", "Backend", "Databases", "Tools", "Other"];
  for (const [index, name] of categories.entries()) {
    if (!(await T.skillCategories.get({ name }))) await T.skillCategories.insert({ name, sort_order: index });
  }

  if (!(await T.skills.count())) {
    for (const [index, [name, category, level]] of SKILLS.entries()) {
      await T.skills.insert({ name, category, level, visible: 1, sort_order: index });
    }
  }

  if (!(await T.projects.count())) {
    for (const draft of DRAFT_PROJECTS) {
      await T.projects.insert({
        slug: draft.slug,
        title: draft.title,
        short_description: draft.short,
        description: draft.description,
        category: draft.category,
        status: draft.status,
        live_url: draft.liveUrl,
        sort_order: draft.order,
      });
    }
  }
}
