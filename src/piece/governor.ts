export type Budget = {
  readonly share: number;
  readonly scale: number;
};

export type Governor = {
  readonly budget: Budget;
  readonly hopeless: boolean;
  feed(milliseconds: number): Budget | undefined;
};

const SLOW_MS = 1000 / 45;
const HOPELESS_MS = 100;
const PAUSE_MS = 1000;
const HICCUP_MS = 250;
const WARMUP_MS = 1500;
const WINDOW_MS = 800;
const WINDOW_FRAMES = 6;
const HELPED = 0.9;
const LEAST_SHARE = 0.3;
const LEAST_SCALE = 1;

// Keeps frames fast by lowering the particle share and, if that does nothing,
// the pixel scale. It acts on two slow windows in a row, so one long frame
// changes nothing. A step that does not make frames faster is undone; when
// neither lever helps, something else caps the frame rate (a 30 fps low-power
// mode, for one) and the governor stops rather than degrade a capable device.
// Frames that take over 100 ms for two windows, or still do when it stops,
// make it report `hopeless`: a still frame serves that device better than a
// slideshow.
export function createGovernor(scale: number): Governor {
  let budget: Budget = { share: 1, scale };
  let lever: "share" | "scale" = "share";
  let trial: { readonly from: Budget; readonly mean: number } | undefined;
  let warmup = WARMUP_MS;
  let total = 0;
  let counted = 0;
  let slowWindows = 0;
  let crawlingWindows = 0;
  let done = false;
  let hopeless = false;

  const lowered = (): Budget | undefined => {
    if (lever === "share" && budget.share > LEAST_SHARE) {
      return { ...budget, share: Math.max(LEAST_SHARE, budget.share * 0.7) };
    }
    if (lever === "scale" && budget.scale > LEAST_SCALE) {
      return { ...budget, scale: Math.max(LEAST_SCALE, budget.scale - 0.5) };
    }
    return undefined;
  };
  const stop = (mean: number): void => {
    done = true;
    hopeless = mean > HOPELESS_MS;
  };

  return {
    get budget() {
      return budget;
    },
    get hopeless() {
      return hopeless;
    },
    feed(milliseconds) {
      if (done || milliseconds > PAUSE_MS) return undefined;
      if (warmup > 0) {
        warmup -= milliseconds;
        return undefined;
      }
      total += Math.min(milliseconds, HICCUP_MS);
      counted += 1;
      if (total < WINDOW_MS || counted < WINDOW_FRAMES) return undefined;
      const mean = total / counted;
      total = 0;
      counted = 0;

      crawlingWindows = mean > HOPELESS_MS ? crawlingWindows + 1 : 0;
      if (crawlingWindows === 2) {
        stop(mean);
        return undefined;
      }
      if (trial) {
        const { from, mean: before } = trial;
        trial = undefined;
        if (mean > before * HELPED) {
          budget = from;
          if (lever === "scale") stop(mean);
          lever = "scale";
          return budget;
        }
      }
      slowWindows = mean > SLOW_MS ? slowWindows + 1 : 0;
      if (slowWindows < 2) return undefined;
      slowWindows = 0;
      let next = lowered();
      if (!next && lever === "share") {
        lever = "scale";
        next = lowered();
      }
      if (!next) {
        stop(mean);
        return undefined;
      }
      trial = { from: budget, mean };
      budget = next;
      return budget;
    },
  };
}
