import { createProgram, uniforms } from "./gl";
import type { Box } from "./layout";
import type { PointerSample } from "./pointer";
import drawFrag from "./shaders/draw.frag.glsl?raw";
import drawVert from "./shaders/draw.vert.glsl?raw";
import stepFrag from "./shaders/step.frag.glsl?raw";
import stepVert from "./shaders/step.vert.glsl?raw";

// Share of the particles that never settle and keep drifting around the name.
export const DUST = 0.04;

export type Motion = {
  readonly time: number;
  readonly dt: number;
  readonly unit: number;
  readonly settle: number;
  readonly box: Box;
  readonly lines: number;
  readonly pointer: PointerSample;
};

export type Look = {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly box: Box;
  readonly hue: number;
  readonly gain: number;
  readonly motion: number;
  readonly size: number;
  readonly dt: number;
};

export type Particles = {
  seed(state: Float32Array): void;
  setHomes(statics: Float32Array): void;
  step(count: number, motion: Motion): void;
  draw(count: number, look: Look): void;
};

const STRIDE = 4 * Float32Array.BYTES_PER_ELEMENT;
const HALF = 2 * Float32Array.BYTES_PER_ELEMENT;

type Wiring = {
  readonly state: WebGLBuffer;
  readonly statics: WebGLBuffer;
  readonly perInstance: boolean;
};

// Both programs read the same four attributes: once per vertex when stepping,
// once per instance when drawing, where each particle becomes a four-corner strip.
function vertexArray(gl: WebGL2RenderingContext, wiring: Wiring): WebGLVertexArrayObject {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  const attribute = (location: number, offset: number): void => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, STRIDE, offset);
    gl.vertexAttribDivisor(location, wiring.perInstance ? 1 : 0);
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, wiring.state);
  attribute(0, 0);
  attribute(1, HALF);
  gl.bindBuffer(gl.ARRAY_BUFFER, wiring.statics);
  attribute(2, 0);
  attribute(3, HALF);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  return array;
}

// Particle state lives on the GPU: [x, y, vx, vy] per particle in two buffers
// that swap roles every step, plus a static [homeX, homeY, seedA, seedB].
export function createParticles(gl: WebGL2RenderingContext): Particles {
  const defines = `#define DUST ${DUST.toFixed(4)}`;
  const stepProgram = createProgram(gl, { vertex: stepVert, fragment: stepFrag, defines, varyings: ["vPos", "vVel"] });
  const stepUniform = uniforms(gl, stepProgram, [
    "uTime",
    "uDt",
    "uUnit",
    "uSettle",
    "uBox",
    "uLines",
    "uPointer",
    "uPointerVel",
    "uPointerForce",
    "uBurst",
  ]);
  const drawProgram = createProgram(gl, { vertex: drawVert, fragment: drawFrag, defines });
  const drawUniform = uniforms(gl, drawProgram, [
    "uResolution",
    "uScale",
    "uBox",
    "uHue",
    "uGain",
    "uMotion",
    "uSize",
    "uDt",
  ]);

  const statics = gl.createBuffer();
  const states = [gl.createBuffer(), gl.createBuffer()] as const;
  const wire = (perInstance: boolean) =>
    [
      vertexArray(gl, { state: states[0], statics, perInstance }),
      vertexArray(gl, { state: states[1], statics, perInstance }),
    ] as const;
  const stepArrays = wire(false);
  const drawArrays = wire(true);
  let front: 0 | 1 = 0;

  return {
    seed(state) {
      for (const buffer of states) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, state, gl.DYNAMIC_COPY);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    },

    setHomes(data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, statics);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    },

    step(count, motion) {
      const { box, pointer } = motion;
      const back: 0 | 1 = front === 0 ? 1 : 0;
      gl.useProgram(stepProgram);
      gl.uniform1f(stepUniform("uTime"), motion.time);
      gl.uniform1f(stepUniform("uDt"), motion.dt);
      gl.uniform1f(stepUniform("uUnit"), motion.unit);
      gl.uniform1f(stepUniform("uSettle"), motion.settle);
      gl.uniform4f(stepUniform("uBox"), box.x, box.y, box.width, box.height);
      gl.uniform1f(stepUniform("uLines"), motion.lines);
      gl.uniform2f(stepUniform("uPointer"), pointer.x, pointer.y);
      gl.uniform2f(stepUniform("uPointerVel"), pointer.vx, pointer.vy);
      gl.uniform1f(stepUniform("uPointerForce"), pointer.force);
      gl.uniform3f(stepUniform("uBurst"), pointer.burstX, pointer.burstY, pointer.burst);

      gl.bindVertexArray(stepArrays[front]);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, states[back]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      front = back;
    },

    draw(count, look) {
      const { box } = look;
      gl.useProgram(drawProgram);
      gl.uniform2f(drawUniform("uResolution"), look.width, look.height);
      gl.uniform1f(drawUniform("uScale"), look.scale);
      gl.uniform4f(drawUniform("uBox"), box.x, box.y, box.width, box.height);
      gl.uniform1f(drawUniform("uHue"), look.hue);
      gl.uniform1f(drawUniform("uGain"), look.gain);
      gl.uniform1f(drawUniform("uMotion"), look.motion);
      gl.uniform1f(drawUniform("uSize"), look.size);
      gl.uniform1f(drawUniform("uDt"), look.dt);
      gl.bindVertexArray(drawArrays[front]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
  };
}
