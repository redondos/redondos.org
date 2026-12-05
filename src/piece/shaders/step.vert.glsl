// One simulation step per particle, run as transform feedback (no raster).
// Positions are CSS px in canvas space. uUnit is the name's font size, so the
// constants below are in letters and letters per second, not pixels.
precision highp float;

layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aVel;
layout(location = 2) in vec2 aHome;
layout(location = 3) in vec2 aSeed;

uniform float uTime;
uniform float uDt;
uniform float uUnit;
uniform float uSettle;       // seconds since the letters were sampled, negative before
uniform vec4 uBox;           // bounds of the name: x, y, width, height
uniform float uLines;
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uPointerForce; // 0..1, follows pointer speed
uniform vec3 uBurst;         // x, y and strength of the last click or tap

out vec2 vPos;
out vec2 vVel;

const float FLOW_SIZE = 4.0;     // width of a flow feature
const float FLOW_RATE = 0.12;    // how fast the field itself changes
const float FLOW_INTRO = 3.0;    // before the letters exist
const float FLOW_RESTING = 0.5;  // a settled particle only shimmers
const float FLOW_ASTRAY = 14.0;  // a displaced one wanders on its way back
const float FLOW_DUST = 0.8;
const float SPRING = 42.0;
const float REACH = 0.5;         // past this the pull stops growing: far particles drift home, they do not snap
const float GATHER = 0.8;        // extra pull while the name first assembles
const float GATHER_REACH = 1.2;  // and how much further that pull reaches then
const float DAMPING_HOME = 9.0;
const float DAMPING_FREE = 2.4;
const float DUST_SPRING = 0.5;
const float POINTER_RADIUS = 0.8;
const float POINTER_PUSH = 60.0;
const float POINTER_SWIRL = 0.9;  // sideways share of the push, so the wake curls
const float POINTER_DRAG = 2.0;
const float BURST_RADIUS = 1.5;
const float BURST_PUSH = 110.0;

// PCG hash. Integer maths, so it gives the same field on every GPU.
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

vec3 gradient(ivec3 p) {
  uint h = pcg(uint(p.x) + pcg(uint(p.y) + pcg(uint(p.z))));
  return vec3(h & 1023u, (h >> 10u) & 1023u, (h >> 20u) & 1023u) / 511.5 - 1.0;
}

// Gradient noise with quintic interpolation.
float noise(vec3 x) {
  vec3 cell = floor(x);
  vec3 f = x - cell;
  vec3 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec3 p = ivec3(cell);
  float n000 = dot(gradient(p), f);
  float n100 = dot(gradient(p + ivec3(1, 0, 0)), f - vec3(1.0, 0.0, 0.0));
  float n010 = dot(gradient(p + ivec3(0, 1, 0)), f - vec3(0.0, 1.0, 0.0));
  float n110 = dot(gradient(p + ivec3(1, 1, 0)), f - vec3(1.0, 1.0, 0.0));
  float n001 = dot(gradient(p + ivec3(0, 0, 1)), f - vec3(0.0, 0.0, 1.0));
  float n101 = dot(gradient(p + ivec3(1, 0, 1)), f - vec3(1.0, 0.0, 1.0));
  float n011 = dot(gradient(p + ivec3(0, 1, 1)), f - vec3(0.0, 1.0, 1.0));
  float n111 = dot(gradient(p + ivec3(1, 1, 1)), f - vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, w.x), mix(n010, n110, w.x), w.y),
    mix(mix(n001, n101, w.x), mix(n011, n111, w.x), w.y),
    w.z);
}

float stream(vec2 p, float t) {
  return noise(vec3(p, t)) + 0.35 * noise(vec3(p * 2.03 + 17.0, t * 1.7 + 5.0));
}

// The curl of a stream function is divergence free: it stirs the particles
// without ever piling them up or leaving holes.
vec2 flow(vec2 p, float t) {
  const float e = 0.08;
  float dy = stream(p + vec2(0.0, e), t) - stream(p - vec2(0.0, e), t);
  float dx = stream(p + vec2(e, 0.0), t) - stream(p - vec2(e, 0.0), t);
  return vec2(dy, -dx) / (2.0 * e);
}

void main() {
  float unit = uUnit;
  vec2 pos = aPos;
  vec2 vel = aVel;

  // Particles are released in reading order, so the name is written left to right.
  vec2 placed = (aHome - uBox.xy) / uBox.zw;
  float line = clamp(floor(placed.y * uLines), 0.0, uLines - 1.0);
  float order = (line + clamp(placed.x, 0.0, 1.0)) / uLines;
  float release = 0.05 + 0.6 * order + 0.25 * aSeed.x;
  float arrived = smoothstep(release, release + 0.4, uSettle);
  float dust = step(aSeed.y, DUST);
  float tether = arrived * (1.0 - dust);
  float assembling = 1.0 - smoothstep(1.6, 2.6, uSettle);
  float gather = 1.0 + GATHER * assembling;

  vec2 toHome = aHome - pos;
  float away = length(toHome);
  float astray = smoothstep(0.0, 1.5 * unit, away);

  float drift = mix(FLOW_INTRO, mix(FLOW_RESTING, FLOW_ASTRAY, astray), arrived);
  drift = mix(drift, FLOW_DUST, dust);
  vec2 acc = flow(pos / (unit * FLOW_SIZE) + 64.0, uTime * FLOW_RATE) * drift * unit;

  float reach = REACH * (1.0 + GATHER_REACH * assembling) * unit;
  acc += toHome * SPRING * gather * tether * min(1.0, reach / max(away, 1e-4));

  // Each dust grain is loosely tied to its own point in an ellipse around the
  // name. One shared pull towards the centre would herd all the dust into a
  // single plume, wherever that pull and the flow happen to converge.
  float turn = 6.2831853 * fract(aSeed.x * 9.7);
  vec2 radii = 0.5 * uBox.zw * vec2(1.25, 2.4) + unit;
  vec2 anchor = uBox.xy + 0.5 * uBox.zw + radii * sqrt(aSeed.y / DUST) * vec2(cos(turn), sin(turn));
  acc += dust * DUST_SPRING * (anchor - pos);

  // Each particle answers a push with its own strength and its own sideways
  // lean. Pushed all alike, they would leave as one hard ring.
  float eager = 0.4 + 1.2 * aSeed.x;
  float lean = (fract(aSeed.x * 5.3) - 0.5) * 2.0 * POINTER_SWIRL;

  vec2 fromPointer = pos - uPointer;
  float touch = exp(-dot(fromPointer, fromPointer) / (POINTER_RADIUS * POINTER_RADIUS * unit * unit));
  vec2 outward = normalize(fromPointer + 1e-4);
  acc += (outward + lean * vec2(-outward.y, outward.x)) * touch * uPointerForce * POINTER_PUSH * eager * unit;
  acc += uPointerVel * touch * POINTER_DRAG * eager;

  vec2 fromBurst = pos - uBurst.xy;
  float blast = exp(-dot(fromBurst, fromBurst) / (BURST_RADIUS * BURST_RADIUS * unit * unit));
  vec2 blown = normalize(fromBurst + 1e-4);
  acc += (blown + lean * vec2(-blown.y, blown.x)) * blast * uBurst.z * BURST_PUSH * eager * unit;

  float damping = mix(DAMPING_FREE, DAMPING_HOME * sqrt(gather), tether * (1.0 - 0.6 * astray));
  vel = vel * exp(-damping * uDt) + acc * uDt;
  pos += vel * uDt;

  vPos = pos;
  vVel = vel;
}
