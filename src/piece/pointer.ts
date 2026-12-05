export type PointerSample = {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly force: number;
  readonly burstX: number;
  readonly burstY: number;
  readonly burst: number;
};

export type Pointer = { sample(dt: number, unit: number): PointerSample };

const FULL_SPEED = 9;
const TOP_SPEED = 14;
const SMOOTHING = 0.06;
const ATTACK = 0.05;
const RELEASE = 0.12;
const BURST_FADE = 0.14;

// Follows the mouse and the first finger. `origin` is the canvas corner in
// client px. Speeds are measured in units (the name's font size) per second,
// so a phone and a wide desktop feel the same.
export function trackPointer(origin: () => { readonly x: number; readonly y: number }): Pointer {
  let x = -1e5;
  let y = -1e5;
  let movedX = 0;
  let movedY = 0;
  let fresh = true;
  let vx = 0;
  let vy = 0;
  let force = 0;
  let burstX = 0;
  let burstY = 0;
  let burst = 0;

  const place = (clientX: number, clientY: number): void => {
    const corner = origin();
    const nextX = clientX - corner.x;
    const nextY = clientY - corner.y;
    if (!fresh) {
      movedX += nextX - x;
      movedY += nextY - y;
    }
    x = nextX;
    y = nextY;
    fresh = false;
  };
  const shove = (): void => {
    burstX = x;
    burstY = y;
    burst = 1;
  };
  // The next position only places the pointer: no stroke from where it last was.
  const lift = (): void => {
    fresh = true;
  };

  // Pressing a link or button is for that control, not a shove at the particles.
  const onControl = (event: Event): boolean =>
    event.target instanceof Element && event.target.closest("a, button") !== null;

  const passive = { passive: true } as const;
  window.addEventListener("pointermove", (event) => event.pointerType !== "touch" && place(event.clientX, event.clientY), passive);
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "touch" || onControl(event)) return;
      place(event.clientX, event.clientY);
      shove();
    },
    passive,
  );
  // Touch events keep firing while the browser pans or zooms; pointer events are cancelled.
  window.addEventListener(
    "touchstart",
    (event) => {
      const finger = event.touches[0];
      if (!finger) return;
      lift();
      place(finger.clientX, finger.clientY);
      if (!onControl(event)) shove();
    },
    passive,
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      const finger = event.touches[0];
      if (finger) place(finger.clientX, finger.clientY);
    },
    passive,
  );
  window.addEventListener("touchend", lift, passive);
  window.addEventListener("blur", lift);
  document.documentElement.addEventListener("pointerleave", lift);

  return {
    sample(dt, unit) {
      const blend = 1 - Math.exp(-dt / SMOOTHING);
      vx += ((dt > 0 ? movedX / dt : 0) - vx) * blend;
      vy += ((dt > 0 ? movedY / dt : 0) - vy) * blend;
      movedX = 0;
      movedY = 0;

      const speed = Math.hypot(vx, vy) / unit;
      const target = Math.min(1, speed / FULL_SPEED);
      force += (target - force) * (1 - Math.exp(-dt / (target > force ? ATTACK : RELEASE)));
      burst *= Math.exp(-dt / BURST_FADE);

      const limit = speed > TOP_SPEED ? TOP_SPEED / speed : 1;
      return { x, y, vx: vx * limit, vy: vy * limit, force, burstX, burstY, burst };
    },
  };
}
