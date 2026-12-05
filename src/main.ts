import { wireEmailCopy } from "./email";
import { createPiece, PieceError } from "./piece/piece";

const root = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
// `?still` asks for the settled frame (the OG image uses it). `?motion` asks for
// the animation even when the system prefers reduced motion.
const query = new URLSearchParams(window.location.search);
const wantsStill = (): boolean => query.has("still") || (reducedMotion.matches && !query.has("motion"));

const link = document.querySelector<HTMLAnchorElement>(".email");
const status = document.querySelector<HTMLElement>(".copied");
if (link && status) wireEmailCopy(link, status);

const canvas = document.querySelector<HTMLCanvasElement>("#piece");
const name = document.querySelector<HTMLElement>(".name");
if (canvas && name) {
  try {
    const piece = createPiece({
      canvas,
      name,
      still: wantsStill(),
      onState: (state) => {
        root.dataset["state"] = state;
      },
    });
    reducedMotion.addEventListener("change", () => piece.setStill(wantsStill()));
  } catch (error) {
    if (!(error instanceof PieceError)) throw error;
    console.warn(error);
    root.dataset["state"] = "text";
  }
}
