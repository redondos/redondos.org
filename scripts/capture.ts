// Renders the built site in a headless browser (Bun.WebView) and saves images:
//   og     public/og.png, the settled frame at 1200x630
//   icons  public/favicon.ico and public/apple-touch-icon.png, from public/icon.svg
//   shots  screenshots/*.png for pull requests: settled and mid-scatter, desktop and phone
// Needs `bun run build` first; the package scripts do that.
import { mkdir } from "node:fs/promises";
import { resolve, sep } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const DIST = resolve(ROOT, "dist");
const PUBLIC = resolve(ROOT, "public");
const SHOTS = resolve(ROOT, "screenshots");

const ICON_PAGE = `<!doctype html><body style="margin:0;background:#090a0e"><img src="/icon.svg" style="display:block;width:100vw;height:100vh">`;
const IS_STILL = "document.documentElement.dataset.state === 'still' && document.fonts.status === 'loaded'";
const IS_RUNNING = "document.documentElement.dataset.state === 'intro'";
const ICON_LOADED = "document.images[0]?.complete === true";
const SETTLE_MS = 4500;
const SCATTER_MS = 450;
// Drags a pointer across the name, corner to corner, in 600 ms.
const SWEEP = `(() => {
  const box = document.querySelector(".name").getBoundingClientRect();
  const start = performance.now();
  const step = () => {
    const progress = Math.min(1, (performance.now() - start) / 600);
    window.dispatchEvent(new PointerEvent("pointermove", {
      clientX: box.left + box.width * progress,
      clientY: box.top + box.height * (0.25 + 0.5 * progress),
      pointerType: "mouse",
    }));
    if (progress < 1) requestAnimationFrame(step);
  };
  step();
  return true;
})()`;

class CaptureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CaptureError";
  }
}

type Size = { readonly width: number; readonly height: number };

function serveDist(): { readonly origin: string; stop(): void } {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === "/__icon") return new Response(ICON_PAGE, { headers: { "content-type": "text/html" } });
      const path = resolve(DIST, `.${pathname === "/" ? "/index.html" : pathname}`);
      const file = Bun.file(path);
      const inside = path.startsWith(DIST + sep);
      return inside && (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
    },
  });
  return { origin: `http://127.0.0.1:${server.port}`, stop: () => void server.stop(true) };
}

async function withView(url: string, size: Size, work: (view: Bun.WebView) => Promise<void>): Promise<void> {
  const view = new Bun.WebView(size);
  try {
    await view.navigate(url);
    await work(view);
  } finally {
    view.close();
  }
}

async function until(view: Bun.WebView, condition: string): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (!(await view.evaluate(condition))) {
    if (Date.now() > deadline) throw new CaptureError(`timed out waiting for: ${condition}`);
    await Bun.sleep(50);
  }
}

// A screenshot has the display's pixel ratio (2x on a Retina Mac). Pass `size` to get exact pixels.
async function snap(view: Bun.WebView, size?: Size): Promise<Uint8Array> {
  const image = new Bun.Image(await view.screenshot());
  return (size ? image.resize(size.width, size.height) : image).png().bytes();
}

// An .ico file may simply wrap one PNG: a 6-byte header, one 16-byte entry, then the image.
function ico(png: Uint8Array, edge: number): Uint8Array {
  const head = new DataView(new ArrayBuffer(22));
  head.setUint16(2, 1, true);
  head.setUint16(4, 1, true);
  head.setUint8(6, edge);
  head.setUint8(7, edge);
  head.setUint16(10, 1, true);
  head.setUint16(12, 32, true);
  head.setUint32(14, png.length, true);
  head.setUint32(18, head.byteLength, true);
  const file = new Uint8Array(head.byteLength + png.length);
  file.set(new Uint8Array(head.buffer));
  file.set(png, head.byteLength);
  return file;
}

async function og(origin: string): Promise<void> {
  // Link previews show this image small, so it is a close-up: the page is drawn
  // at two thirds of the size and enlarged, and the name fills the frame.
  const viewport = { width: 800, height: 420 };
  await withView(`${origin}/?still`, viewport, async (view) => {
    await until(view, IS_STILL);
    await Bun.write(resolve(PUBLIC, "og.png"), await snap(view, { width: 1200, height: 630 }));
  });
}

async function icons(origin: string): Promise<void> {
  await withView(`${origin}/__icon`, { width: 180, height: 180 }, async (view) => {
    await until(view, ICON_LOADED);
    await Bun.write(resolve(PUBLIC, "apple-touch-icon.png"), await snap(view, { width: 180, height: 180 }));
    await Bun.write(resolve(PUBLIC, "favicon.ico"), ico(await snap(view, { width: 32, height: 32 }), 32));
  });
}

async function shots(origin: string): Promise<void> {
  await mkdir(SHOTS, { recursive: true });
  const viewports = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
  for (const [label, size] of Object.entries(viewports)) {
    // `?motion` plays the animation even where the system asks for reduced motion.
    await withView(`${origin}/?motion`, size, async (view) => {
      await until(view, IS_RUNNING);
      await Bun.sleep(SETTLE_MS);
      await Bun.write(resolve(SHOTS, `${label}-settled.png`), await snap(view));
      await view.evaluate(SWEEP);
      await Bun.sleep(SCATTER_MS);
      await Bun.write(resolve(SHOTS, `${label}-scatter.png`), await snap(view));
    });
  }
}

const commands = { og, icons, shots };
const command = process.argv[2];
if (command !== "og" && command !== "icons" && command !== "shots") {
  throw new CaptureError("usage: bun scripts/capture.ts <og|icons|shots>");
}
if (!(await Bun.file(resolve(DIST, "index.html")).exists())) {
  throw new CaptureError("dist/ is missing: run `bun run build` first");
}
const server = serveDist();
try {
  await commands[command](server.origin);
} finally {
  server.stop();
}
