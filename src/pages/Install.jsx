import { useEffect, useState } from "react";
import PageHeader from "../components/PageHeader.jsx";
import Seo from "../components/Seo.jsx";

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

const STEPS = [
  {
    title: "iPhone & iPad",
    body: "Open this page in Safari, tap the Share button, then “Add to Home Screen”.",
  },
  {
    title: "Android",
    body: "In Chrome, use the ⋮ menu → “Install app”, or the button on this page.",
  },
  {
    title: "Desktop",
    body: "Chrome or Edge: click the install icon in the address bar, or the button on this page.",
  },
];

export default function Install() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    setInstalled(isStandalone());

    const onPrompt = (event) => {
      event.preventDefault();
      setPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  }

  return (
    <div className="page">
      <Seo
        title="Install the app — Arnav Roy"
        description="Install this portfolio as an app: full screen, its own icon, no store and no download."
      />
      <PageHeader
        code="APP"
        label="Install"
        title={
          <>
            Keep it <em>on the home screen.</em>
          </>
        }
        intro="This portfolio installs straight from the browser — no store, no download, no update to chase. Scan the code with your phone, or install it right here."
        meta="iOS · Android · Desktop"
      />

      <section className="section" id="steps">
        <div className="container install">
          <div className="install__card panel panel--pad" data-reveal>
            <span className="hud-label">Scan to open on a phone</span>
            <div className="install__qr">
              <img
                src="/app/qr.svg"
                alt="QR code that opens the install page on a phone"
                width="240"
                height="240"
              />
            </div>
            <p className="mono dim install__url">{origin ? `${origin}/install` : "…"}</p>
          </div>

          <div className="install__body" data-reveal>
            <div className="install__action">
              {/* The button only exists when the browser has actually offered a
                  prompt; a disabled one would just be a dead end. Safari never
                  fires it, so those visitors follow the steps below. */}
              {prompt && !installed ? (
                <button type="button" className="btn btn--solid" onClick={install}>
                  Install app
                </button>
              ) : null}
              {installed ? (
                <p className="mono install__state">
                  <span className="dot" /> Already installed — you are running the app now.
                </p>
              ) : (
                <p className="mono dim install__hint">
                  {prompt
                    ? "One click adds it to your device."
                    : "No one-click prompt here yet — use the steps below. On iPhone that is Share → Add to Home Screen."}
                </p>
              )}
            </div>

            <ol className="install__steps">
              {STEPS.map((step) => (
                <li key={step.title}>
                  <span className="mono install__stepTitle">{step.title}</span>
                  <p className="muted">{step.body}</p>
                </li>
              ))}
            </ol>

            <p className="mono dim install__note">
              Installed copies open full screen with the current projects, and the install page itself is
              crawlable at /install.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
