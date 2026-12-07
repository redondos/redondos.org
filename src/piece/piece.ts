import { hueAt, oklchToSrgb, toCss } from "./color";
import { fontSettled } from "./fonts";
import { PieceError } from "./gl";
import { sampleHomes } from "./glyphs";
import { createGovernor } from "./governor";
import { measureName, type NameLayout } from "./layout";
import { exposure, GRAIN_PX, grainsFor, inkEstimate, TRAIL_SECONDS } from "./look";
import { createParticles } from "./particles";
import { type PointerSample, trackPointer } from "./pointer";
import { seeded } from "./rng";
import { cloudState, restingState } from "./seeds";
import { createSurface } from "./surface";

export { PieceError } from "./gl";

export type PieceState = "intro" | "live" | "still" | "text";

export type PieceSpec = {
  readonly canvas: HTMLCanvasElement;
  readonly name: HTMLElement;
  readonly still: boolean;
  // Reduced motion: no opening and no reaction to the pointer. The name is
  // whole from the first frame and only shimmers, with the dust drifting.
  readonly calm: boolean;
  readonly onState: (state: PieceState) => void;
};

export type Piece = { setStill(still: boolean): void; setCalm(calm: boolean): void };

const SEED = 20261205;
const BACKGROUND = oklchToSrgb({ l: 0.145, c: 0.008, h: 265 });
const ACCENT = { l: 0.88, c: 0.06 } as const;
const MOST = 50_000;
const FEWEST = 10_000;
const FLOOR = 6000; // the governor never goes below this
const MAX_SCALE = 2;
const MAX_STEP_SECONDS = 1 / 30;
const FONT_WAIT_MS = 2500;
const ACCENT_EVERY_SECONDS = 1;
const SETTLED_LONG_AGO = 60;
const CLOUD_UNITS = 4; // how far beyond the name the opening cloud of particles reaches
const UNTOUCHED: PointerSample = { x: -1e5, y: -1e5, vx: 0, vy: 0, force: 0, burstX: 0, burstY: 0, burst: 0 };

export function createPiece(spec: PieceSpec): Piece {
  const { canvas, name } = spec;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) throw new PieceError("context", "WebGL2 is not available");

  const random = seeded(SEED);
  const statics = new Float32Array(MOST * 4);
  for (let index = 0; index < MOST; index++) {
    statics[index * 4 + 2] = random();
    statics[index * 4 + 3] = random();
  }

  const governor = createGovernor(MAX_SCALE);
  let particles = createParticles(gl);
  let surface = createSurface(gl);
  particles.setHomes(statics);

  let calm = spec.calm;
  // Calm starts as a still frame, which waits for the font, and moves from there.
  let still = spec.still || calm;
  let motionState: "intro" | "live" = "intro";
  let announced: PieceState | undefined;
  let rect = canvas.getBoundingClientRect();
  let scale = 1;
  let count = FEWEST;
  let homed = 0;
  let layout: NameLayout | undefined;
  let inkArea = 1;
  let fontReady = false;
  let settledAt: number | undefined;
  let clock = 0;
  let last = 0;
  let frameId = 0;
  let accentAt = -Infinity;
  let stale = false;
  let lost = false;

  const pointer = trackPointer(() => rect);

  const announce = (state: PieceState): void => {
    if (state === announced) return;
    announced = state;
    spec.onState(state);
  };

  const fit = (): void => {
    const next = canvas.getBoundingClientRect();
    if (next.width === 0 || next.height === 0) return;
    rect = next;
    layout = measureName(name, rect);
    scale = Math.min(window.devicePixelRatio || 1, governor.budget.scale);
    const pixelWidth = Math.round(rect.width * scale);
    const pixelHeight = Math.round(rect.height * scale);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      surface.resize(pixelWidth, pixelHeight);
    }
    const wanted = Math.min(MOST, Math.max(FEWEST, grainsFor(inkEstimate(layout?.unit ?? 0), scale)));
    count = Math.max(FLOOR, Math.round(wanted * governor.budget.share));
    // Fewer particles keep their homes (any prefix of the sample is even); more need new ones.
    if (homed > 0 && count > homed) stale = true;
  };

  const place = (): void => {
    fit();
    if (!layout) return;
    if (homed === 0) inkArea = inkEstimate(layout.unit);
    if (!fontReady) return;
    const homes = sampleHomes(layout, count, seeded(SEED));
    if (!homes) return;
    for (let index = 0; index < count; index++) {
      statics[index * 4] = homes.points[index * 2] ?? 0;
      statics[index * 4 + 1] = homes.points[index * 2 + 1] ?? 0;
    }
    particles.setHomes(statics);
    inkArea = homes.area;
    homed = count;
  };

  const paint = (keep: number, dt: number): void => {
    if (!layout) return;
    const { box } = layout;
    surface.begin(keep);
    particles.draw(count, {
      width: rect.width,
      height: rect.height,
      scale,
      box,
      hue: (hueAt(clock) * Math.PI) / 180,
      ...exposure(count, inkArea, keep, scale),
      size: GRAIN_PX,
      dt,
    });
    surface.present({
      background: BACKGROUND,
      centreX: (box.x + box.width / 2) / rect.width,
      centreY: (box.y + box.height / 2) / rect.height,
    });
  };

  // The opening cloud, which is also where particles that have no home yet wait.
  const cloud = (): Float32Array =>
    cloudState(MOST, { box: layout?.box ?? rect, reach: CLOUD_UNITS * (layout?.unit ?? 0), random });
  const rest = (): void => particles.seed(restingState(statics, homed, cloud()));

  const stop = (): void => {
    window.cancelAnimationFrame(frameId);
    frameId = 0;
  };

  // A WebGL failure after start-up must not leave the page without a name.
  const guarded = (work: () => void): void => {
    try {
      work();
    } catch (error) {
      if (!(error instanceof PieceError)) throw error;
      console.warn(error);
      stop();
      announce("text");
    }
  };

  const start = (): void => {
    if (frameId !== 0 || still || lost || document.hidden) return;
    last = performance.now();
    frameId = window.requestAnimationFrame(frame);
  };

  const drawStill = (): void =>
    guarded(() => {
      if (lost) return;
      place();
      if (homed === 0) return;
      rest();
      paint(0, 0);
      announce("still");
    });

  const setStill = (next: boolean): void => {
    if (next === still) return;
    still = next;
    if (still) {
      stop();
      drawStill();
      return;
    }
    motionState = "live";
    settledAt = clock - SETTLED_LONG_AGO;
    rest();
    stale = true;
    start();
  };

  const tick = (now: number): void => {
    const elapsed = now - last;
    last = now;
    if (governor.feed(elapsed)) fit();
    if (governor.hopeless) {
      setStill(true);
      return;
    }
    if (stale) {
      stale = false;
      place();
      if (homed > 0) {
        settledAt ??= clock;
        announce(motionState);
      }
    }
    const dt = Math.min(elapsed / 1000, MAX_STEP_SECONDS);
    if (!layout || dt <= 0) return;

    clock += dt;
    // Sampled even when calm, so movement does not pile up for later.
    const touch = pointer.sample(dt, layout.unit);
    particles.step(count, {
      time: clock,
      dt,
      unit: layout.unit,
      settle: settledAt === undefined ? -1 : clock - settledAt,
      box: layout.box,
      lines: layout.lines,
      pointer: calm ? UNTOUCHED : touch,
    });
    paint(Math.exp(-dt / TRAIL_SECONDS), dt);

    if (clock - accentAt >= ACCENT_EVERY_SECONDS) {
      accentAt = clock;
      document.documentElement.style.setProperty("--accent", toCss(oklchToSrgb({ ...ACCENT, h: hueAt(clock) })));
    }
  };

  const frame = (now: number): void => {
    frameId = window.requestAnimationFrame(frame);
    guarded(() => tick(now));
  };

  const resized = (): void => {
    stale = true;
    if (still) drawStill();
  };
  const observer = new ResizeObserver(resized);
  for (const element of [canvas, name]) observer.observe(element);
  // A move to a display with another pixel ratio changes no size, so no observer fires.
  const watchRatio = (): void => {
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener("change", () => (resized(), watchRatio()), { once: true });
  };
  watchRatio();

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    stop();
    announce("text");
  });
  canvas.addEventListener("webglcontextrestored", () =>
    guarded(() => {
      lost = false;
      particles = createParticles(gl);
      surface = createSurface(gl);
      particles.setHomes(statics);
      canvas.width = 0;
      motionState = "live";
      settledAt = clock - SETTLED_LONG_AGO;
      rest();
      resized();
      start();
    }),
  );

  place();
  if (!still) {
    particles.seed(cloud());
    start();
  }
  void fontSettled(name, FONT_WAIT_MS).then(() => {
    fontReady = true;
    resized();
    if (calm && !spec.still) setStill(false);
  });

  const setCalm = (next: boolean): void => {
    calm = next;
  };

  return { setStill, setCalm };
}
