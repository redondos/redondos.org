import { wireEmailCopy } from "./email";
import { createPiece, PieceError } from "./piece/piece";

const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
// `?still` asks for the settled frame (the OG image uses it). Reduced motion
// gets the calm piece; `?motion` asks for the full animation even then.
const query = new URLSearchParams(window.location.search);
const wantsCalm = (): boolean => reducedMotion.matches && !query.has("motion");

const link = document.querySelector<HTMLAnchorElement>(".email");
const status = document.querySelector<HTMLElement>(".copied");
if (link && status) wireEmailCopy(link, status);

// The piece measures the page, so it waits for the stylesheet. The built page
// loads the script first, and a piece started early gathers its particles
// where an unstyled heading sits. Without the stylesheet it does not start.
const styles = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]');
const styled =
  !styles ||
  styles.sheet !== null ||
  (await new Promise<boolean>((done) => {
    styles.addEventListener("load", () => done(true), { once: true });
    styles.addEventListener("error", () => done(false), { once: true });
  }));

const canvas = document.querySelector<HTMLCanvasElement>("#piece");
const name = document.querySelector<HTMLElement>(".name");
if (canvas && name && styled) {
  try {
    const piece = createPiece({
      canvas,
      name,
      still: query.has("still"),
      calm: wantsCalm(),
      onState: (state) => {
        root.dataset["state"] = state;
      },
    });
    reducedMotion.addEventListener("change", () => piece.setCalm(wantsCalm()));
  } catch (error) {
    if (!(error instanceof PieceError)) throw error;
    console.warn(error);
    root.dataset["state"] = "text";
  }
}
