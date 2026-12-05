import { DUST } from "./particles";

export const GRAIN_PX = 1;
export const TRAIL_SECONDS = 0.09;

const LIGHT = 1.2; // light a settled letter accumulates, before the tone curve
const MOVING = 0.45; // share of that light a moving particle keeps
const COVER = 1.65; // grains over each point of a settled letter: enough to fill it, few enough to still read as grains
const INK_PER_EM2 = 2.65; // letter area of the name in squared font sizes; stands in until the letters are sampled

export type Exposure = {
  readonly gain: number;
  readonly motion: number;
};

// Area one grain covers, in CSS px. The draw shader never makes a grain smaller
// than 1.5 device pixels, so on a low-density screen each grain covers more.
const grainArea = (scale: number): number => 0.5 * Math.max(1.5 / scale, GRAIN_PX * 1.05) ** 2;

export const inkEstimate = (unit: number): number => INK_PER_EM2 * unit ** 2;

// How many particles the name wants. The count follows the area of the letters,
// not the viewport: the name is as grainy at any size, and a low-density screen
// gets fewer, larger grains instead of a solid fill.
export function grainsFor(inkArea: number, scale: number): number {
  return (COVER * inkArea) / ((1 - DUST) * grainArea(scale));
}

// Light per particle, chosen so a full letter adds up to LIGHT whatever the
// particle count or screen. `keep` is the share of last frame's light the
// trail retains: while animating, a resting particle adds a little every frame
// and the fade balances it; a moving one never piles up, so it is given more.
// With keep 0 (one still frame) each particle adds its whole share at once.
export function exposure(count: number, inkArea: number, keep: number, scale: number): Exposure {
  const layers = (count * (1 - DUST) * grainArea(scale)) / inkArea;
  const steady = Math.min(1.2, Math.max(0.06, LIGHT / layers));
  return keep > 0 ? { gain: steady * (1 - keep), motion: MOVING / (1 - keep) } : { gain: steady, motion: 1 };
}
