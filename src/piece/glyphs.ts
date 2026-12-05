import type { NameLayout } from "./layout";

export type Homes = {
  readonly points: Float32Array;
  readonly area: number;
};

const PAD = 2;
const INK = 96;
const MIN_SCALE = 0.5;
const MAX_SCALE = 3;

function rasterise(layout: NameLayout, scale: number): ImageData | undefined {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((layout.box.width + PAD * 2) * scale);
  canvas.height = Math.ceil((layout.box.height + PAD * 2) * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return undefined;

  context.font = `${layout.font.weight} ${layout.unit * scale}px ${layout.font.family}`;
  context.fillStyle = "#fff";
  // A letter's DOM box starts one font ascent above its baseline.
  const ascent = context.measureText("A").fontBoundingBoxAscent;
  const baseline = Number.isFinite(ascent) ? ascent : 0;
  context.textBaseline = Number.isFinite(ascent) ? "alphabetic" : "top";
  for (const glyph of layout.glyphs) {
    const x = (glyph.x - layout.box.x + PAD) * scale;
    const y = (glyph.y - layout.box.y + PAD) * scale + baseline;
    context.fillText(glyph.char, x, y);
  }
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function inkCells(image: ImageData): Uint32Array {
  const cells = new Uint32Array(image.width * image.height);
  let found = 0;
  for (let cell = 0; cell < cells.length; cell++) {
    if ((image.data[cell * 4 + 3] ?? 0) > INK) cells[found++] = cell;
  }
  return cells.subarray(0, found);
}

function shuffle(cells: Uint32Array, random: () => number): void {
  for (let index = cells.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    const held = cells[index] ?? 0;
    cells[index] = cells[other] ?? 0;
    cells[other] = held;
  }
}

// Picks a resting place inside the letters for each particle. The name is
// drawn at a resolution where it covers about one cell per particle, so every
// cell gets a particle and the letters fill evenly instead of clumping. Cells
// are shuffled, so any prefix of the result is itself an even sample.
export function sampleHomes(layout: NameLayout, count: number, random: () => number): Homes | undefined {
  const coarse = rasterise(layout, 1);
  if (!coarse) return undefined;
  const area = inkCells(coarse).length;
  if (area === 0) return undefined;

  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.sqrt(count / area)));
  const image = rasterise(layout, scale);
  if (!image) return undefined;
  const cells = inkCells(image);
  if (cells.length === 0) return undefined;
  shuffle(cells, random);

  const points = new Float32Array(count * 2);
  for (let index = 0; index < count; index++) {
    const cell = cells[index % cells.length] ?? 0;
    points[index * 2] = layout.box.x - PAD + ((cell % image.width) + random()) / scale;
    points[index * 2 + 1] = layout.box.y - PAD + (Math.floor(cell / image.width) + random()) / scale;
  }
  return { points, area };
}
