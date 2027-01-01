// Chân dung: vẽ đúng người mẫu, đúng màu da, tóc, áo của một người vào ảnh vuông nhỏ, để thẻ và gia phả nhận ra được người đang đi ngoài phố.
// Vẽ bằng chính renderer của cảnh, mỗi khung nhiều nhất một ảnh, đọc về không chặn; ảnh giữ lại theo người và tuổi.
import * as THREE from 'three';
import type { Kit } from './gfx.ts';
import type { Photos } from './photos.ts';

const SIZE = 176, HEAD = 4, white = () => { const t = new THREE.DataArrayTexture(new Uint8Array(4).fill(255), 1, 1, 1); t.needsUpdate = true; return t; };
export interface Style { name: string; colors: (number | string)[]; shade: number; row: number }
export function createFaces(renderer: THREE.WebGLRenderer, kit: Kit, bones: THREE.DataTexture, /** bộ người chưa có ảnh dán thì null: lấy màu đỉnh */ photos: Photos | null, style: (id: number, sex: number, age: number) => Style) {
  const tones = Array.from({ length: 8 }, () => new THREE.Color()), u = { uBones: { value: bones }, uSize: { value: new THREE.Vector2(bones.image.width, bones.image.height) }, uRow: { value: 0 }, uTone: { value: tones }, uPics: { value: photos?.tex ?? white() }, uLayer: { value: 0 }, uPlain: { value: photos ? 0 : 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, glslVersion: THREE.GLSL3,
    vertexShader: `in vec4 _bone; in vec3 color; uniform highp sampler2D uBones; uniform vec2 uSize; uniform float uRow, uPlain; uniform vec3 uTone[8]; out vec3 vN, vC, vAlt; out vec2 vPic;
mat3x4 pose(float b) { int x = int(b) * 3, y = int(uRow); return mat3x4(texelFetch(uBones, ivec2(x, y), 0), texelFetch(uBones, ivec2(x + 1, y), 0), texelFetch(uBones, ivec2(x + 2, y), 0)); }
void main() { mat3x4 B = pose(_bone.x); if (_bone.z < 254.) B = B * (_bone.z / 255.) + pose(_bone.y) * (1. - _bone.z / 255.); vN = vec3(dot(normal, B[0].xyz), dot(normal, B[1].xyz), dot(normal, B[2].xyz)); int z = int(_bone.w + .5);
  vec3 dye = z > 0 ? uTone[z] / .6 : vec3(1.); vAlt = z == 1 ? uTone[2] / max(uTone[1], vec3(.01)) : z > 2 ? 1. / max(dye, vec3(.01)) : vec3(1.); vC = uPlain > .5 ? (z > 0 ? dye * color.r : color) : dye; if (uPlain > .5) vAlt = vec3(1.); vPic = uv; gl_Position = projectionMatrix * viewMatrix * vec4(vec4(position, 1.) * B, 1.); }`,
    fragmentShader: `precision highp sampler2DArray; in vec3 vN, vC, vAlt; in vec2 vPic; uniform sampler2DArray uPics; uniform float uLayer; out vec4 o;
void main() { vec4 t = texture(uPics, vec3(vPic, uLayer)); if (t.a < .5) discard; vec3 c = vC * t.rgb * mix(vec3(1.), vAlt, clamp((1. - t.a) * 2.5, 0., 1.)), n = normalize(gl_FrontFacing ? vN : -vN);
  vec3 l = vec3(.5, .52, .5) * (.75 + .25 * n.y) + vec3(.98, .92, .84) * max(dot(n, normalize(vec3(-.45, .6, .75))), 0.) * .78 + vec3(.3, .36, .46) * max(dot(n, normalize(vec3(.9, .2, -.1))), 0.) * .5; c *= l; o = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.); }`, side: THREE.DoubleSide,
  });
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat), cam = new THREE.OrthographicCamera(-0.2, 0.2, 0.2, -0.2, 0.1, 4), rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 }), paper = new THREE.Color(0xe6e1d6), was = new THREE.Color(), c = new THREE.Color(); mesh.frustumCulled = false; scene.add(mesh);
  /** đỉnh đầu cao bao nhiêu, tâm đầu ở đâu theo chiều trước sau */ const tops = new Map<string, [number, number]>(), topOf = (n: string, g: THREE.BufferGeometry): [number, number] => { let t = tops.get(n); if (t) return t; const p = g.attributes.position, b = g.attributes._bone; let y = 0, a = 9, z = -9; for (let i = 0; i < p.count; i++) if ((b.getZ(i) > 127 ? b.getX(i) : b.getY(i)) === HEAD) { y = Math.max(y, p.getY(i)); a = Math.min(a, p.getZ(i)); z = Math.max(z, p.getZ(i)); } t = [y, (a + z) / 2]; tops.set(n, t); return t; };
  const done = new Map<string, string>(), queue: { key: string; s: Style }[] = [], waiting = new Map<string, HTMLImageElement[]>(), out = document.createElement('canvas'), ctx = out.getContext('2d')!; out.width = out.height = SIZE; let busy = false;
  const stats = { drawn: 0, ms: 0 };
  return {
    stats,
    /** gắn chân dung vào thẻ ảnh; chưa có thì xếp hàng vẽ */
    into(img: HTMLImageElement, id: number, sex: number, age: number): void { const s = style(id, sex, age), key = `${id}:${s.name}:${age > 48 ? 1 : 0}`, url = done.get(key); if (url) { img.src = url; return; } const l = waiting.get(key); if (l) l.push(img); else { waiting.set(key, [img]); queue.push({ key, s }); } },
    /** gọi mỗi khung, sau khi vẽ xong cảnh */
    step(): void {
      if (busy || !queue.length) return; const { key, s } = queue.shift()!, g = kit.get(`${s.name}~0`), layer = photos ? photos.layer[s.name] : 0; if (!g || layer === undefined) { waiting.delete(key); return; } const t0 = performance.now(); busy = true;
      mesh.geometry = g; u.uRow.value = s.row; u.uLayer.value = layer; s.colors.forEach((h, i) => { tones[i].set(h); if (i === 1) tones[i].multiplyScalar(s.shade); });
      const [y, z] = topOf(s.name, g); cam.position.set(Math.sin(0.32) * 2, y - 0.1, z + Math.cos(0.32) * 2); cam.lookAt(0, y - 0.155, z); cam.updateMatrixWorld();
      const auto = renderer.autoClear, k = renderer.getClearAlpha(), rts = renderer.getRenderTarget(), shadow = renderer.shadowMap.autoUpdate; renderer.getClearColor(was); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(c.copy(paper).convertLinearToSRGB(), 1); renderer.autoClear = true; renderer.render(scene, cam); renderer.setRenderTarget(rts); renderer.setClearColor(was, k); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = shadow;
      const px = new Uint8Array(SIZE * SIZE * 4); stats.drawn++; stats.ms = Math.max(stats.ms, performance.now() - t0);
      void renderer.readRenderTargetPixelsAsync(rt, 0, 0, SIZE, SIZE, px).then(() => { const d = ctx.createImageData(SIZE, SIZE); for (let r = 0; r < SIZE; r++) d.data.set(px.subarray((SIZE - 1 - r) * SIZE * 4, (SIZE - r) * SIZE * 4), r * SIZE * 4); ctx.putImageData(d, 0, 0); const url = out.toDataURL('image/webp', 0.9); done.set(key, url); for (const i of waiting.get(key) ?? []) i.src = url; waiting.delete(key); if (done.size > 400) done.delete(done.keys().next().value!); }).finally(() => { busy = false; });
    },
  };
}
export type Faces = ReturnType<typeof createFaces>;
