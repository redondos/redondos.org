type Stage = "context" | "shader" | "program" | "framebuffer";

export class PieceError extends Error {
  readonly stage: Stage;

  constructor(stage: Stage, detail: string) {
    super(`${stage}: ${detail}`);
    this.name = "PieceError";
    this.stage = stage;
  }
}

export type ProgramSpec = {
  readonly vertex: string;
  readonly fragment: string;
  readonly defines?: string;
  readonly varyings?: readonly string[];
};

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new PieceError("shader", "could not allocate a shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new PieceError("shader", gl.getShaderInfoLog(shader) ?? "compile failed");
  }
  return shader;
}

export function createProgram(gl: WebGL2RenderingContext, spec: ProgramSpec): WebGLProgram {
  const header = `#version 300 es\n${spec.defines ?? ""}\n`;
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, header + spec.vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, header + spec.fragment));
  if (spec.varyings) gl.transformFeedbackVaryings(program, [...spec.varyings], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new PieceError("program", gl.getProgramInfoLog(program) ?? "link failed");
  }
  return program;
}

export type Uniforms<Name extends string> = (name: Name) => WebGLUniformLocation | null;

export function uniforms<Name extends string>(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: readonly Name[],
): Uniforms<Name> {
  const table = new Map<Name, WebGLUniformLocation | null>();
  for (const name of names) table.set(name, gl.getUniformLocation(program, name));
  return (name) => table.get(name) ?? null;
}
