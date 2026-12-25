// Địa hình đảo + đáy biển (mặt phẳng, màu theo mặt) và khối đất cắt của sa bàn.
import * as THREE from 'three';
import { DIORAMA_R, heightAt } from '../sim/island.ts';
import { pathDistance, type Palette } from './kit.ts';
import { rng, smooth } from '@hub/core/math.ts';

const SEG = 128;
function radii(): number[] {
  const out = [0];
  for (let r = 1.2; r < 8; r += 1.2) out.push(r);
  for (let r = 8; r < 34; r += 0.66) out.push(r);
  for (let r = 34; r < DIORAMA_R - 0.8; r += 1.8) out.push(r);
  out.push(DIORAMA_R);
  return out;
}
const C = (h: number) => new THREE.Color(h);
// vật liệu giữ nguyên giữa các lần đổi đảo để không biên dịch lại shader
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const floorMat = new THREE.MeshStandardMaterial({ roughness: 1 });

export function buildTerrain(pal: Palette): { land: THREE.Mesh; slab: THREE.Mesh; floor: THREE.Mesh } {
  const rand = rng(7), rr = radii();
  // số đỉnh mỗi vòng theo chu vi để tam giác gần tâm không thành lát mỏng
  const pts = rr.map((r, i) => {
    const edge = i === rr.length - 1, n = i === 0 ? 1 : edge ? SEG : Math.min(SEG, Math.max(7, Math.round(r * 5.6)));
    return Array.from({ length: n }, (_, j) => {
      const a = ((j + (i % 2) * 0.5 + (edge ? 0 : rand() - 0.5) * 0.5) / n) * Math.PI * 2;
      const q = edge || i === 0 ? r : r + (rand() - 0.5) * Math.min(0.5, (rr[i + 1] - r) * 0.6);
      const x = Math.cos(a) * q, z = Math.sin(a) * q;
      return new THREE.Vector3(x, heightAt(x, z), z);
    });
  });
  const P: number[] = [], Cl: number[] = [];
  const deep = C(pal.deep), mid = C(pal.mid), shoal = C(pal.shoal), wet = C(pal.wet), sand = C(pal.sand), sand2 = C(pal.sand2);
  const grass = pal.grass.map(C), rock = C(pal.rock), dirt = C(pal.dirt), path = C(pal.path);
  floorMat.color.copy(deep);
  const c = new THREE.Color(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3) => {
    e1.subVectors(b, a); e2.subVectors(d, a); e1.cross(e2);
    if (e1.lengthSq() < 1e-8) return;
    const up = e1.y >= 0 ? 1 : -1, ny = Math.abs(e1.y) / e1.length();
    const x = (a.x + b.x + d.x) / 3, y = (a.y + b.y + d.y) / 3, z = (a.z + b.z + d.z) / 3;
    const n = Math.sin(x * 0.45 + Math.sin(z * 0.3) * 2) * Math.cos(z * 0.38 - x * 0.11);
    if (y < -0.05) {
      if (y > -1.6) c.copy(shoal).lerp(mid, smooth(-0.6, -1.9, y));
      else c.copy(mid).lerp(deep, smooth(-2, -7, y));
      if (rand() < 0.07 && y > -4) c.lerp(mid, 0.45);
    } else if (y < 0.28) c.copy(wet);
    else if (y < 1.12) c.copy(n > 0.25 ? sand2 : sand);
    else if (ny < 0.76) c.copy(y > 3.5 ? rock : dirt);
    else c.copy(grass[n > 0.3 ? 2 : n < -0.25 ? 1 : 0]);
    if (y > 0.28 && ny > 0.8 && pathDistance(pal.paths, x, z) < 0.75 + n * 0.25) c.copy(path);
    pal.color?.(x, y, z, ny, c);
    const k = 1 + (rand() - 0.5) * 0.11;
    for (const v of up > 0 ? [a, b, d] : [a, d, b]) { P.push(v.x, v.y, v.z); Cl.push(c.r * k, c.g * k, c.b * k); }
  };
  // khâu hai vòng khác số đỉnh: luôn tiến bên có góc nhỏ hơn
  for (let i = 0; i < rr.length - 1; i++) {
    const A = pts[i], B = pts[i + 1], n = A.length, m = B.length;
    for (let a = 0, b = 0; a < n || b < m;) {
      if (b >= m || (a < n && (a + 1) / n < (b + 1) / m)) { tri(A[a % n], A[(a + 1) % n], B[b % m]); a++; }
      else { tri(A[a % n], B[(b + 1) % m], B[b % m]); b++; }
    }
  }
  const make = (p: number[], cl: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    g.computeVertexNormals();
    return g;
  };
  const land = new THREE.Mesh(make(P, Cl), mat);
  land.receiveShadow = true;

  // khối đất: các tầng cát → đất → đá, đáy lởm chởm thu nhỏ dần
  const S: number[] = [], SC: number[] = [], edge = pts[rr.length - 1];
  const layers = pal.layers.map(C);
  const rings = [edge.map((v) => new THREE.Vector3(v.x, -7, v.z))];
  for (const [y, s, j] of [[-10, 1, 0.7], [-13.5, 0.985, 1.4], [-18, 0.93, 2.6], [-22, 0.74, 3.8]]) rings.push(edge.map((v) => new THREE.Vector3(v.x * s, y + (rand() - 0.5) * j, v.z * s)));
  const face = (l: number, ...v: THREE.Vector3[]) => {
    const k = 1 + (rand() - 0.5) * 0.22;
    for (const p of v) { S.push(p.x, p.y, p.z); SC.push(layers[l].r * k, layers[l].g * k, layers[l].b * k); }
  };
  const tip = new THREE.Vector3(0, -26, 0);
  for (let j = 0; j < SEG; j++) {
    const n = (j + 1) % SEG;
    for (let l = 0; l < 4; l++) { face(l, rings[l][j], rings[l][n], rings[l + 1][j]); face(l, rings[l][n], rings[l + 1][n], rings[l + 1][j]); }
    face(3, rings[4][j], rings[4][n], tip);
    // đáy phẳng trong khối: còn lại khi đảo chìm đi
    for (const p of [new THREE.Vector3(0, -11.1, 0), new THREE.Vector3(edge[n].x, -11.1, edge[n].z), new THREE.Vector3(edge[j].x, -11.1, edge[j].z)]) { S.push(p.x, p.y, p.z); SC.push(deep.r, deep.g, deep.b); }
  }
  const slab = new THREE.Mesh(make(S, SC), mat);
  const floor = new THREE.Mesh(new THREE.RingGeometry(DIORAMA_R - 0.3, 560, SEG, 1).rotateX(-Math.PI / 2).translate(0, -11.05, 0), floorMat);
  return { land, slab, floor };
}
