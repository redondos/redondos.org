// Draws each particle as a capsule stretched over the path it covered this
// frame: a round grain when it rests, a continuous streak when it moves.
// Instanced: four corners per particle, picked from the vertex index.
precision highp float;

layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aVel;
layout(location = 2) in vec2 aHome;
layout(location = 3) in vec2 aSeed;

uniform vec2 uResolution; // canvas size, CSS px
uniform float uScale;     // device px per CSS px
uniform vec4 uBox;        // bounds of the name: x, y, width, height
uniform float uHue;       // radians
uniform float uGain;      // light a resting particle adds each frame
uniform float uMotion;    // how much more a moving particle adds: it leaves a trail instead of piling up
uniform float uSize;      // grain diameter, CSS px
uniform float uDt;

out vec3 vLight;
out vec2 vLocal;        // position inside the capsule, in radii, measured from its head
flat out float vReach;  // length of the capsule's spine, in radii

const float HUE_SPAN = 0.5;   // hue shift across the width of the name, radians
const float HUE_GRAIN = 0.4;  // hue variation between neighbours, radians
const float CHROMA = 0.09;
const float DUST_LIGHT = 0.42;

// OKLCH to gamma-encoded sRGB with Björn Ottosson's OKLab matrices.
// color.ts carries the same numbers: change both together.
vec3 oklch(float lightness, float chroma, float hue) {
  float a = chroma * cos(hue);
  float b = chroma * sin(hue);
  vec3 lms = vec3(
    lightness + 0.3963377774 * a + 0.2158037573 * b,
    lightness - 0.1055613458 * a - 0.0638541728 * b,
    lightness - 0.0894841775 * a - 1.2914855480 * b);
  lms = lms * lms * lms;
  vec3 rgb = clamp(vec3(
    4.0767416621 * lms.x - 3.3077115913 * lms.y + 0.2309699292 * lms.z,
    -1.2684380046 * lms.x + 2.6097574011 * lms.y - 0.3413193965 * lms.z,
    -0.0041960863 * lms.x - 0.7034186147 * lms.y + 1.7076147010 * lms.z), 0.0, 1.0);
  return mix(12.92 * rgb, 1.055 * pow(rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, rgb));
}

void main() {
  float radius = 0.5 * max(1.5 / uScale, uSize * (0.85 + 0.4 * aSeed.x));
  vec2 path = aVel * uDt;
  float travelled = length(path);
  vec2 along = travelled > 1e-4 ? path / travelled : vec2(1.0, 0.0);
  vec2 across = vec2(-along.y, along.x);

  float head = float(gl_VertexID >> 1);
  float side = float(gl_VertexID & 1) * 2.0 - 1.0;
  vReach = travelled / radius;
  vLocal = vec2(head * (vReach + 2.0) - vReach - 1.0, side);
  vec2 corner = aPos + (along * vLocal.x + across * vLocal.y) * radius;
  vec2 clip = corner / uResolution * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);

  float place = clamp((aHome.x - uBox.x) / uBox.z, 0.0, 1.0) - 0.5;
  float grain = fract(aSeed.y * 13.7);
  vec3 colour = oklch(mix(0.81, 0.89, aSeed.x), CHROMA, uHue + place * HUE_SPAN + (grain - 0.5) * HUE_GRAIN);

  // A moving grain gets more light than a resting one, then spreads it along
  // its streak: slow drift stays visible, fast travel thins to a whisper.
  float light = uGain * mix(1.0, uMotion, clamp(0.5 * vReach, 0.0, 1.0)) / (1.0 + 0.5 * vReach);
  light *= mix(1.0, DUST_LIGHT, step(aSeed.y, DUST)) * (0.8 + 0.4 * fract(aSeed.x * 7.3));
  vLight = colour * light;
}
