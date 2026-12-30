// Đồ dùng chung của Camp và Props: nạp hình từ GLB (thiếu thì khối thay thế), BatchedMesh theo tên, khung mờ xanh của công trình chưa dựng.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { ITEMS } from '../../../shared/data.ts';
import { bake, patch, U } from './materials.ts';
import { bend } from './bend.ts';
import { slicer } from './slice.ts';

/** tông của phần tự sáng theo ITEMS.color (đỉnh glow tô trắng nên màu do đây quyết) */
export const tone = (id: string, out: THREE.Color): THREE.Color => out.set(ITEMS.find((i) => i.id === id)!.color);
/** độ sáng phần tự sáng: ngày đủ đọc màu, đêm sáng hơn mà chưa cháy trắng */
export const shine = (night: number): number => 0.72 + 0.55 * night;

/** trả hình của một node (đã gộp, người gọi tự dispose), null nếu chưa có */
export async function library(file: string): Promise<(name: string) => THREE.BufferGeometry | null> {
  const gltf = await loadGltf(`/models/homebound/${file}.glb`).catch(() => null);
  return (name) => {
    const node = gltf?.scene.getObjectByName(name);
    if (!node) return null;
    const parts = bake(node);
    if (parts.length < 2) return parts[0] ?? null;
    const g = mergeGeometries(parts)!;
    for (const p of parts) p.dispose();
    return g;
  };
}

/** Một BatchedMesh = một lượt vẽ cho nhiều hình. Số chỗ cố định, tạo hết lúc dựng rồi ẩn hiện. */
export class Batch {
  readonly mesh: THREE.BatchedMesh;
  private readonly geo = new Map<string, number>();
  constructor(geos: ReadonlyMap<string, THREE.BufferGeometry>, max: number, material: THREE.Material, shadow = false) {
    let v = 3, i = 3;
    for (const g of geos.values()) { v += g.attributes.position.count; i += g.index!.count; }
    this.mesh = new THREE.BatchedMesh(max, v, i, material);
    for (const [name, g] of geos) this.geo.set(name, this.mesh.addGeometry(g));
    this.mesh.castShadow = this.mesh.receiveShadow = shadow;
    this.mesh.perObjectFrustumCulled = false; this.mesh.sortObjects = false; this.mesh.frustumCulled = false;
  }
  has(name: string): boolean { return this.geo.has(name); }
  id(name: string): number { return this.geo.get(name)!; }
  /** chỗ mới, đang ẩn */
  add(name: string): number {
    const i = this.mesh.addInstance(this.geo.get(name)!);
    this.mesh.setVisibleAt(i, false); this.mesh.setColorAt(i, WHITE);
    return i;
  }
  place(i: number, m: THREE.Matrix4): void { this.mesh.setMatrixAt(i, m); this.mesh.setVisibleAt(i, true); }
  hide(i: number): void { this.mesh.setVisibleAt(i, false); }
  shape(i: number, name: string): void { this.mesh.setGeometryIdAt(i, this.geo.get(name)!); }
  dispose(): void { this.mesh.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
const WHITE = new THREE.Color(1, 1, 1);

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
/** ma trận dùng lại, đừng giữ tham chiếu */
export const mat4 = (x: number, y: number, z: number, yaw = 0, sx = 1, sy = sx, sz = sx, tx = 0, tz = 0): THREE.Matrix4 =>
  M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tx, yaw, tz, 'YXZ')), S.set(sx, sy, sz));

export const GHOSTS = 12;
/** Mọi khung mờ trong một mặt và một bộ đường viền, bật tắt từng công trình bằng uniform. */
export class Ghost {
  readonly root = new THREE.Group();
  private readonly on = { value: new Float32Array(GHOSTS) };
  private readonly own: { dispose(): void }[] = [];

  /** parts[i]: hình đã đặt đúng chỗ trong thế giới của công trình i (null: không có khung). Hình bị dispose ở đây. */
  static async make(parts: readonly (THREE.BufferGeometry | null)[]): Promise<Ghost> {
    const rest = slicer(), edges: (THREE.BufferGeometry | null)[] = [];
    for (const g of parts) { edges.push(g && new THREE.EdgesGeometry(g, 28)); await rest(); }
    return new Ghost(parts, edges);
  }
  private constructor(parts: readonly (THREE.BufferGeometry | null)[], rims: readonly (THREE.BufferGeometry | null)[]) {
    const faces: THREE.BufferGeometry[] = [], edges: THREE.BufferGeometry[] = [];
    const tag = (g: THREE.BufferGeometry, site: number) => { g.setAttribute('aSite', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(site), 1)); return g; };
    parts.forEach((g, i) => {
      if (!g) return;
      edges.push(tag(rims[i]!, i)); faces.push(tag(g, i));
    });
    if (!faces.length) return;
    const make = (geos: THREE.BufferGeometry[], line: boolean) => {
      const g = mergeGeometries(geos)!;
      for (const x of geos) x.dispose();
      const m = bend(patch(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: line ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { uOn: this.on, uT: U.t },
        vertexShader: `attribute float aSite; uniform float uOn[${GHOSTS}]; varying float vOn; varying vec3 vW, vN, vV;
void main(){ vOn = uOn[int(aSite + .5)]; vec3 transformed = position; vW = position;
  #include <project_vertex>
  vN = normalize(normalMatrix * ${line ? 'vec3(0., 1., 0.)' : 'normal'}); vV = -mvPosition.xyz;
  if (vOn <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
        fragmentShader: `uniform float uT; varying float vOn; varying vec3 vW, vN, vV;
void main(){ float scan = smoothstep(.82, 1., fract(vW.y * .55 - uT * .32));
  ${line
    ? 'gl_FragColor = vec4(vec3(.25, .72, 1.) * (.75 + 1.4 * scan), vOn);'
    : `float rim = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.);
  gl_FragColor = vec4(mix(vec3(.12, .42, 1.), vec3(.6, .95, 1.), max(scan, rim)), (.13 + .3 * rim + .3 * scan) * vOn);`}
}`,
      }), line ? 'homeGhostLine' : 'homeGhost', () => {}));
      const o = line ? new THREE.LineSegments(g, m) : new THREE.Mesh(g, m);
      o.frustumCulled = false; o.renderOrder = 2;
      this.own.push(g, m); this.root.add(o);
    };
    make(faces, false); make(edges, true);
  }
  set(site: number, k: number): void { this.on.value[site] = k; }
  /** không còn khung nào thì khỏi vẽ */
  update(): void { this.root.visible = this.on.value.some((v) => v > 0); }
  dispose(): void { for (const o of this.own) o.dispose(); this.root.clear(); }
}
