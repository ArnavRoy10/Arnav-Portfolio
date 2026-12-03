import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Loader from "../components/Loader.jsx";
import Seo from "../components/Seo.jsx";
import { api } from "../lib/api.js";
import { FrameSequence, prefersStill } from "../lib/frames.js";
import { useSite } from "../lib/site-context.jsx";
import {
  SceneAbout,
  SceneContact,
  SceneExperience,
  SceneIntro,
  SceneProjects,
  SceneSkills,
} from "../home/scenes.jsx";

export default function Home() {
  const { profile, settings, skills, skillCategories, loading, site } = useSite();
  const counts = site?.counts || { publishedProjects: 0, skills: 0 };
  const experience = site?.experience || [];
  const certifications = site?.certifications || [];

  const [frameProgress, setFrameProgress] = useState(0);
  const [framesReady, setFramesReady] = useState(false);
  const [minTime, setMinTime] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [activeScene, setActiveScene] = useState(0);
  const [projects, setProjects] = useState([]);
  const [reduced, setReduced] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const [still] = useState(prefersStill);
  // Small screens cannot fit a scene in one viewport; stacking the scenes keeps
  // their copy readable instead of clipping it inside a scrollable stage.
  // Metered connections get the same stacked layout, which needs no gsap.
  const staticMode = reduced || narrow || still;

  const journeyRef = useRef(null);
  const canvasRef = useRef(null);
  const beamRef = useRef(null);
  const sceneRefs = useRef([]);
  const sceneDefsRef = useRef([]);
  const seqRef = useRef(null);
  const progressRef = useRef(null);
  const journeyLibRef = useRef(null);

  // Fetch gsap during the boot loader so the journey is ready when it clears;
  // keeping it out of the initial bundle is what makes first paint cheaper.
  // The stacked layout never scrubs a scroll journey, so phones, reduced-motion
  // and data-saver visitors skip the request entirely.
  useEffect(() => {
    const staticLayout =
      window.matchMedia("(max-width: 900px)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      prefersStill();
    if (staticLayout) return undefined;
    journeyLibRef.current = import("../lib/scroll-journey.js");
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const small = window.matchMedia("(max-width: 900px)");
    const sync = () => {
      setReduced(motion.matches);
      setNarrow(small.matches);
    };
    sync();
    motion.addEventListener("change", sync);
    small.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      small.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const toTop = () => {
      const html = document.documentElement;
      const previous = html.style.scrollBehavior;
      html.style.scrollBehavior = "auto";
      window.scrollTo(0, 0);
      html.style.scrollBehavior = previous;
    };
    toTop();
    const settle = setTimeout(toTop, 120);
    window.addEventListener("load", toTop, { once: true });
    const timer = setTimeout(() => setMinTime(true), 1200);
    return () => {
      clearTimeout(settle);
      clearTimeout(timer);
      window.removeEventListener("load", toTop);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const sequence = new FrameSequence({
      onProgress: (progress) => {
        if (alive) setFrameProgress(progress);
      },
    });
    seqRef.current = sequence;
    sequence.mount(canvasRef.current);
    sequence.mountBeam(beamRef.current);
    sequence.preloadCritical().then(() => {
      if (alive) setFramesReady(true);
    });

    return () => {
      alive = false;
      sequence.dispose();
      seqRef.current = null;
    };
  }, []);

  useEffect(() => {
    api
      .projects({ sort: "featured" })
      .then((data) => setProjects(data.projects || []))
      .catch(() => setProjects([]));
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-locked", showLoader);
    return () => document.body.classList.remove("is-locked");
  }, [showLoader]);

  useEffect(() => {
    if (!framesReady || loading || !minTime) return undefined;
    setLoaderDone(true);
    const timer = setTimeout(() => setShowLoader(false), 800);
    return () => clearTimeout(timer);
  }, [framesReady, loading, minTime]);

  // Safety net: never hold the page hostage if the network stalls.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFramesReady(true);
      setMinTime(true);
    }, 7000);
    return () => clearTimeout(timer);
  }, []);

  const paint = useCallback((progress) => {
    seqRef.current?.setProgress(progress);
    const total = sceneDefsRef.current.length || 1;
    const position = progress * (total - 1);

    sceneRefs.current.forEach((element, index) => {
      if (!element) return;
      const delta = position - index;
      const distance = Math.abs(delta);
      const opacity = distance < 0.6 ? 1 - distance / 0.6 : 0;
      element.style.opacity = opacity.toFixed(3);
      element.style.transform = `translate3d(0, ${(-delta * 38).toFixed(1)}px, 0)`;
      element.style.pointerEvents = distance < 0.32 ? "auto" : "none";
      element.inert = distance >= 0.32;
    });

    const nearest = Math.round(position);
    setActiveScene((current) => (current === nearest ? current : nearest));

    if (progressRef.current) {
      progressRef.current.style.transform = `scaleY(${progress})`;
    }
  }, []);

  const goToSceneByKey = useCallback((key) => {
    const index = sceneDefsRef.current.findIndex((scene) => scene.key === key);
    if (index >= 0) goToSceneRef.current?.(index);
  }, []);

  const enabled = (key) => settings.sections?.[key] !== false;

  const sceneDefs = [
    { key: "intro", label: "Intro", node: <SceneIntro profile={profile} counts={counts} goTo={goToSceneByKey} /> },
    enabled("about") && {
      key: "about",
      label: "About",
      node: (
        <SceneAbout
          profile={profile}
          skills={skills}
          categories={skillCategories}
          goTo={goToSceneByKey}
        />
      ),
    },
    enabled("skills") && {
      key: "skills",
      label: "Skills",
      node: <SceneSkills skills={skills} categories={skillCategories} />,
    },
    enabled("projects") && {
      key: "projects",
      label: "Work",
      node: <SceneProjects projects={projects} goTo={goToSceneByKey} />,
    },
    enabled("experience") && {
      key: "experience",
      label: "Journey",
      node: <SceneExperience experience={experience} certifications={certifications} />,
    },
    enabled("contact") && {
      key: "contact",
      label: "Contact",
      node: <SceneContact profile={profile} />,
    },
  ].filter(Boolean);

  useLayoutEffect(() => {
    sceneDefsRef.current = sceneDefs;
  });

  useEffect(() => {
    if (showLoader) return undefined;
    if (staticMode) return undefined;

    const html = document.documentElement;
    const previous = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    html.style.scrollBehavior = previous;

    // Show the first scene right away; the trigger takes over once gsap lands.
    paint(0);

    let trigger = null;
    let cancelled = false;
    (journeyLibRef.current || import("../lib/scroll-journey.js"))
      .then(({ createJourney }) => {
        if (cancelled) return;
        trigger = createJourney(journeyRef.current, paint);
        if (trigger) paint(trigger.progress || 0);
      })
      .catch(() => {
        /* the page stays readable without scroll scrubbing */
      });

    return () => {
      cancelled = true;
      trigger?.kill();
    };
  }, [showLoader, staticMode, paint, sceneDefs.length]);

  // Stacked layout (phones): scrub the same frame sequence from page scroll so
  // the background still moves, while CSS owns scene visibility.
  useEffect(() => {
    if (!staticMode) return undefined;
    const journey = journeyRef.current;
    if (!journey) return undefined;

    let queued = 0;
    const paintFrame = () => {
      queued = 0;
      const rect = journey.getBoundingClientRect();
      const max = rect.height - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, -rect.top / max)) : 0;
      seqRef.current?.setProgress(progress);
    };
    const queue = () => {
      if (!queued) queued = requestAnimationFrame(paintFrame);
    };

    paintFrame();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(queued);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [staticMode, showLoader]);

  const goToScene = useCallback(
    (index) => {
      const scene = sceneRefs.current[index];
      if (staticMode) {
        scene?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const journey = journeyRef.current;
      if (!journey) return;
      const total = sceneDefsRef.current.length || 1;
      const max = journey.offsetHeight - window.innerHeight;
      const top = journey.offsetTop + (max * index) / Math.max(1, total - 1);
      window.scrollTo({ top, behavior: "smooth" });
    },
    [staticMode],
  );

  const goToSceneRef = useRef(goToScene);
  goToSceneRef.current = goToScene;

  const percent = Math.min(100, Math.round(frameProgress * 92 + (loading ? 0 : 8)));

  return (
    <>
      <Seo
        title={settings.site_title || `${profile?.name || "Arnav Roy"} — Portfolio`}
        description={settings.seo_description}
      />

      {showLoader ? (
        <Loader
          progress={percent}
          done={loaderDone}
          sceneReady={framesReady}
          label={profile?.name || "Arnav Roy"}
        />
      ) : null}

      <div
        className={`journey ${staticMode ? "is-static" : ""}`}
        ref={journeyRef}
        style={staticMode ? undefined : { height: `calc(${sceneDefs.length} * 100vh)` }}
      >
        <div className="journey__stage">
          <canvas ref={canvasRef} className="journey__canvas" aria-hidden="true" />
          <div className="journey__scrim" aria-hidden="true" />
          <div className="journey__grain" aria-hidden="true" />
          <canvas ref={beamRef} className="journey__beam" aria-hidden="true" />

          <div className="journey__scenes">
            {sceneDefs.map((scene, index) => (
              <section
                className="scene"
                key={scene.key}
                ref={(element) => {
                  sceneRefs.current[index] = element;
                }}
                aria-label={scene.label}
              >
                {scene.node}
              </section>
            ))}
          </div>

          <div className="journey__rail">
            {sceneDefs.map((scene, index) => (
              <button
                key={scene.key}
                type="button"
                className={`journey__tick ${activeScene === index ? "is-active" : ""}`}
                onClick={() => goToScene(index)}
              >
                <span className="mono">{String(index + 1).padStart(2, "0")}</span>
                <span>{scene.label}</span>
              </button>
            ))}
            <span className="journey__bar" aria-hidden="true">
              <i ref={progressRef} />
            </span>
          </div>
        </div>
      </div>

      <section className="home-outro">
        <div className="container">
          <div className="home-outro__head" data-reveal>
            <span className="hud-label">Continue</span>
            <h2>
              Take the <em>longer route.</em>
            </h2>
          </div>
          <div className="home-outro__grid">
            {[
              { to: "/about", title: "About", copy: "The story, the philosophy and what I'm building toward." },
              { to: "/projects", title: "Projects", copy: "Every published case file with the process behind it." },
              { to: "/resume", title: "Resume", copy: "A printable overview of skills, education and work." },
              { to: "/contact", title: "Contact", copy: "Open a channel — projects, collaborations, or a hello." },
            ].map((item, index) => (
              <Link key={item.to} to={item.to} className="outro-card" data-reveal style={{ "--d": `${index * 80}ms` }}>
                <span className="mono dim">{String(index + 1).padStart(2, "0")}</span>
                <h3>{item.title}</h3>
                <p>{item.copy}</p>
                <span className="outro-card__arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
