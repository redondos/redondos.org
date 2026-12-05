import { DUST } from "./particles";

export const GRAIN_PX = 1.35;
export const TRAIL_SECONDS = 0.09;

const LIGHT = 1.2; // light a settled letter accumulates, before the tone curve
const MOVING = 0.45; // share of that light a moving particle keeps

export type Exposure = {
  readonly gain: number;
  readonly motion: number;
};

// Light per particle, chosen so a full letter adds up to LIGHT whatever the
// particle count or screen. `keep` is the share of last frame's light the
// trail retains: while animating, a resting particle adds a little every frame
// and the fade balances it; a moving one never piles up, so it is given more.
// With keep 0 (one still frame) each particle adds its whole share at once.
export function exposure(count: number, inkArea: number, keep: number): Exposure {
  const layers = (count * (1 - DUST) * 0.5 * (GRAIN_PX * 1.05) ** 2) / inkArea;
  const steady = Math.min(1.2, Math.max(0.06, LIGHT / layers));
  return keep > 0 ? { gain: steady * (1 - keep), motion: MOVING / (1 - keep) } : { gain: steady, motion: 1 };
}
