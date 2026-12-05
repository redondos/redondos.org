export type Oklch = { readonly l: number; readonly c: number; readonly h: number };
export type Rgb = readonly [red: number, green: number, blue: number];

const START_DEGREES = 70;
const SECONDS_PER_TURN = 720;

function encode(linear: number): number {
  const value = Math.min(1, Math.max(0, linear));
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
}

// OKLCH (hue in degrees) to gamma-encoded sRGB, using Björn Ottosson's OKLab matrices.
// shaders/draw.vert.glsl carries the same numbers: change both together.
export function oklchToSrgb({ l, c, h }: Oklch): Rgb {
  const angle = (h * Math.PI) / 180;
  const a = c * Math.cos(angle);
  const b = c * Math.sin(angle);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    encode(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
    encode(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
    encode(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
  ];
}

export function toCss(rgb: Rgb): string {
  const byte = (channel: number): number => Math.round(channel * 255);
  return `rgb(${byte(rgb[0])} ${byte(rgb[1])} ${byte(rgb[2])})`;
}

export function hueAt(seconds: number): number {
  return (START_DEGREES + (seconds * 360) / SECONDS_PER_TURN) % 360;
}
