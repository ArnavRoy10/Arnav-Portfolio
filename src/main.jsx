import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { SiteProvider } from "./lib/site-context.jsx";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/site.css";
import "./styles/install.css";
import "./styles/admin.css";

// The home page runs its own cinematic scroll journey; never restore an old
// offset from a previous visit or reload.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

// Installable app: the worker is what lets Chrome offer its install prompt and
// keeps the installed copy opening without a connection. Production only, so a
// rebuild in development never serves a stale cached shell.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <SiteProvider>
        <App />
      </SiteProvider>
    </BrowserRouter>
  </StrictMode>,
);
