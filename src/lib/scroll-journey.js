import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Scroll-scrubbed journey driver for the home page. Lives in its own module so
 * gsap stays out of the initial bundle and can be fetched while the loader runs.
 */
export function createJourney(element, onProgress) {
  if (!element) return null;
  const trigger = ScrollTrigger.create({
    trigger: element,
    start: "top top",
    end: "bottom bottom",
    onUpdate: (self) => onProgress(self.progress),
  });
  ScrollTrigger.refresh();
  return trigger;
}
