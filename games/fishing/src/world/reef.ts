// Rạn dưới đáy: san hô, hải quỳ, cỏ biển, đá ngầm… đúng chỗ habitat() để cá và hình khớp nhau.
// Cả rạn là một BatchedMesh (một lượt vẽ), mỗi món có bản ít tam giác cho khi ở xa.
import * as THREE from 'three';
import type { Assets } from '../contracts.ts';
import { habitat, type Home, type Spot } from '../sim/habitat.ts';
import { depthAt, heightAt, ISLE, ISLE_IDS, type IsleId } from '../sim/island.ts';
import { rng } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';
import { merge, paint, place } from '@hub/core/render/geometry.ts';
import { ATMOS } from './atmos.ts';
import { caustics } from './caustics.ts';
import { sink } from './undersea.ts';
import { sway, WIND } from './veg.ts';

/** xa hơn chừng này thì dùng bản ít tam giác (m); lùi mốc HYST mới đổi lại, khỏi nhấp nháy */
const NEAR = 10, HYST = 1.5;
/** [món, số ít nhất, nhiều nhất, cỡ nhỏ, lớn, màu nhuộm] */
type Item = [string, number, number, number, number, number?];
const BOTTOM: Item[] = [['seaStar', 0, 1, 0.7, 1.1], ['seaUrchin', 0, 1, 0.6, 1], ['seaClam', 0, 1, 0.5, 0.8], ['seaCucumber', 0, 1, 0.8, 1.2]];
// mỗi chỗ ở: các nhóm, mỗi nhóm một dãy món để bốc ngẫu nhiên
const CORALS: Item[] = [['seaStag', 1, 3, 0.8, 1.4], ['seaBrain', 0, 2, 0.7, 1.2], ['seaFan', 0, 1, 0.8, 1.3], ['seaTable', 0, 1, 0.8, 1.2], ['seaPipes', 0, 1, 0.8, 1.3], ...BOTTOM.slice(0, 2)];
const LOOK: Record<IsleId, Record<Home, Item[]>> = {
  bay: { coral: CORALS, anemone: [['seaAnemone', 2, 3, 0.7, 1.2], ['seaStar', 0, 1, 0.7, 1]], rock: [['rock', 1, 1, 0.7, 1, 0x9fb59a], ['seaFan', 0, 1, 0.6, 0.9], ...BOTTOM], grass: [['grass', 9, 13, 0.7, 1.2, 0x7fd06a], ['seaStar', 0, 1, 0.6, 0.9]] },
  frost: { coral: [['seaPipes', 1, 2, 0.7, 1.1, 0xa8d8ff], ['seaFan', 0, 1, 0.6, 1, 0xbfe6ff], ['seaStar', 0, 1, 0.7, 1]], anemone: [['seaAnemone', 1, 2, 0.6, 1, 0xc8e8ff]], rock: [['rock', 1, 1, 0.8, 1.1, 0x6fae78], ['seaKelp', 2, 4, 0.6, 1.3], ['seaUrchin', 0, 1, 0.7, 1], ['seaStar', 0, 1, 0.7, 1.1]], grass: [['seaKelp', 4, 6, 0.7, 1.4], ['grass', 3, 5, 0.6, 1, 0x6aa070]] },
  ember: { coral: [['seaVent', 1, 1, 0.6, 1.1], ['seaStag', 0, 1, 0.6, 1, 0xc07080], ['seaUrchin', 0, 2, 0.6, 1]], anemone: [['seaAnemone', 1, 2, 0.6, 1, 0xffb080]], rock: [['rock', 1, 2, 0.6, 1.1, 0x4a4250], ['seaUrchin', 0, 1, 0.7, 1.1], ['seaCucumber', 0, 1, 0.8, 1.2, 0x806060]], grass: [['grass', 6, 9, 0.5, 0.9, 0x9a8a50]] },
  ruins: { coral: [...CORALS, ['seaJar', 0, 1, 0.8, 1.2]], anemone: [['seaAnemone', 2, 3, 0.7, 1.1]], rock: [['seaColumn', 1, 1, 0.9, 1.6], ['seaJar', 0, 2, 0.7, 1.1], ['rock', 0, 1, 0.5, 0.8, 0x9aa892], ...BOTTOM.slice(0, 2)], grass: [['grass', 8, 12, 0.7, 1.2, 0x8ac470]] },
};
/** độ mềm: đỉnh càng cao càng đung đưa theo sóng, và vươn thêm về đêm */
const SOFT: Record<string, number> = { seaAnemone: 1.1, seaKelp: 0.55, grass: 1.5, seaFan: 0.25, seaStag: 0.06 };

function tuft(rand: () => number): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const h = 0.28 + rand() * 0.24, lean = (rand() - 0.5) * 0.18, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.028, 0, 0, 0.028, 0, 0, lean * 0.4 - 0.022, h * 0.6, 0, lean * 0.4 + 0.022, h * 0.6, 0, lean, h, 0], 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    g.computeVertexNormals();
    blades.push(place(paint(g.toNonIndexed(), i % 2 ? 0xc8ffb0 : 0xffffff), (rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3, rand() * 3.14));
  }
  return merge(blades);
}

export function buildReef(assets: Assets, time: { value: number }) {
  const night = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  caustics(mat);
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r);
    s.uniforms.uT = time; s.uniforms.uW = WIND; s.uniforms.uNight = night;
    s.vertexShader = 'attribute float sway; uniform float uT, uW, uNight;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_BATCHING
vec2 at = batchingMatrix[3].xz;
#else
vec2 at = vec2(0.);
#endif
// sóng lừng đẩy cả bãi qua lại cùng nhịp, lệch pha theo vị trí
float ph = at.x * .35 + at.y * .22, sw = sway * (.7 + .3 * uW);
transformed.x += sin(uT * 1.3 + ph + position.y * 2.) * sw * .09;
transformed.z += cos(uT * 1.05 + ph * 1.3 + position.y * 2.) * sw * .05;
// đêm xuống hải quỳ, san hô vươn xúc tu ra ăn
transformed.xz *= 1. + uNight * min(sway, .5) * .35;
transformed.y *= 1. + uNight * min(sway, .5) * .25;`);
    sink(s);
    // hút màu đúng vật lý làm đỏ, cam thành lục xám: giữ lại quá nửa màu gốc để rạn vẫn rực
    s.fragmentShader = s.fragmentShader.replace('outgoingLight = undersea(outgoingLight, vSea);', 'outgoingLight = mix(undersea(outgoingLight, vSea), outgoingLight, .6 * seK);');
    // vân nắng của caustics.ts không biết ma trận từng món trong lô: lấy vị trí thật của sink
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', 'vCau = vSea;\n#include <fog_vertex>');
  };
  mat.customProgramCacheKey = () => 'reef';
  vivid(mat, 1.1);

  const group = new THREE.Group(), geos = new Map<string, THREE.BufferGeometry>();
  const geo = (key: string, make: () => THREE.BufferGeometry, soft: number) => {
    let g = geos.get(key);
    if (!g) {
      g = make();
      if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      g.computeBoundingBox();
      const h = Math.max(0.01, g.boundingBox!.max.y);
      geos.set(key, (g = sway(g, (y) => soft * Math.max(0, y / h) ** 1.5 * Math.min(1, h))));
    }
    return g;
  };
  const rocks = rng(5), pair = (name: string): [THREE.BufferGeometry, THREE.BufferGeometry] => {
    const soft = SOFT[name] ?? 0;
    if (name === 'grass') { const g = geo('grass', () => tuft(rocks), soft); return [g, g]; }
    if (name === 'rock') return [geo('rock', () => assets.prop('rock2~mid').clone(), 0), geo('rockLo', () => assets.prop('rock2~low').clone(), 0)];
    return [geo(name, () => assets.prop(name).clone(), soft), geo(`${name}Lo`, () => assets.prop(`${name}Lo`).clone(), soft)];
  };

  interface Piece { id: number; hi: number; lo: number; x: number; z: number; far: boolean; extra: boolean }
  let mesh: THREE.BatchedMesh | null = null, pieces: Piece[] = [];
  const last = new THREE.Vector3(1e9, 0, 0);
  let wasLow = false, wasFlat = false;
  /** miệng phun nóng (đảo lửa): world/ cho sủi bọt */
  const vents: THREE.Vector3[] = [];

  function rebuild() {
    mesh?.dispose(); mesh?.removeFromParent();
    pieces = []; vents.length = 0; last.x = 1e9;
    const rand = rng(4021 + ISLE_IDS.indexOf(ISLE) * 131), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), color = new THREE.Color();
    const list: { name: string; spot: Spot; x: number; z: number; s: number; ry: number; hex: number; first: boolean }[] = [];
    for (const spot of habitat()) for (const [name, lo, hi, s0, s1, hex = 0xffffff] of LOOK[ISLE][spot.kind]) {
      const n = lo + Math.floor(rand() * (hi - lo + 1));
      for (let i = 0; i < n; i++) {
        const a = rand() * 6.283, d = Math.sqrt(rand()) * spot.r * (name === 'rock' || name === 'seaColumn' ? 0.35 : 1);
        list.push({ name, spot, x: spot.x + Math.cos(a) * d, z: spot.z + Math.sin(a) * d, s: s0 + (s1 - s0) * rand(), ry: rand() * 6.283, hex, first: i === 0 });
      }
    }
    const names = [...new Set(list.map((i) => i.name))], all = names.flatMap(pair), uniq = [...new Set(all)];
    mesh = new THREE.BatchedMesh(list.length, uniq.reduce((n, g) => n + g.attributes.position.count, 0), uniq.reduce((n, g) => n + g.index!.count, 0), mat);
    mesh.sortObjects = false; mesh.frustumCulled = false;
    const ids = new Map(uniq.map((g) => [g, mesh!.addGeometry(g)]));
    for (const it of list) {
      const [a, b] = pair(it.name), y = heightAt(it.x, it.z), box = a.boundingBox!;
      // không món nào nhô khỏi mặt nước, kể cả khi vươn về đêm
      const s = Math.min(it.s * (it.name === 'rock' ? 1 : 1.45), Math.max(0.15, depthAt(it.x, it.z) - 0.3) / (box.max.y * 1.15));
      const id = mesh.addInstance(ids.get(b)!);
      const flat = it.name === 'rock';
      mesh.setMatrixAt(id, M.compose(P.set(it.x, y - 0.04, it.z), Q.setFromAxisAngle(UP, it.ry), flat ? S.set(s, s * 0.7, s) : S.setScalar(s)));
      mesh.setColorAt(id, color.set(it.hex));
      pieces.push({ id, hi: ids.get(a)!, lo: ids.get(b)!, x: it.x, z: it.z, far: true, extra: !it.first });
      if (it.name === 'seaVent') vents.push(new THREE.Vector3(it.x, y + 0.72 * s, it.z));
    }
    group.add(mesh);
  }

  return {
    group, vents, rebuild,
    /** flat: đang nhìn sa bàn, chỉ cần bản ít tam giác */
    update(eye: THREE.Vector3, flat: boolean) {
      night.value = ATMOS.night;
      const low = ATMOS.lowFx;
      if (!mesh || (last.distanceToSquared(eye) < 1 && low === wasLow && flat === wasFlat)) return;
      last.copy(eye); wasLow = low; wasFlat = flat;
      for (let i = 0; i < pieces.length; i++) {
        const p = pieces[i], far = low || flat || Math.hypot(p.x - eye.x, p.z - eye.z) > NEAR + (p.far ? -HYST : HYST);
        if (far !== p.far) mesh.setGeometryIdAt(p.id, (p.far = far) ? p.lo : p.hi);
        mesh.setVisibleAt(p.id, !(low && p.extra && i % 2 === 0));
      }
    },
  };
}
