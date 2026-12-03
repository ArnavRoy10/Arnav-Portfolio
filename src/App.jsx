import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import SiteLayout from "./components/SiteLayout.jsx";
import Home from "./pages/Home.jsx";
import About from "./pages/About.jsx";
import Projects from "./pages/Projects.jsx";
import ProjectDetail from "./pages/ProjectDetail.jsx";
import Skills from "./pages/Skills.jsx";
import Experience from "./pages/Experience.jsx";
import Resume from "./pages/Resume.jsx";
import Install from "./pages/Install.jsx";
import Contact from "./pages/Contact.jsx";
import NotFound from "./pages/NotFound.jsx";

const AdminLogin = lazy(() => import("./admin/Login.jsx"));
const AdminLayout = lazy(() => import("./admin/AdminLayout.jsx"));
const Dashboard = lazy(() => import("./admin/Dashboard.jsx"));
const AdminProjects = lazy(() => import("./admin/AdminProjects.jsx"));
const ProjectForm = lazy(() => import("./admin/ProjectForm.jsx"));
const AdminProfile = lazy(() => import("./admin/AdminProfile.jsx"));
const AdminSkills = lazy(() => import("./admin/AdminSkills.jsx"));
const AdminExperience = lazy(() => import("./admin/AdminExperience.jsx"));
const AdminEducation = lazy(() => import("./admin/AdminEducation.jsx"));
const AdminMedia = lazy(() => import("./admin/AdminMedia.jsx"));
const AdminMessages = lazy(() => import("./admin/AdminMessages.jsx"));
const AdminSettings = lazy(() => import("./admin/AdminSettings.jsx"));

const Loading = () => (
  <div className="route-loading" role="status" aria-live="polite">
    <span className="mono">Loading module…</span>
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:slug" element={<ProjectDetail />} />
          <Route path="skills" element={<Skills />} />
          <Route path="experience" element={<Experience />} />
          <Route path="resume" element={<Resume />} />
          <Route path="install" element={<Install />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="projects" element={<AdminProjects />} />
          <Route path="projects/new" element={<ProjectForm />} />
          <Route path="projects/:id/edit" element={<ProjectForm />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="skills" element={<AdminSkills />} />
          <Route path="experience" element={<AdminExperience />} />
          <Route path="education" element={<AdminEducation />} />
          <Route path="media" element={<AdminMedia />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
