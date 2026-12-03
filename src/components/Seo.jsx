import { useEffect } from "react";

const ORIGIN = () => window.location.origin;

function setMeta(key, content, attr = "property") {
  let element = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

/**
 * Route metadata. The server already renders these tags for crawlers; this keeps
 * them correct while navigating inside the app.
 */
export default function Seo({ title, description, image = "/og-image.png", type = "website" }) {
  useEffect(() => {
    if (title) {
      document.title = title;
      setMeta("og:title", title);
      setMeta("twitter:title", title, "name");
    }

    if (description) {
      setMeta("description", description, "name");
      setMeta("og:description", description);
      setMeta("twitter:description", description, "name");
    }

    setMeta("og:type", type);
    setMeta("og:url", `${ORIGIN()}${window.location.pathname}`);
    setMeta("twitter:card", "summary_large_image", "name");

    const imageUrl = new URL(image, ORIGIN()).href;
    setMeta("og:image", imageUrl);
    setMeta("twitter:image", imageUrl, "name");

    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = `${ORIGIN()}${window.location.pathname}`;
  }, [title, description, image, type]);

  return null;
}
