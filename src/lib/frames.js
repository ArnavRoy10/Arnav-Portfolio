/**
 * Progressive frame sequence for the scroll-scrubbed home background.
 *
 * - A sparse pass (every 6th frame) is loaded first so scrubbing works almost
 *   immediately; the rest stream in afterwards.
 * - Frames near the current scroll position are prioritised.
 * - Only one decoded frame is drawn per animation tick, always with
 *   "cover" maths so the image is never stretched.
 * - The background only changes while the visitor scrolls. There is no idle
 *   drift and no lighting drawn on top of the artwork.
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
    this.canvas = null;
    this.ctx = null;
    this.beamCanvas = null;
    this.beamCtx = null;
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
  }

  /** The overlay canvas is kept (the page still mounts it) but nothing is drawn on it. */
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
    }

    this.requestDraw();
  }

  /** Scroll position (0 to 1) picks the frame. */
  setProgress(progress) {
    if (this.still) return;
    this.progress = Math.max(0, Math.min(1, progress));
    this.base = Math.round(this.progress * (this.count - 1));
    // Prioritise the frames around the new position.
    for (const offset of [0, 1, -1, 2, -2, 4, -4, 8, -8]) {
      const index = this.base + offset;
      if (index >= 0 && index < this.count && !this.images.has(index)) this.load(index);
    }
    if (this.base === this.target) return;
    this.target = this.base;
    this.requestDraw();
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

  dispose() {
    this.destroyed = true;
    window.removeEventListener("resize", this._onResize);
    if (this.raf) cancelAnimationFrame(this.raf);
    this.images.clear();
    this.loading.clear();
  }
}
