precision highp float;

in vec3 vLight;
in vec2 vLocal;
flat in float vReach;
out vec4 outColor;

void main() {
  // Distance to the capsule's spine, which runs from the tail (-vReach) to the head (0).
  float spine = clamp(vLocal.x, -vReach, 0.0);
  float distance2 = (vLocal.x - spine) * (vLocal.x - spine) + vLocal.y * vLocal.y;
  outColor = vec4(vLight * (1.0 - smoothstep(0.2, 1.0, distance2)), 1.0);
}
