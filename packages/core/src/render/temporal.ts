// Gộp khung theo thời gian (TAA có phóng hình) và nhoè chuyển động. Mỗi khung ống kính nhích đi một phần điểm ảnh, kết quả gộp dần với các khung trước:
// cạnh hết răng cưa, bóng khuất và ảnh soi hết lấm tấm, hình nét hơn cỡ bộ đệm vẽ. Cách làm theo INSIDE của Playdead (GDC 2016) và TAAU của Unreal; công thức ở shaders.ts.
import * as THREE from 'three';
import { Target, rawTexture, type Shader } from './gl.ts';
import { Motion } from './motion.ts';

/** một ô của bản đồ nhoè rộng chừng này điểm ảnh nửa độ phân giải, cũng là tầm nhoè xa nhất về mỗi phía */ export const TILE = 12;
/** camera nhảy xa hơn chừng này mét trong một khung là chuyển cảnh: bỏ hình cũ */ const CUT = 3;
const halton = (i: number, b: number): number => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
/** Độ nhích thứ `i` của ống kính, -0,5..0,5 điểm ảnh. `grow`: canvas lớn hơn bộ đệm vẽ mấy lần; phóng càng lớn càng cần nhiều chỗ đứng khác nhau. */
export function nudgeAt(i: number, grow: number): [number, number] { const n = (i % Math.min(32, Math.ceil(8 * grow * grow))) + 1; return [halton(n, 2) - 0.5, halton(n, 3) - 0.5]; }

/**
 * Hoa văn chấm để nhìn xuyên (ma trận 4x4) phải đổi ô mỗi khung: mỗi điểm lần lượt qua đủ 16 ngưỡng, xen kẽ cao thấp, nên gộp khung trộn chấm thành trong mờ đều.
 * Vật liệu cộng `SIFT.value` vào toạ độ điểm ảnh trước khi tra ma trận; hậu kỳ ghi mỗi khung, mức không gộp khung thì luôn là 0.
 */
export const SIFT = { value: new THREE.Vector2() };
const ORDER = [0, 1, 5, 4, 2, 3, 7, 6, 10, 11, 15, 14, 8, 9, 13, 12];
export const siftAt = (frame: number, out: THREE.Vector2): THREE.Vector2 => { const i = ORDER[frame & 15]; return out.set(i & 3, i >> 2); };

type Use = (name: 'resolve' | 'flow' | 'tile' | 'spread') => Shader;
export class Temporal {
  readonly motion: Motion;
  /** hai bộ đệm cỡ canvas thay phiên: hình đã gộp tới khung trước, và chỗ ghi khung này; alpha = đã gộp mấy khung */ readonly kept: readonly [Target, Target];
  /** nửa độ phân giải: vận tốc để nhoè; từng ô: nhanh nhất và chậm nhất trong ô, rồi trong chín ô quanh nó */ readonly flow: Target; readonly tile: Target; readonly spread: Target;
  /** độ nhích của khung này theo phần của khung hình */ readonly nudge = new THREE.Vector2(); /** của khung trước */ readonly nudged = new THREE.Vector2();
  /** số khung đã vẽ */ frame = 0;
  private r: THREE.WebGLRenderer; private gl: WebGL2RenderingContext; private camera: THREE.PerspectiveCamera; private use: Use; private draw: () => void;
  /** ma trận chiếu chưa nhích: của khung này, của khung đã gộp gần nhất; và phép đổi từ khung này về khung đó */ private eye = new THREE.Matrix4(); private was = new THREE.Matrix4(); private back = new THREE.Matrix4();
  private at = new THREE.Vector3(); private last = new THREE.Vector3(); private cut = true; /** ô nào của `kept` là hình cũ, -1 = chưa có */ private old = -1;
  private lens: [number, number] = [0, 0]; private px: [number, number] = [0, 0];

  constructor(r: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, use: Use, draw: () => void, bend = 0) {
    this.r = r; this.gl = r.getContext() as WebGL2RenderingContext; this.camera = camera; this.use = use; this.draw = draw; this.motion = new Motion(r, camera, bend);
    this.kept = [new Target(this.gl, 'rgba'), new Target(this.gl, 'rgba')]; this.flow = new Target(this.gl, 'flow'); this.tile = new Target(this.gl, 'rgba'); this.spread = new Target(this.gl, 'rgba');
  }
  size(w: number, h: number, blur: boolean): void {
    this.motion.size(w, h);
    if (!blur) return;
    const a = (w + 1) >> 1, b = (h + 1) >> 1, c = Math.ceil(a / TILE), d = Math.ceil(b / TILE);
    this.flow.size(a, b); this.tile.size(c, d); this.spread.size(c, d);
  }
  /** Gọi trước khi vẽ cảnh: nhích ống kính. Vẽ xong phải gọi `release`. */
  hold(w: number, h: number): void {
    const { camera, gl, eye, at } = this, e = camera.projectionMatrix.elements, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    if (this.kept[0].w !== W || this.kept[0].h !== H) { for (const t of this.kept) t.size(W, H); this.old = -1; }
    camera.updateMatrixWorld(); eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); at.setFromMatrixPosition(camera.matrixWorld);
    this.cut = this.old < 0 || at.distanceTo(this.last) > CUT; if (this.cut) this.was.copy(eye);
    this.back.copy(eye).invert().premultiply(this.was);
    this.lens = [e[8], e[9]]; this.px = nudgeAt(this.frame++, W / w); this.nudged.copy(this.nudge); this.nudge.set(this.px[0] / w, this.px[1] / h);
    e[8] -= this.nudge.x * 2; e[9] -= this.nudge.y * 2;
    this.motion.begin();
  }
  /** khung này vừa chuyển cảnh: đừng lấy gì của khung trước */
  get fresh(): boolean { return this.cut; }
  /** trả ống kính về chỗ cũ */
  release(): void { const e = this.camera.projectionMatrix.elements; [e[8], e[9]] = this.lens; }
  /** Đo vận tốc các vật tự động đậy. Gọi ngay sau khi vẽ cảnh, lúc three còn cầm GL. */
  measure(scene: THREE.Object3D, depth: THREE.Texture): void { this.motion.draw(scene, depth, this.camera.near, this.camera.far, this.eye, this.was); }
  /** những gì `AO_KEEP` cần để lần về chỗ cũ của từng điểm */
  track(s: Shader): void { const c = this.camera; s.tex('tVel', rawTexture(this.r, this.motion.texture)).set('uBack', this.back).num('uNF', c.near * c.far, c.far, c.far - c.near).num('uNudge', this.nudge.x, this.nudge.y, this.nudged.x, this.nudged.y); }
  /** những gì bước đắp sáng cần để ghi kèm vận tốc từng điểm */
  trail(s: Shader): void { s.tex('tVel', rawTexture(this.r, this.motion.texture)).tex('tPast', rawTexture(this.r, this.motion.past)).set('uBack', this.back).num('uNudge', this.nudge.x, this.nudge.y); }
  /** Gộp khung này (`lit`: đã có bóng khuất, ánh sáng dội, không khí; lớp kèm là vận tốc) vào hình cũ. Trả hình cỡ canvas. */
  resolve(lit: Target): WebGLTexture {
    const i = this.old === 0 ? 1 : 0, now = this.kept[i], old = this.kept[1 - i];
    now.bind();
    this.use('resolve').use().tex('tNew', lit.tex).tex('tOld', old.tex).tex('tGo', lit.side).num('uNudge', this.px[0], this.px[1], this.cut ? 0 : 1);
    this.draw(); this.old = i; this.was.copy(this.eye); this.last.copy(this.at);
    return now.tex!;
  }
  /** Chuẩn bị bản đồ nhoè. `go`: vận tốc từng điểm. `gain`: màn trập mở mấy khung. `pan`: phần nhoè giữ lại khi chỉ có camera dời. */
  smear(z: WebGLTexture, go: WebGLTexture, gain: number, pan: number): void {
    const { flow, tile, spread, camera: c } = this;
    flow.bind();
    this.use('flow').use().tex('tZ', z).tex('tGo', go).set('uBack', this.back).num('uNF', c.near * c.far, c.far, c.far - c.near).num('uRun', gain, pan, (TILE * 2) / flow.h, flow.w / flow.h).num('uNudge', this.nudge.x, this.nudge.y);
    this.draw();
    tile.bind(); this.use('tile').use().tex('tFlow', flow.tex); this.draw();
    spread.bind(); this.use('spread').use().tex('tTile', tile.tex); this.draw();
  }
  dispose(): void { this.motion.dispose(); for (const t of [...this.kept, this.flow, this.tile, this.spread]) t.dispose(); }
}
