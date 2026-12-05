import type { Box } from "./layout";

const FLOATS = 4;

export type Cloud = {
  readonly box: Box;
  readonly reach: number;
  readonly random: () => number;
};

export function restingState(statics: Float32Array): Float32Array {
  const state = new Float32Array(statics.length);
  for (let offset = 0; offset < statics.length; offset += FLOATS) {
    state[offset] = statics[offset] ?? 0;
    state[offset + 1] = statics[offset + 1] ?? 0;
  }
  return state;
}

// The opening cloud: densest over the name, thinning out to `reach` px around it.
export function cloudState(capacity: number, cloud: Cloud): Float32Array {
  const { box, reach, random } = cloud;
  const spread = (): number => ((random() + random() + random()) * 2) / 3 - 1;
  const state = new Float32Array(capacity * FLOATS);
  for (let offset = 0; offset < state.length; offset += FLOATS) {
    state[offset] = box.x + box.width / 2 + spread() * (box.width / 2 + reach);
    state[offset + 1] = box.y + box.height / 2 + spread() * (box.height / 2 + reach);
  }
  return state;
}
