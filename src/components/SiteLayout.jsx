import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Cursor from "./Cursor.jsx";
import Footer from "./Footer.jsx";
import Nav from "./Nav.jsx";

export default function SiteLayout() {
  const location = useLocation();
  const isHome = location.pathname === "/";

  useEffect(() => {
    if (!isHome) window.scrollTo(0, 0);
  }, [location.pathname, isHome]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );

    const seen = new WeakSet();
    const scan = () => {
      document.querySelectorAll("[data-reveal]:not(.is-in)").forEach((element) => {
        if (seen.has(element)) return;
        seen.add(element);
        observer.observe(element);
      });
    };

    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [location.pathname]);

  return (
    <>
      <Cursor />
      {!isHome ? <div className="site-bg" aria-hidden="true" /> : null}
      <Nav />
      <main className={`site-main ${isHome ? "site-main--home" : ""}`} key={location.pathname}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
