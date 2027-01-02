// Lớp mỏng trên WebGL2 cho hậu kỳ: shader vẽ một tam giác phủ khung và bộ đệm vẽ. Không đi qua three nên mỗi lượt chỉ tốn vài lệnh GL.
import type * as THREE from 'three';

type GL = WebGL2RenderingContext;
/** số, Vector2..4, Color hoặc Matrix4 của three */
export type Value = number | THREE.Vector2 | THREE.Vector3 | THREE.Vector4 | THREE.Color | THREE.Matrix4;
interface Slot { loc: WebGLUniformLocation; type: number; unit: number }

const VERT = `#version 300 es
out vec2 uv;
void main() { vec2 p = vec2(gl_VertexID << 1 & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

interface Program { prog: WebGLProgram; at: Map<string, Slot> | null }
/** Mã nguồn -> chương trình, giữ suốt đời trang: đổi mức chất lượng giữa trận không biên dịch lại. Số bản có hạn vì mỗi mức chỉ sinh ra một bộ. */
const programs = new WeakMap<GL, Map<string, Program>>();

/** Phải bật tiện ích này TRƯỚC khi liên kết shader: trình duyệt chỉ theo dõi "dịch xong chưa" cho chương trình liên kết sau đó, với cái liên kết trước thì câu hỏi ấy bắt luồng chính đứng chờ. */
export const parallel = (gl: GL): { COMPLETION_STATUS_KHR: number } | null => gl.getExtension('KHR_parallel_shader_compile');
/** Một lượt vẽ phủ khung. `frag` không ghi #version, precision, `in vec2 uv`. Uniform nào shader không dùng tới thì ghi vào bị bỏ qua. */
export class Shader {
  private gl: GL; private prog: WebGLProgram; private name: string; private kept: Program; private at: Map<string, Slot> | null = null;
  constructor(gl: GL, name: string, frag: string, defines: Record<string, number | string> = {}) {
    this.gl = gl; this.name = name; parallel(gl);
    const head = `#version 300 es\n${Object.entries(defines).map(([k, v]) => `#define ${k} ${v}`).join('\n')}\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\nin vec2 uv;\n`;
    const all = programs.get(gl) ?? new Map<string, Program>(), key = head + frag, old = all.get(key);
    programs.set(gl, all);
    // mất context thì chương trình cũ không còn là của nó nữa
    if (old && gl.isProgram(old.prog)) { this.kept = old; this.prog = old.prog; this.at = old.at; return; }
    this.prog = gl.createProgram(); this.kept = { prog: this.prog, at: null }; all.set(key, this.kept);
    for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, head + frag]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(this.prog, s); gl.deleteShader(s);
    }
    gl.linkProgram(this.prog); // chưa hỏi kết quả: hỏi ngay là bắt luồng chính chờ biên dịch
  }
  /** đã dịch xong chưa: hỏi mà không chờ */
  get ready(): boolean { const { gl } = this, k = parallel(gl); return this.drawn || !k || gl.isContextLost() || gl.getProgramParameter(this.prog, k.COMPLETION_STATUS_KHR) === true; }
  private scan(): Map<string, Slot> {
    const { gl, prog } = this, at = new Map<string, Slot>();
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) {
      const logs = gl.getAttachedShaders(prog)?.map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`Shader hậu kỳ "${this.name}" lỗi: ${gl.getProgramInfoLog(prog)}\n${logs}`);
    }
    let unit = 0;
    for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) ?? 0; i < n; i++) {
      const u = gl.getActiveUniform(prog, i)!, loc = gl.getUniformLocation(prog, u.name);
      if (!loc) continue;
      const tex = u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_2D_SHADOW;
      if (tex) gl.uniform1i(loc, unit);
      at.set(u.name, { loc, type: u.type, unit: tex ? unit++ : -1 });
    }
    return at;
  }
  /** đã dùng lần nào chưa, tính cả ở bộ hậu kỳ trước */
  get drawn(): boolean { return this.kept.at !== null; }
  use(): this { this.gl.useProgram(this.prog); this.at ??= this.kept.at ??= this.scan(); return this; }
  /** Gỡ mọi texture khỏi chỗ shader này đọc. Vẽ thử mà để sót của lượt trước thì có thể trúng đúng bộ đệm đang vẽ vào: trình duyệt huỷ cả lượt vẽ. */
  blank(): this { for (const [k, u] of this.at!) if (u.unit >= 0) this.tex(k, null); return this; }
  tex(name: string, t: WebGLTexture | null): this {
    const u = this.at!.get(name), { gl } = this;
    if (u) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, t); }
    return this;
  }
  /** số hoặc vec2..4, theo kiểu khai trong shader */
  num(name: string, x: number, y = 0, z = 0, w = 0): this {
    const u = this.at!.get(name), { gl } = this;
    if (!u) return this;
    if (u.type === gl.FLOAT) gl.uniform1f(u.loc, x); else if (u.type === gl.FLOAT_VEC2) gl.uniform2f(u.loc, x, y);
    else if (u.type === gl.FLOAT_VEC3) gl.uniform3f(u.loc, x, y, z); else if (u.type === gl.FLOAT_VEC4) gl.uniform4f(u.loc, x, y, z, w);
    else throw new Error(`Uniform ${this.name}.${name}: chưa hỗ trợ kiểu ${u.type}`);
    return this;
  }
  set(name: string, v: Value): this {
    if (typeof v === 'number') return this.num(name, v);
    if ('elements' in v) { const u = this.at!.get(name); if (u) this.gl.uniformMatrix4fv(u.loc, false, v.elements); return this; }
    if ('isColor' in v) return this.num(name, v.r, v.g, v.b);
    const q = v as THREE.Vector4;
    return this.num(name, q.x, q.y, q.z, q.w);
  }
}

/** kiểu bộ đệm: `ldr` 8 bit, `hdr` 32 bit không alpha, `rgba` 64 bit có alpha, `z` một số thực 32 bit, `one` một kênh 8 bit, `flow` hai số thực 16 bit */
export type Format = 'ldr' | 'hdr' | 'rgba' | 'z' | 'one' | 'flow';
/** Máy vẽ được vào số thực 32 bit (`z`) và `hdr`. Không có thì hậu kỳ bỏ mọi thứ cần độ sâu. */
export const hasFloat = (gl: GL): boolean => gl.getExtension('EXT_color_buffer_float') !== null;
/** Số mẫu khử răng cưa nhiều nhất, không quá `want`, mà bộ đệm kiểu này chịu được; -1 = không vẽ vào kiểu này được. */
export function samplesFor(gl: GL, internal: number, want: number): number {
  let memo = counts.get(gl); if (!memo) counts.set(gl, (memo = new Map()));
  let s = memo.get(internal);
  if (s === undefined) memo.set(internal, (s = gl.getInternalformatParameter(gl.RENDERBUFFER, internal, gl.SAMPLES) as Int32Array | null));
  return s ? s.reduce((m, n) => (n <= want && n > m ? n : m), 0) : -1;
}
/** hỏi là chờ GPU trả lời, mà độ phân giải động đổi cỡ bộ đệm giữa trận: hỏi một lần rồi nhớ */
const counts = new WeakMap<GL, Map<number, Int32Array | null>>();
export class Target {
  tex: WebGLTexture | null = null; /** lớp vẽ cùng lúc, `layout(location = 1)` */ side: WebGLTexture | null = null; w = 0; h = 0;
  private gl: GL; private format: Format; private mips: number; private also: Format | null; private fbo: WebGLFramebuffer | null = null;
  constructor(gl: GL, format: Format, mips = 1, also: Format | null = null) { this.gl = gl; this.format = format; this.mips = mips; this.also = also; }
  size(w: number, h: number): void {
    w = Math.max(1, w); h = Math.max(1, h);
    if (this.tex && w === this.w && h === this.h) return;
    this.dispose();
    const { gl } = this;
    this.w = w; this.h = h; this.fbo = gl.createFramebuffer(); this.tex = this.make(this.format, this.mips);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    if (!this.also) return;
    this.side = this.make(this.also, 1);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.side, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }
  private make(format: Format, mips: number): WebGLTexture {
    const { gl, w, h } = this, near = format === 'z' || format === 'flow', tex = gl.createTexture();
    const inner = { ldr: gl.RGBA8, hdr: hasFloat(gl) ? gl.R11F_G11F_B10F : gl.RGBA16F, rgba: gl.RGBA16F, z: gl.R32F, one: gl.R8, flow: gl.RG16F }[format];
    const levels = Math.min(mips, this.levels);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, inner, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? (levels > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST) : levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  /** Vẽ vào đây. Khung cũ bị phủ hết nên báo GPU khỏi nạp lại: máy vẽ theo ô (điện thoại, Apple) đỡ một lượt đọc bộ nhớ. */
  bind(): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.w, this.h);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, this.also ? [gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0]);
  }
  /** số bậc đang có */
  get levels(): number { return Math.min(this.mips, Math.floor(Math.log2(Math.max(this.w, this.h, 1))) + 1); }
  /** Dựng các bậc nhỏ hơn bằng shader của mình (`step` nhận số bậc nguồn rồi vẽ), cho thứ không được trung bình như độ sâu. Mỗi lượt chỉ cho đọc đúng bậc nguồn: bậc đang vẽ mà còn nằm trong tầm đọc thì trình duyệt huỷ lượt vẽ. */
  reduce(step: (from: number) => void): void {
    const { gl, levels } = this, T = gl.TEXTURE_2D, to = (level: number) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T, this.tex, level);
    if (levels < 2) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    const only = (a: number, b: number) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T, this.tex); gl.texParameteri(T, gl.TEXTURE_BASE_LEVEL, a); gl.texParameteri(T, gl.TEXTURE_MAX_LEVEL, b); };
    for (let i = 1; i < levels; i++) { only(i - 1, i - 1); to(i); gl.viewport(0, 0, Math.max(1, this.w >> i), Math.max(1, this.h >> i)); step(i - 1); }
    only(0, levels - 1); to(0);
  }
  /** dựng các bậc nhỏ hơn, gọi sau khi vẽ xong */
  shrink(): void { const { gl } = this; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.generateMipmap(gl.TEXTURE_2D); }
  dispose(): void { this.gl.deleteTexture(this.tex); this.gl.deleteTexture(this.side); this.gl.deleteFramebuffer(this.fbo); this.tex = this.side = this.fbo = null; }
}

/** Từ đây gọi GL thẳng: đặt lại những gì three có thể để dở. Xong thì `renderer.resetState()` để three quên trạng thái cũ. */
export function takeOver(gl: GL, vao: WebGLVertexArrayObject | null): void {
  for (const k of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.POLYGON_OFFSET_FILL, gl.SAMPLE_ALPHA_TO_COVERAGE]) gl.disable(k);
  gl.colorMask(true, true, true, true); gl.bindVertexArray(vao);
}
/** texture WebGL đằng sau một texture của three (đã được three tải lên) */
export const rawTexture = (r: THREE.WebGLRenderer, t: THREE.Texture | null): WebGLTexture | null =>
  (t && (r.properties.get(t) as { __webglTexture?: WebGLTexture }).__webglTexture) ?? null;
