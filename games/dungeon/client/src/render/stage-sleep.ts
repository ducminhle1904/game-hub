// Điện Ngủ phía cảnh: chìa khoá, giá để chìa, phiến đá của câu đố và màn trướng treo dọc tường. Hình dựng bằng code, tô màu đỉnh.
import * as THREE from 'three';
import { rng } from '@hub/core/math.ts';
import { merge, paint, place, smoothByAngle } from '@hub/core/render/geometry.ts';
import type { FloorData } from '../../../shared/types.ts';
import { U } from './cutaway.ts';
import { glow } from './materials.ts';
import type { ObjView } from './stage-objs.ts';

const rand = rng(71);
/** vật liệu riêng: hình tự dựng không chung bể với đồ Blender */
const STONE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 });
/** cột sáng trên phiến đang chờ: thấy được qua song */
const BEAM = new THREE.CylinderGeometry(0.55, 0.75, 4.2, 16, 1, true).translate(0, 2.1, 0);
const BEAM_MAT = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: U.time },
  vertexShader: 'varying float h; void main(){ h = position.y / 4.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform float t; varying float h; void main(){ gl_FragColor = vec4(1., .62, .16, (1. - h) * (.6 + .12 * sin(h * 14. - t * 4.))); }',
});
const solid = (parts: THREE.BufferGeometry[]) => smoothByAngle(merge(parts), 42);
const lathe = (profile: [number, number][], seg: number, hex: number) => paint(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), hex, 0.07, rand);
const box = (w: number, h: number, d: number, hex: number) => paint(new THREE.BoxGeometry(w, h, d), hex, 0.06, rand);
const torus = (r: number, t: number, hex: number) => paint(new THREE.TorusGeometry(r, t, 6, 20), hex, 0.05, rand);
let made: Record<'key' | 'stand' | 'slab' | 'rune' | 'fill' | 'arrow', THREE.BufferGeometry> | null = null;
function geos() {
  return (made ??= {
    // chìa đồng cổ: vòng tròn lớn, thân, hai răng
    key: solid([place(torus(0.2, 0.06, 0xffffff), 0, 0.24, 0), box(0.09, 0.5, 0.08, 0xffffff).translate(0, -0.2, 0), box(0.2, 0.08, 0.08, 0xffffff).translate(0.1, -0.4, 0), box(0.14, 0.07, 0.08, 0xffffff).translate(0.08, -0.26, 0)]),
    stand: solid([lathe([[0, 0], [0.5, 0], [0.52, 0.1], [0.34, 0.16], [0.18, 0.34], [0.2, 0.74], [0.42, 0.86], [0.44, 0.96], [0, 0.98]], 12, 0x5a4a6a), place(torus(0.3, 0.035, 0xc08a45), 0, 0.99, 0, 0, 1, Math.PI / 2)]),
    slab: solid([lathe([[0, 0.02], [0.98, 0.02], [1.02, 0.08], [0.9, 0.14], [0.6, 0.12], [0, 0.12]], 20, 0x6a5878)]),
    rune: solid([place(torus(0.74, 0.045, 0xffffff), 0, 0.15, 0, 0, 1, Math.PI / 2), ...[0, 1, 2, 3].map((i) => box(0.3, 0.03, 0.07, 0xffffff).translate(0.45, 0.14, 0).rotateY((i * Math.PI) / 2 + 0.785))]),
    fill: solid([paint(new THREE.CylinderGeometry(0.66, 0.66, 0.02, 24), 0xffffff).translate(0, 0.13, 0)]),
    arrow: solid([paint(new THREE.ConeGeometry(0.34, 0.5, 8), 0xffffff).rotateX(Math.PI), paint(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 8), 0xffffff).translate(0, 0.45, 0)]),
  });
}
function add(v: ObjView, g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh {
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial);
  v.root.add(o);
  return o;
}

/** chìa: lơ lửng bên thắt lưng Tướng Ngủ hoặc trên giá, tướng dậy hay đã lấy thì ẩn */
export function buildKey(v: ObjView): void {
  const key = add(v, geos().key, glow(0xffc640, 2));
  v.update = (_dt, t) => {
    key.visible = v.st === 0 || v.st === 1;
    key.position.set(v.st === 0 ? 0.75 : 0, (v.st === 0 ? 2.3 : 1.45) + Math.sin(t * 2.4) * 0.08, 0);
    key.rotation.y = t * 1.6;
  };
}
export function buildStand(v: ObjView): void { add(v, geos().stand, STONE); }
export function buildLurePlate(v: ObjView): void {
  const g = geos();
  add(v, g.slab, STONE);
  const off = add(v, g.rune, glow(0x4a3a68, 0.9)), lit = add(v, g.rune, glow(0xffa838, 2.2)), done = add(v, g.rune, glow(0x5cf0a0, 2));
  const fill = add(v, g.fill, glow(0xffc060, 1.1)), arrow = add(v, g.arrow, glow(0xffd060, 2));
  const beam = new THREE.Mesh(BEAM, BEAM_MAT);
  v.root.add(beam);
  v.update = (_dt, t) => {
    const on = v.st === 1 || v.st === 3;
    beam.visible = on;
    off.visible = v.st === 0; lit.visible = on; done.visible = v.st === 2;
    fill.visible = on && v.v > 0; fill.scale.set(v.v / 100, 1, v.v / 100);
    arrow.visible = v.st === 3; arrow.position.y = 2.1 + Math.sin(t * 4) * 0.2;
    lit.position.y = on ? Math.sin(t * 5) * 0.01 : 0;
  };
}

/** Một tấm màn trướng. Mọi tầng dùng chung: `dispose()` của lưới bản sao không bỏ hình và vật liệu, dựng theo tầng là rò. */
let drape: { cloth: THREE.PlaneGeometry; mat: THREE.MeshStandardMaterial } | null = null;
function makeDrape() {
  const W = 1.5, H = 2.6, cloth = new THREE.PlaneGeometry(W, H, 9, 6), p = cloth.attributes.position, col: number[] = [];
  const wine = new THREE.Color(0x7a1e3c), violet = new THREE.Color(0x46246e), gold = new THREE.Color(0xc99a4a), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), low = y < -H / 2 + 0.01;
    // nếp gấp và gấu vạt nhọn
    p.setXYZ(i, x * (1 - 0.18 * Math.max(0, -y / H)), low ? y - 0.25 * Math.abs(Math.sin(x * 6.3)) : y, Math.sin(x * 12.5) * 0.09);
    c.copy(wine).lerp(violet, 0.5 + 0.5 * Math.sin(x * 12.5 + 1.2));
    if (y > H / 2 - 0.45 && y < H / 2 - 0.3) c.copy(gold);
    col.push(c.r, c.g, c.b);
  }
  cloth.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cloth.translate(0, -H / 2, 0);
  cloth.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uMe = U.me; s.uniforms.uCam = U.camDir;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec3 uMe; uniform vec2 uCam; varying float vHide;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 root = instanceMatrix[3].xyz;
transformed.z += sin(uTime * 1.1 + root.x * .7 + root.z * .5 + position.x * 2.) * .14 * clamp(-position.y / 2.6, 0., 1.);
vHide = step(1.2, dot(root.xz - uMe.xz, uCam));`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHide;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vHide > .5) discard;');
  };
  mat.customProgramCacheKey = () => 'dg-curtain';
  return { cloth, mat };
}
/** Màn trướng treo dọc hai tường bên và tường trong của mỗi phòng, khẽ đung đưa. Một lệnh vẽ cho cả tầng; tấm nào chắn giữa camera và người thì bỏ. */
export function curtains(f: FloorData): THREE.InstancedMesh {
  const { cloth, mat } = (drape ??= makeDrape());
  const spots: [x: number, z: number, yaw: number][] = [];
  for (const r of f.rooms) {
    for (let z = r.z0 + 2.5; z < r.z1 - 1; z += 4) { spots.push([r.x0 + 0.3, z, Math.PI / 2]); spots.push([r.x1 - 0.3, z, -Math.PI / 2]); }
    for (let x = r.x0 + 2.5; x < r.x1 - 1; x += 4) for (const [z, yaw] of [[r.z0 + 0.3, 0], [r.z1 - 0.3, Math.PI]]) {
      // chừa lối cửa
      if (!f.objs.some((o) => o.kind === 'door' && Math.hypot(o.x - x, o.z - z) < 3.5)) spots.push([x, z, yaw]);
    }
  }
  const mesh = new THREE.InstancedMesh(cloth, mat, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  spots.forEach(([x, z, yaw], i) => mesh.setMatrixAt(i, m.compose(at.set(x, 4.1, z), q.setFromAxisAngle(up, yaw), one)));
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
