import { useEffect, useRef } from "react";
import { prefersStill } from "../lib/frames.js";

/**
 * Full-screen boot sequence. The WebGL scene is decorative; the percentage is
 * driven by real asset/API progress passed in from the page.
 */
export default function Loader({ progress = 0, done = false, sceneReady = false, label = "Arnav Roy" }) {
  const canvasRef = useRef(null);
  const percent = Math.round(Math.min(100, Math.max(0, progress)));

  useEffect(() => {
    // The WebGL scene is decorative, so Three.js waits until the critical frame
    // sequence has downloaded instead of competing with it for bandwidth — and is
    // skipped entirely on metered or very slow connections.
    if (!sceneReady || prefersStill()) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let dispose;
    let cancelled = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    import("./loader-scene.js")
      .then(({ createLoaderScene }) => {
        if (!cancelled) dispose = createLoaderScene(canvas, { reduced });
      })
      .catch(() => {
        /* the text loader stays usable without the scene */
      });

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [sceneReady]);

  return (
    <div className={`loader ${done ? "is-done" : ""}`} role="status" aria-live="polite">
      <canvas ref={canvasRef} className="loader__canvas" aria-hidden="true" />
      <div className="loader__inner">
        <div className="loader__mark">
          {label.split(" ")[0]}
          <span>.</span>
        </div>
        <p className="loader__sub">Initialising digital environment</p>
        <div className="loader__bar" aria-hidden="true">
          <i style={{ width: `${percent}%` }} />
        </div>
        <div className="loader__meta">
          <span>Loading assets</span>
          <strong>{String(percent).padStart(3, "0")}%</strong>
        </div>
      </div>
    </div>
  );
}
