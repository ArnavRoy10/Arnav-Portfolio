import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "./api.js";

const SiteContext = createContext(null);

export function SiteProvider({ children }) {
  const [state, setState] = useState({ site: null, loading: true, error: null });

  const load = useCallback(async () => {
    try {
      const site = await api.site();
      setState({ site, loading: false, error: null });
      if (site.settings?.accent) {
        document.documentElement.style.setProperty("--accent", site.settings.accent);
      }
      if (site.settings?.accent_secondary) {
        document.documentElement.style.setProperty("--accent-2", site.settings.accent_secondary);
      }
      if (site.settings?.favicon) {
        let icon = document.querySelector('link[rel="icon"]');
        if (!icon) {
          icon = document.createElement("link");
          icon.rel = "icon";
          document.head.appendChild(icon);
        }
        icon.href = site.settings.favicon;
      }
    } catch (error) {
      setState({ site: null, loading: false, error: error instanceof ApiError ? error.message : "Network error" });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo(
    () => ({
      ...state,
      profile: state.site?.profile || null,
      settings: state.site?.settings || {},
      reload: load,
      skills: state.site?.skills || [],
      skillCategories: state.site?.skillCategories || [],
    }),
    [state, load],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const context = useContext(SiteContext);
  if (!context) throw new Error("useSite must be used inside SiteProvider");
  return context;
}
