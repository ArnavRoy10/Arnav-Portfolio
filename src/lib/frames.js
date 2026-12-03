/**
 * Progressive frame sequence for the scroll-scrubbed home background.
 *
 * - A sparse pass (every 6th frame) is loaded first so scrubbing works almost
 *   immediately; the rest stream in afterwards.
 * - Frames near the current scroll position are prioritised.
 * - Only one decoded frame is drawn per animation tick, always with
 *   "cover" maths so the image is never stretched.
 * - A row of floating blocks lights up one after another on its own canvas
 *   above the scrim as the scroll moves towards the core, then arcs of
 *   electricity strike the core and it lights up.
 */
// Phones scrub the lighter portrait set; wider screens keep the 1280x720 run.
const SETS = {
  wide: { prefix: "/frames/f_", count: 120, prefetchAll: true, still: "/frames/f_0030.webp" },
  // Phones stream the rest of the sequence from scroll position instead of
  // downloading every frame up front.
  narrow: {
    prefix: "/frames/mobile/f_",
    count: 40,
    prefetchAll: false,
    still: "/frames/mobile/f_0015.webp",
  },
};

/** The glowing core sits at the same spot in every frame of the sequence. */
const ART = { width: 1280, height: 720 };
const CORE = { x: 0.5, y: 0.49 };
/** Scroll progress where the chain of lights reaches the core; the rest is the ignition. */
const ARRIVE_AT = 0.72;

const smoothstep = (edge0, edge1, value) => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export const frameSet = () =>
  window.matchMedia("(max-width: 900px)").matches ? SETS.narrow : SETS.wide;

/** Metered or very slow connections get one still frame instead of the sequence. */
export const prefersStill = () => {
  const connection = navigator.connection;
  if (!connection) return false;
  return connection.saveData === true || ["slow-2g", "2g"].includes(connection.effectiveType);
};

export class FrameSequence {
  constructor({ onProgress, onReady } = {}) {
    const set = frameSet();
    this.still = prefersStill() ? set.still : null;

    this.count = this.still ? 1 : set.count;
    this.prefix = set.prefix;
    this.prefetchAll = !this.still && set.prefetchAll;
    this.images = new Map();
    this.loading = new Map();
    this.criticalLoaded = 0;
    this.criticalTotal = 0;
    this.onProgress = onProgress || (() => {});
    this.onReady = onReady || (() => {});
    this.target = 0;
    this.base = 0;
    this.progress = 0;
    this.ambientRaf = 0;
    this.ambientClock = 0;
    this.ambientLast = 0;
    // A slow drift around the scroll position keeps the artwork moving while
    // the page is at rest; roughly a fifth of one scene's frames either way.
    this.driftFrames = Math.max(2, Math.round(this.count * 0.04));
    this.driftPeriod = 18000;
    this.canvas = null;
    this.ctx = null;
    this.beamCanvas = null;
    this.beamCtx = null;
    this.beamDrawnAt = -1;
    this.coreX = 0;
    this.coreY = 0;
    this.raf = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.destroyed = false;
    this.lastDrawn = -1;
    this._onResize = () => this.resize();
  }

  frameUrl(index) {
    if (this.still) return this.still;
    const clamped = Math.max(0, Math.min(this.count - 1, index));
    return `${this.prefix}${String(clamped).padStart(4, "0")}.webp`;
  }

  async load(index) {
    if (index < 0 || index >= this.count) return null;
    if (this.images.has(index)) return this.images.get(index);
    if (this.loading.has(index)) return this.loading.get(index);

    const promise = new Promise((resolve) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = async () => {
        try {
          await image.decode();
        } catch {
          /* decode is best-effort */
        }
        this.images.set(index, image);
        this.loading.delete(index);
        if (this.destroyed) return resolve(null);
        if (Math.abs(index - this.target) < 12) this.requestDraw();
        resolve(image);
      };
      image.onerror = () => {
        this.loading.delete(index);
        resolve(null);
      };
      image.src = this.frameUrl(index);
    });

    this.loading.set(index, promise);
    return promise;
  }

  async preloadCritical() {
    const indices = [];
    for (let i = 0; i < this.count; i += 6) indices.push(i);
    if (!indices.includes(this.count - 1)) indices.push(this.count - 1);
    this.criticalTotal = indices.length;

    await Promise.all(
      indices.map((index) =>
        this.load(index).then(() => {
          this.criticalLoaded += 1;
          this.onProgress(this.criticalLoaded / this.criticalTotal);
        }),
      ),
    );

    if (this.destroyed) return;
    this.onReady();
    if (this.prefetchAll) this.loadRemaining();
  }

  async loadRemaining() {
    const queue = [];
    for (let i = 0; i < this.count; i += 1) if (!this.images.has(i)) queue.push(i);
    const CONCURRENCY = 3;
    let cursor = 0;

    const worker = async () => {
      while (cursor < queue.length && !this.destroyed) {
        const index = queue[cursor];
        cursor += 1;
        await this.load(index);
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  }

  mount(canvas) {
    if (!canvas) return;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.resize();
    window.addEventListener("resize", this._onResize);
    this.requestDraw();
    this.startAmbient();
  }

  /** The beam lives on its own transparent canvas above the scrim. */
  mountBeam(canvas) {
    if (!canvas) return;
    this.beamCanvas = canvas;
    this.beamCtx = canvas.getContext("2d");
    this.resize();
  }

  resize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.dpr = dpr;
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.lastDrawn = -1;

    if (this.beamCanvas) {
      this.beamCanvas.width = Math.round(this.width * dpr);
      this.beamCanvas.height = Math.round(this.height * dpr);
      // Where the core lands once the frame is cover-fitted to the stage.
      const scale = Math.max(this.width / ART.width, this.height / ART.height);
      this.coreX = this.width * CORE.x;
      this.coreY = (this.height - ART.height * scale) / 2 + ART.height * CORE.y * scale;
      this.renderBeam();
    }

    this.requestDraw();
  }

  setProgress(progress) {
    if (this.still) return;
    this.progress = Math.max(0, Math.min(1, progress));
    this.base = Math.round(this.progress * (this.count - 1));
    // Prioritise the frames around the new position.
    for (const offset of [0, 1, -1, 2, -2, 4, -4, 8, -8]) {
      const index = this.base + offset;
      if (index >= 0 && index < this.count && !this.images.has(index)) this.load(index);
    }
    this.applyTarget();
    this.renderBeam();
  }

  /** Scroll picks the base frame; the idle drift rides on top of it. */
  applyTarget() {
    const phase = this.ambientRaf ? Math.sin((this.ambientClock / this.driftPeriod) * Math.PI * 2) : 0;
    const next = Math.round(Math.max(0, Math.min(this.count - 1, this.base + phase * this.driftFrames)));
    if (next === this.target) return;
    this.target = next;
    this.requestDraw();
  }

  /** Slow ambient motion for moments when the visitor is not scrolling. */
  startAmbient() {
    if (this.ambientRaf || this.still || this.destroyed) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    this.ambientLast = 0;
    const tick = (now) => {
      if (this.destroyed) return;
      if (this.ambientLast) this.ambientClock += Math.min(64, now - this.ambientLast);
      this.ambientLast = now;
      this.applyTarget();
      // Drift the lit blocks and flicker the arcs and the emitted light.
      if (this.progress > 0.04 && now - this.beamDrawnAt > 40) {
        this.beamDrawnAt = now;
        this.renderBeam();
      }
      this.ambientRaf = requestAnimationFrame(tick);
    };
    this.ambientRaf = requestAnimationFrame(tick);
  }

  stopAmbient() {
    if (this.ambientRaf) cancelAnimationFrame(this.ambientRaf);
    this.ambientRaf = 0;
  }

  best(index) {
    for (const offset of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const candidate = index + offset;
      if (candidate >= 0 && candidate < this.count) {
        const image = this.images.get(candidate);
        if (image) return image;
      }
    }
    return null;
  }

  requestDraw() {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  }

  draw() {
    if (!this.ctx || this.destroyed) return;
    const image = this.best(this.target);
    if (!image) return;
    if (this.lastDrawn === this.target) return;
    this.lastDrawn = this.target;

    const { ctx, width, height, dpr } = this;
    const imageWidth = image.naturalWidth || image.width;
    const imageHeight = image.naturalHeight || image.height;
    if (!imageWidth || !imageHeight) return;

    const scale = Math.max(width / imageWidth, height / imageHeight);
    const drawWidth = imageWidth * scale;
    const drawHeight = imageHeight * scale;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  }

  renderBeam() {
    const ctx = this.beamCtx;
    if (!ctx || this.destroyed) return;
    const { width, height } = this;
    if (!width || !height) return;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (this.still) return;
    this.drawBeam(ctx, width, height, this.coreX || width / 2, this.coreY || height / 2, this.progress);
  }

  /**
   * The light effects: the chain of blocks that light up along the path to the
   * core, the core's own glow, the arcs that strike it on arrival, and the
   * small light it keeps emitting afterwards.
   */
  drawBeam(ctx, width, height, coreX, coreY, progress) {
    const head = Math.min(1, progress / ARRIVE_AT);
    const arrive = smoothstep(ARRIVE_AT - 0.06, ARRIVE_AT + 0.1, progress);
    const settle = smoothstep(ARRIVE_AT + 0.06, 0.97, progress);
    // The strike is a flash: bright as it lands, then easing back so only the
    // small steady light is left.
    const flash = arrive * (1 - 0.7 * settle);
    const approach = smoothstep(0.12, ARRIVE_AT, progress);
    const time = this.ambientClock / 1000;
    // Finale: over the last stretch of the scroll the core opens into a bright,
    // breathing bloom that stays lit. `unit` keeps its size right on any screen.
    const finale = smoothstep(0.78, 1, progress);
    const breathe = 0.5 + 0.5 * Math.sin(time * 1.8);
    const unit = Math.max(0.6, Math.min(width, height) / 720);

    // Cubic path: from the left edge, through the floating blocks, into the core.
    const p0 = [0.02 * width, 0.86 * height];
    const c1 = [0.2 * width, 0.74 * height];
    const c2 = [0.36 * width, 0.52 * height];
    const p3 = [coreX, coreY];
    const at = (t) => {
      const u = 1 - t;
      return [
        u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
      ];
    };

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // The core glows from the first screen and brightens as the beam closes in.
    const coreRadius = 46 + 74 * approach + 70 * arrive;
    const coreGlow = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, coreRadius);
    coreGlow.addColorStop(0, `rgba(196, 252, 255, ${0.24 + 0.3 * approach + 0.2 * flash})`);
    coreGlow.addColorStop(0.35, `rgba(86, 230, 255, ${0.12 + 0.2 * approach + 0.18 * flash})`);
    coreGlow.addColorStop(1, "rgba(30, 120, 255, 0)");
    ctx.fillStyle = coreGlow;
    ctx.fillRect(coreX - coreRadius, coreY - coreRadius, coreRadius * 2, coreRadius * 2);

    // Chain lights: a row of floating blocks along the path lights up one after
    // another as the scroll moves towards the core. There is no streak; each
    // block flares when the scroll reaches it and keeps a soft glow afterwards.
    const LIGHTS = 9;
    for (let i = 0; i < LIGHTS; i += 1) {
      const t = 0.1 + (0.82 * i) / (LIGHTS - 1);
      const lit = smoothstep(t - 0.035, t + 0.02, head);
      const burst = lit * (1 - smoothstep(t + 0.02, t + 0.2, head));
      const steady = lit * 0.38 * (1 - 0.6 * finale);
      const energy = steady + burst * 0.7;
      const idle = 0.1 * (1 - lit); // a faint outline so the path is visible before it lights

      const [px, py] = at(t);
      const side = i % 2 ? 1 : -1;
      const x = px + side * (22 + 18 * Math.abs(Math.sin(i * 2.3))) * unit + Math.sin(time * 1.1 + i * 1.9) * 4 * unit;
      const y = py - side * 14 * unit + Math.cos(time * 0.9 + i) * 5 * unit;
      const size = (13 + 9 * Math.abs(Math.sin(i * 1.7))) * unit;
      const block = Math.min(1, idle + energy * 1.2);
      if (block < 0.01) continue;

      // Light spilling onto the scene around the block.
      const spill = (64 + 96 * burst) * unit;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, spill);
      glow.addColorStop(0, `rgba(190, 252, 255, ${0.8 * energy})`);
      glow.addColorStop(0.4, `rgba(90, 224, 255, ${0.34 * energy})`);
      glow.addColorStop(1, "rgba(30, 120, 255, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - spill, y - spill, spill * 2, spill * 2);

      ctx.save();
      ctx.translate(x, y);

      // A short glint across the block as it ignites.
      if (burst > 0.02) {
        const reach = size * (2.6 + 3 * burst);
        ctx.strokeStyle = `rgba(226, 254, 255, ${0.85 * burst})`;
        ctx.lineWidth = 1.6 * unit;
        ctx.beginPath();
        ctx.moveTo(-reach, 0);
        ctx.lineTo(reach, 0);
        ctx.moveTo(0, -reach);
        ctx.lineTo(0, reach);
        ctx.stroke();
      }

      // The block: a small glass square that turns slowly.
      ctx.rotate(0.6 + i * 0.7 + time * 0.25 * side);
      ctx.lineWidth = 1.8 * unit;
      ctx.strokeStyle = `rgba(206, 252, 255, ${block})`;
      ctx.fillStyle = `rgba(120, 236, 255, ${Math.min(0.5, 0.12 * block + 0.4 * burst)})`;
      ctx.beginPath();
      ctx.rect(-size, -size, size * 2, size * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, 0.9 * burst + 0.3 * steady)})`;
      ctx.fillRect(-size * 0.25, -size * 0.25, size * 0.5, size * 0.5);
      ctx.restore();
    }

    // Ignition: a bloom, one expanding ring, then a small steady pulse.
    if (flash > 0.01) {
      const flareRadius = 80 + 150 * arrive;
      const flare = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, flareRadius);
      flare.addColorStop(0, `rgba(150, 248, 255, ${0.5 * flash})`);
      flare.addColorStop(0.2, `rgba(104, 240, 255, ${0.3 * flash})`);
      flare.addColorStop(0.6, `rgba(43, 190, 255, ${0.08 * flash})`);
      flare.addColorStop(1, "rgba(30, 120, 255, 0)");
      ctx.fillStyle = flare;
      ctx.fillRect(coreX - flareRadius, coreY - flareRadius, flareRadius * 2, flareRadius * 2);

      ctx.strokeStyle = `rgba(198, 250, 255, ${0.32 * (1 - arrive)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(coreX, coreY, 26 + 190 * arrive, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Electricity: arcs whip in from around the core as the beam lands. Drawn
    // above the flash so they stay readable against it.
    if (arrive > 0.02) {
      const arcs = 8;
      for (let i = 0; i < arcs; i += 1) {
        const seed = time * 5.2 + i * 2.17;
        const angle = (i / arcs) * Math.PI * 2 + Math.sin(seed) * 0.4;
        const startR = (150 + 80 * Math.abs(Math.sin(seed * 1.3))) * (1 - 0.22 * settle);
        const sx = coreX + Math.cos(angle) * startR;
        const sy = coreY + Math.sin(angle) * startR * 0.72;
        const length = Math.hypot(coreX - sx, coreY - sy) || 1;
        const nx = -(coreY - sy) / length;
        const ny = (coreX - sx) / length;

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        for (let s = 1; s <= 6; s += 1) {
          const t = s / 6;
          const wobble = (1 - t) * Math.sin(seed * 3.1 + s * 2.4) * 22;
          ctx.lineTo(sx + (coreX - sx) * t + nx * wobble, sy + (coreY - sy) * t + ny * wobble);
        }
        const flicker = 0.45 + 0.55 * Math.abs(Math.sin(seed * 2.3));
        ctx.strokeStyle = `rgba(186, 251, 255, ${flicker * arrive * (1 - 0.25 * settle)})`;
        ctx.lineWidth = 1.8 + 1.5 * Math.abs(Math.sin(seed * 1.7));
        ctx.stroke();
      }
    }

    if (settle > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      const lightRadius = 54 + 20 * pulse;
      const light = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, lightRadius);
      light.addColorStop(0, `rgba(214, 253, 255, ${(0.45 + 0.14 * pulse) * settle})`);
      light.addColorStop(0.45, `rgba(110, 238, 255, ${(0.22 + 0.08 * pulse) * settle})`);
      light.addColorStop(1, "rgba(30, 120, 255, 0)");
      ctx.fillStyle = light;
      ctx.fillRect(coreX - lightRadius, coreY - lightRadius, lightRadius * 2, lightRadius * 2);
    }

    // Finale glow: a wide bloom, slow light rays, a white-hot centre and a
    // pulse ring that leaves the core every couple of seconds.
    if (finale > 0.001) {
      const bloomRadius = (300 + 90 * finale + 30 * breathe) * unit;
      const bloom = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, bloomRadius);
      bloom.addColorStop(0, `rgba(238, 255, 255, ${0.6 * finale})`);
      bloom.addColorStop(0.12, `rgba(172, 251, 255, ${0.44 * finale})`);
      bloom.addColorStop(0.35, `rgba(72, 216, 255, ${0.22 * finale})`);
      bloom.addColorStop(0.7, `rgba(30, 140, 255, ${0.08 * finale})`);
      bloom.addColorStop(1, "rgba(30, 120, 255, 0)");
      ctx.fillStyle = bloom;
      ctx.fillRect(coreX - bloomRadius, coreY - bloomRadius, bloomRadius * 2, bloomRadius * 2);

      // Rays: one gradient, reused for every ray (gradients follow the transform).
      const rayLength = (210 + 90 * finale + 40 * breathe) * unit;
      const rayGlow = ctx.createLinearGradient(0, 0, rayLength, 0);
      rayGlow.addColorStop(0, `rgba(210, 254, 255, ${0.42 * finale})`);
      rayGlow.addColorStop(1, "rgba(60, 190, 255, 0)");
      ctx.save();
      ctx.translate(coreX, coreY);
      ctx.rotate(time * 0.1);
      ctx.fillStyle = rayGlow;
      const rays = 12;
      for (let i = 0; i < rays; i += 1) {
        const rayWidth = (6 + 3 * Math.sin(time * 1.3 + i * 1.7)) * unit;
        ctx.save();
        ctx.rotate((i / rays) * Math.PI * 2);
        ctx.scale(i % 2 ? 0.62 : 1, 1);
        ctx.beginPath();
        ctx.moveTo(0, -rayWidth);
        ctx.lineTo(rayLength, 0);
        ctx.lineTo(0, rayWidth);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      const hotRadius = (38 + 12 * breathe) * unit;
      const hot = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, hotRadius);
      hot.addColorStop(0, `rgba(255, 255, 255, ${0.95 * finale})`);
      hot.addColorStop(0.4, `rgba(206, 255, 255, ${0.7 * finale})`);
      hot.addColorStop(1, "rgba(80, 220, 255, 0)");
      ctx.fillStyle = hot;
      ctx.beginPath();
      ctx.arc(coreX, coreY, hotRadius, 0, Math.PI * 2);
      ctx.fill();

      const wave = (time / 2.4) % 1;
      ctx.strokeStyle = `rgba(196, 251, 255, ${0.38 * (1 - wave) * finale})`;
      ctx.lineWidth = 2 * unit;
      ctx.beginPath();
      ctx.arc(coreX, coreY, (44 + 270 * wave) * unit, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  dispose() {
    this.destroyed = true;
    this.stopAmbient();
    window.removeEventListener("resize", this._onResize);
    if (this.raf) cancelAnimationFrame(this.raf);
    this.images.clear();
    this.loading.clear();
  }
}
