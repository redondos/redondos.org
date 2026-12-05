precision highp float;

uniform sampler2D uTrail;
uniform vec3 uBackground;
uniform vec2 uCentre;  // centre of the name, in uv
uniform float uAspect;

in vec2 vUv;
out vec4 outColor;

const float EXPOSURE = 1.5;
const float LIFT = 0.35; // how much lighter the background is behind the name

// Interleaved gradient noise (Jorge Jimenez): a dither that hides 8-bit banding in the fades.
float dither(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

void main() {
  // Soft shoulder: dense letters approach white instead of clipping.
  vec3 light = 1.0 - exp(-EXPOSURE * texture(uTrail, vUv).rgb);
  vec2 fromCentre = (vUv - uCentre) * vec2(uAspect, 1.0);
  vec3 background = uBackground * (1.0 + LIFT * exp(-3.0 * dot(fromCentre, fromCentre)));
  vec3 colour = background + light * (1.0 - background);
  outColor = vec4(colour + (dither(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
