import type { Rgb } from "./color";
import { createProgram, PieceError, uniforms } from "./gl";
import compositeFrag from "./shaders/composite.frag.glsl?raw";
import fillFrag from "./shaders/fill.frag.glsl?raw";
import screenVert from "./shaders/screen.vert.glsl?raw";

export type Scene = {
  readonly background: Rgb;
  readonly centreX: number;
  readonly centreY: number;
};

export type Surface = {
  resize(width: number, height: number): void;
  begin(keep: number): void;
  present(scene: Scene): void;
};

// Particles are not drawn to the screen directly. They add light to an
// off-screen texture that fades a little every frame, which is what turns a
// moving particle into a trail; `present` then lays that light over the
// background.
export function createSurface(gl: WebGL2RenderingContext): Surface {
  const fill = createProgram(gl, { vertex: screenVert, fragment: fillFrag });
  const fillUniform = uniforms(gl, fill, ["uColor"]);
  const composite = createProgram(gl, { vertex: screenVert, fragment: compositeFrag });
  const compositeUniform = uniforms(gl, composite, ["uTrail", "uBackground", "uCentre", "uAspect"]);
  const noAttributes = gl.createVertexArray();
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  // Half-float keeps long fades smooth. Without it, 8 bits and one extra pass do the job.
  let float =
    gl.getExtension("EXT_color_buffer_half_float") !== null || gl.getExtension("EXT_color_buffer_float") !== null;
  let width = 1;
  let height = 1;

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const allocate = (): boolean => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  };

  const wash = (value: number): void => {
    gl.uniform4f(fillUniform("uColor"), value, value, value, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth;
      height = nextHeight;
      if (!allocate() && float) {
        float = false;
        allocate();
      }
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw new PieceError("framebuffer", "the trail texture cannot be rendered to");
      }
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },

    // `keep` is the share of last frame's light that survives; 0 starts from black.
    // Leaves additive blending on for the particles that follow.
    begin(keep) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, width, height);
      gl.enable(gl.BLEND);
      if (keep <= 0) {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      } else {
        gl.useProgram(fill);
        gl.bindVertexArray(noAttributes);
        gl.blendFunc(gl.ZERO, gl.SRC_COLOR);
        wash(keep);
        if (!float) {
          // Rounding stops an 8-bit fade just above black; subtracting one step finishes it.
          gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
          gl.blendFunc(gl.ONE, gl.ONE);
          wash(1 / 255);
          gl.blendEquation(gl.FUNC_ADD);
        }
      }
      gl.blendFunc(gl.ONE, gl.ONE);
    },

    present(scene) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.disable(gl.BLEND);
      gl.useProgram(composite);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(compositeUniform("uTrail"), 0);
      gl.uniform3f(compositeUniform("uBackground"), scene.background[0], scene.background[1], scene.background[2]);
      gl.uniform2f(compositeUniform("uCentre"), scene.centreX, 1 - scene.centreY);
      gl.uniform1f(compositeUniform("uAspect"), width / height);
      gl.bindVertexArray(noAttributes);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
