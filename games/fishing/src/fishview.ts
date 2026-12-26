// Cá trong vịnh (instanced), cá dính câu (có xương), khoe cá trước camera.
import { SPECIES } from './sim/data.ts';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Actor, Assets, Catch, Fight, FishAgent, FishView, LegendId, SpeciesId } from './contracts.ts';
import { heightAt, waveY } from './sim/island.ts';
import { smooth } from '@hub/core/math.ts';
import { ATMOS } from './world/atmos.ts';
import { REFRACT_GLSL, SEA, sink } from './world/undersea.ts';
import { HABITS } from './sim/habits.ts';
import { lod, smoothByAngle } from '@hub/core/render/geometry.ts';
import { vivid } from '@hub/core/render/env.ts';
import { round } from '@hub/core/render/round.ts';

const MAX = 32, SPARKS = 16, FOAM = 16;
/** tam giác được thêm để làm tròn con đang khoe hoặc đang mắc câu */
const ROUND = 6000;
const lengthOf = (cm: number) => (cm / 100) * 1.7;

interface Conf {
  /** xoay model cho đầu về +Z */ fix?: [number, number];
  /** đặt bề ngang (X) theo chiều dài cá thay vì bề dọc: manta, cua */ span?: number;
  /** dáng bóng: 0 cá, 1 mực, 2 đuối, 3 cua, 4 thon, 5 tròn, 6 dẹt đứng, 7 mập */ shadow?: number;
  /** vây lưng được rẽ nước */ fin?: boolean;
  /** góc khoe [ngửa, xoay] */ pose?: [number, number];
  /** thu nhỏ thêm khi khoe (bộ phận thò ra theo clip) */ fit?: number;
  clips?: Partial<Record<'swim' | 'fast' | 'out', string>>;
}
const SIDE: [number, number] = [0.08, -0.98];
const CONF: Partial<Record<SpeciesId, Conf>> = {
  anglerfish: { fit: 0.8, shadow: 5 }, puffer: { shadow: 5 }, blobfish: { shadow: 5 }, turbot: { shadow: 5 }, flatfish: { shadow: 5 },
  butterfly: { shadow: 6 }, tang: { shadow: 6 }, yellowtang: { shadow: 6 }, sunfish: { shadow: 6 }, piranha: { shadow: 6 },
  grouper: { shadow: 7 }, tuna: { shadow: 7 }, parrotfish: { shadow: 7 }, shark: { fin: true }, goblinshark: { fin: true },
  crab: { span: 0.85, shadow: 3, pose: [0.3, -0.35], clips: { swim: 'Walk', fast: 'Walk', out: 'Jump' } },
  manta: { span: 0.9, shadow: 2, pose: [0.85, -0.6] },
  squid: { fix: [Math.PI / 2, 0], shadow: 1, pose: [-Math.PI / 2 + 0.05, -0.3] },
  mackerel: { fix: [0, Math.PI / 2], pose: SIDE, shadow: 4 }, tuna2: { fix: [0, Math.PI / 2], pose: SIDE, shadow: 7 },
  swordfish: { pose: SIDE, shadow: 4, fin: true }, fishA: { pose: SIDE }, fishB: { pose: SIDE }, fishC: { pose: SIDE }, shark2: { pose: SIDE, fin: true },
};
type Clip = 'swim' | 'fast' | 'out';
const CLIPS: Record<Clip, string> = { swim: 'Swimming_Normal', fast: 'Swimming_Fast', out: 'Out_Of_Water' };

interface Kind {
  id: SpeciesId; conf: Conf; holder: THREE.Group; /** kích thước sau chuẩn hoá (dài Z = 1) */ size: THREE.Vector3; /** nhân vào chiều dài cá */ mul: number;
  /** null = model tĩnh, tự uốn bằng shader */ actor: Actor | null; roots: { bone: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion }[];
  solo: THREE.InstancedMesh | null; lamp: THREE.Vector3 | null;
  inst: THREE.InstancedMesh; wig: THREE.InstancedBufferAttribute; n: number;
  legend: LegendLook | null;
  /** holder đã được làm tròn */ fine: boolean;
}

/** gộp các mảnh cùng khung xương để mỗi con chỉ tốn 1 draw call */
function mergeSkin(root: THREE.Object3D, mat: THREE.Material): THREE.SkinnedMesh[] {
  const all: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) all.push(o); });
  const groups: THREE.SkinnedMesh[][] = [];
  const same = (a: THREE.SkinnedMesh, b: THREE.SkinnedMesh) => a.bindMatrix.equals(b.bindMatrix)
    && a.skeleton.bones.every((x, i) => x === b.skeleton.bones[i] && a.skeleton.boneInverses[i].equals(b.skeleton.boneInverses[i]));
  for (const m of all) { const g = groups.find((q) => same(q[0], m)); if (g) g.push(m); else groups.push([m]); }
  return groups.map((g) => {
    const geos = g.map((m) => {
      const src = m.geometry, out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['skinIndex', 4], ['skinWeight', 4]] as const) {
        const a = src.getAttribute(name), arr = name === 'skinIndex' ? new Uint16Array(a.count * size) : new Float32Array(a.count * size);
        for (let i = 0; i < a.count; i++) for (let j = 0; j < size; j++) arr[i * size + j] = a.getComponent(i, j);
        out.setAttribute(name, new THREE.BufferAttribute(arr, size));
      }
      out.setIndex(src.index);
      return out;
    });
    const first = g[0], mesh = new THREE.SkinnedMesh(mergeGeometries(geos)!, mat);
    mesh.position.copy(first.position); mesh.quaternion.copy(first.quaternion); mesh.scale.copy(first.scale);
    first.parent!.add(mesh); mesh.bind(first.skeleton, first.bindMatrix);
    mesh.frustumCulled = false;
    for (const m of g) m.removeFromParent();
    return mesh;
  });
}

/** chụp tư thế bơi thành hình tĩnh, đầu về +Z, dài 1, tâm ở gốc */
function bake(root: THREE.Object3D, fix: THREE.Euler) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3(), geos: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.geometry as THREE.BufferGeometry, n = src.getAttribute('position').count, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = src.getAttribute('color');
    if (o instanceof THREE.SkinnedMesh) o.skeleton.update();
    for (let i = 0; i < n; i++) {
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
      col[i * 3] = c.getX(i); col[i * 3 + 1] = c.getY(i); col[i * 3 + 2] = c.getZ(i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(src.index);
    geos.push(g);
  });
  const geo = mergeGeometries(geos)!.toNonIndexed();
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(fix));
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new THREE.Vector3()), c = geo.boundingBox!.getCenter(new THREE.Vector3()), k = 1 / size.z;
  geo.translate(-c.x, -c.y, -c.z); geo.scale(k, k, k); size.multiplyScalar(k);
  // mượt theo góc (vây, mỏ vẫn sắc). Phóng to 100 lần khi tính: toCreasedNormals hàn đỉnh theo ô 1 cm, cá dài 1 sẽ bị hàn nhầm
  geo.scale(100, 100, 100); smoothByAngle(geo, 65); geo.scale(0.01, 0.01, 0.01);
  return { geo, size, center: c, k };
}

/** bản rút gọn cho cá đang bơi */
function swimLod(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const bare = new THREE.BufferGeometry().setAttribute('position', geo.getAttribute('position')).setAttribute('color', geo.getAttribute('color'));
  const g = lod(bare, 0.55, true, 0.02);
  g.scale(100, 100, 100); smoothByAngle(g, 65); g.scale(0.01, 0.01, 0.01); // phóng to: xem bake
  return g;
}

/** đèn cần câu của cá lồng đèn: các đỉnh màu lơ nhạt phía trước */
function findLamp(geo: THREE.BufferGeometry, size: THREE.Vector3): THREE.Vector3 {
  const p = geo.getAttribute('position'), c = geo.getAttribute('color'), sum = new THREE.Vector3(), v = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < p.count; i++) if (c.getY(i) > c.getX(i) * 1.3 && c.getZ(i) > c.getX(i) * 1.3 && p.getZ(i) > 0.15) { sum.add(v.fromBufferAttribute(p, i)); n++; }
  return n ? sum.divideScalar(n) : new THREE.Vector3(0, size.y * 0.35, 0.5);
}

/** nắng loé trên lưng cá nghiêng đúng hướng; tắt khi trời phủ hoặc đêm */
const GLINT = { uSunDir: { value: ATMOS.sun }, uGlint: { value: 0 } };
/** màu dáng cá ở sâu theo giờ, và độ đục của nước */
const DIM = { uDim: { value: new THREE.Color() }, uMurk: { value: 0 } }, DIM_DAY = new THREE.Color().setRGB(0.008, 0.07, 0.125), DIM_NIGHT = new THREE.Color().setRGB(0.09, 0.22, 0.4);
/** vật liệu màu đỉnh có uốn thân (wig = pha, biên độ, vỗ cánh) và tự sáng; puff = cá nóc phồng khi người xem lại gần */
function fishMaterial(wiggle: boolean, glow: number, puff = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  m.onBeforeCompile = (s) => {
    if (wiggle) s.vertexShader = 'attribute vec3 wig;\n' + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float tail = smoothstep(0.35, -0.5, position.z);
       transformed.x += sin(wig.x + position.z * 5.5) * wig.y * (0.12 + tail);
       transformed.y += sin(wig.x * 0.5 - abs(position.x) * 2.0) * wig.z * position.x * position.x;${puff ? `
       float near = 1.0 - smoothstep(4.0, 7.0, distance((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz, cameraPosition));
       transformed.xy *= 1.0 + 0.55 * near;
       transformed.z *= 1.0 + 0.12 * near;` : ''}`);
    Object.assign(s.uniforms, GLINT);
    s.fragmentShader = 'uniform vec3 uSunDir; uniform float uGlint;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 half_ = normalize(normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz) + normalize(vViewPosition));
      totalEmissiveRadiance += vec3(0.75, 0.9, 1.0) * pow(max(dot(normal, half_), 0.0), 120.0) * uGlint * 0.4;`);
    sink(s);
    // cá xuống sâu hoặc nước đục: chính thân cá thành dáng sẫm (đêm: dáng sáng ánh trăng), nên vẫn ngắm được mà không cần bóng nổi trên mặt nước
    Object.assign(s.uniforms, DIM);
    s.fragmentShader = 'uniform vec3 uDim; uniform float uMurk;\n' + s.fragmentShader.replace('outgoingLight = undersea(outgoingLight, vSea);', `outgoingLight = undersea(outgoingLight, vSea);
      outgoingLight = mix(outgoingLight, uDim, seK * ${glow ? '0.3' : '0.75'} * max(smoothstep(1.0, 3.2, -vSea.y), uMurk * 0.6 * smoothstep(0.1, 0.7, -vSea.y)));`);
    if (glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)};`);
  };
  m.customProgramCacheKey = () => `fish-${wiggle}-${glow}-${puff}-sea`;
  return vivid(m); // legendMaterial bọc tiếp bên ngoài nên vẫn giữ độ tươi
}

/** quầng sáng luôn quay về camera; mỗi bản có màu riêng (tint) */
function glowMesh(n: number): THREE.InstancedMesh {
  const g = new THREE.PlaneGeometry(1, 1);
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3));
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 tint; varying vec2 p; varying vec3 c0; void main(){ p = position.xy * 2.0; c0 = tint;
      vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0);
      c.xy += position.xy * length((modelMatrix * instanceMatrix)[0].xyz);
      gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 p; varying vec3 c0; void main(){ float d = length(p); if (d > 1.0) discard;
      float a = pow(1.0 - d, 2.2) * 0.75 + smoothstep(0.22, 0.08, d);
      gl_FragColor = vec4(c0 * a, 1.0); }`,
  }), n);
  m.frustumCulled = false; m.renderOrder = 3; m.count = 0;
  return m;
}
const TEAL = new THREE.Color(0.45, 1, 0.85), FIRE = new THREE.Color(1, 0.42, 0.08);
const putAt = new THREE.Matrix4(), putQ = new THREE.Quaternion(), putS = new THREE.Vector3();
/** thêm một đốm vào glowMesh; k = độ sáng */
function put(m: THREE.InstancedMesh, i: number, at: THREE.Vector3, size: number, c: THREE.Color, k = 1): void {
  m.setMatrixAt(i, putAt.compose(at, putQ, putS.setScalar(size)));
  (m.geometry.getAttribute('tint') as THREE.InstancedBufferAttribute).setXYZ(i, c.r * k, c.g * k, c.b * k);
}
function commit(m: THREE.InstancedMesh, n: number): void {
  m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.geometry.getAttribute('tint').needsUpdate = true;
}

/** nét riêng của từng huyền thoại, chạy trong shader theo toạ độ chuẩn hoá (unit: dài Z = 1, đầu +Z) */
const MARK: Record<LegendId, string> = {
  kingSword: `float m = smoothstep(0.24, 0.29, vU.z);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.08), m); mark = vec3(0.55, 0.33, 0.02) * m;`,
  ghostShark: '',
  fireAngler: `float m = smoothstep(0.62, 0.95, sin(vU.z * 23.0 + sin(vU.y * 17.0) * 2.0) * sin(vU.x * 19.0 + vU.z * 7.0));
    mark = vec3(1.4, 0.28, 0.02) * m * (0.6 + 0.4 * sin(uTime * 4.0 + vU.z * 9.0));`,
  // chòm sao trên lưng: 7 ngôi nối nhau
  starManta: `if (vU.y > -0.02) {
      vec2 S = vec2(uW * 0.95, 0.9), q = vec2(vU.x, vU.z), a = STAR[0] * S; float star = 0.0, link = 0.0;
      for (int i = 0; i < 7; i++) {
        vec2 b = STAR[i] * S, ba = b - a; float d = length(q - b);
        star = max(star, (smoothstep(0.028, 0.01, d) + 0.3 * smoothstep(0.065, 0.012, d)) * (0.75 + 0.25 * sin(uTime * 3.0 + float(i) * 2.1)));
        link = max(link, smoothstep(0.007, 0.002, length(q - a - ba * clamp(dot(q - a, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0))));
        a = b;
      }
      mark = vec3(1.0, 0.95, 0.75) * (star * 1.8 + link * 0.55);
    }`,
};

interface LegendLook { id: LegendId; color: THREE.Color; flash: { value: number }; time: { value: number }; width: number; swim: THREE.MeshStandardMaterial; show: THREE.MeshStandardMaterial; skin: THREE.MeshStandardMaterial }

/** màu đỉnh + viền fresnel + nét riêng; bóng ma thì trong mờ */
function legendMaterial(L: Pick<LegendLook, 'id' | 'color' | 'flash' | 'time' | 'width'>, wiggle: boolean, glow: number): THREE.MeshStandardMaterial {
  const m = fishMaterial(wiggle, glow), base = m.onBeforeCompile.bind(m), ghost = L.id === 'ghostShark';
  if (ghost) { m.transparent = true; m.opacity = 0.62; }
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    Object.assign(s.uniforms, { uRim: { value: L.color }, uFlash: L.flash, uTime: L.time, uW: { value: L.width } });
    s.vertexShader = 'attribute vec3 unit; varying vec3 vU;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vU = unit;');
    s.fragmentShader = `uniform vec3 uRim; uniform float uFlash, uTime, uW; varying vec3 vU;
      const vec2 STAR[7] = vec2[7](vec2(-0.62, -0.06), vec2(-0.36, 0.1), vec2(-0.14, 0.0), vec2(0.04, 0.17), vec2(0.22, -0.02), vec2(0.44, 0.08), vec2(0.64, -0.12));\n`
      + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 mark = vec3(0.0);
        ${MARK[L.id]}
        float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.5);
        totalEmissiveRadiance += mark + uRim * rim * 0.9 + (diffuseColor.rgb + uRim) * uFlash * 1.6;
        ${ghost ? 'diffuseColor.a = min(1.0, diffuseColor.a + rim * 0.5 + uFlash);' : ''}`);
  };
  m.customProgramCacheKey = () => `legend-${L.id}-${wiggle}-${glow}`;
  return m;
}

/** tô theo tint, giữ độ sáng tối nên mắt, miệng vẫn rõ */
function tintColors(g: THREE.BufferGeometry, tint: THREE.Color): void {
  const c = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < c.count; i++) {
    const r = c.getX(i), gg = c.getY(i), b = c.getZ(i), l = (r * 0.3 + gg * 0.6 + b * 0.1) * 2.7 + 0.015;
    c.setXYZ(i, r + (tint.r * l - r) * 0.75, gg + (tint.g * l - gg) * 0.75, b + (tint.b * l - b) * 0.75);
  }
}

/** vương miện vàng nhỏ, đáy ở gốc */
function crownGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.036, 0.03, 0.024, 16, 1, true).translate(0, 0.012, 0)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(new THREE.ConeGeometry(0.012, 0.042, 8).translate(Math.sin(a) * 0.033, 0.045, Math.cos(a) * 0.033));
    parts.push(new THREE.IcosahedronGeometry(0.008, 1).translate(Math.sin(a) * 0.033, 0.07, Math.cos(a) * 0.033));
  }
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([1, 0.66, 0.06], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export type FishViewX = FishView & { /** dựng sẵn model cho các loài (lúc đổi đảo, sau màn tải) để khỏi khựng */ prepare(ids: readonly SpeciesId[]): void };

export function createFishView(assets: Assets): FishViewX {
  const group = new THREE.Group();
  const swim = fishMaterial(true, 0), swimHero = fishMaterial(true, 0.55), swimPuff = fishMaterial(true, 0, true);
  // cá có xương khi khoe: tự sáng nhẹ theo màu đỉnh, đẹp cả ban đêm
  const hero = fishMaterial(false, 0.55);
  // nhìn sát mặt: nhám hơn một chút để nắng xiên không thành vệt trắng trên đầu cá
  hero.roughness = swimHero.roughness = 0.68;
  const dress = (k: Kind, show: boolean) => {
    const lamp = k.holder.getObjectByName('lamp'); if (lamp) lamp.visible = show;
    const L = k.legend;
    if (L?.id === 'ghostShark') L.skin.depthWrite = L.show.depthWrite = show;
    // bóng ma khi khoe phải vẽ sau mặt nước
    k.holder.traverse((o) => { if (o instanceof THREE.Mesh && o.name !== 'lamp') o.renderOrder = L?.id === 'ghostShark' && show ? 4 : 0; });
    if (k.solo) k.solo.material = L ? (show ? L.show : L.swim) : show ? swimHero : k.id === 'puffer' ? swimPuff : swim;
    else k.actor!.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = L ? (show ? L.show : L.skin) : show ? hero : assets.solid; o.castShadow = false; } });
  };

  const kinds = new Map<SpeciesId, Kind>(), list: Kind[] = []; // list: duyệt mỗi khung không cấp phát
  function build(id: SpeciesId): Kind {
    let k = kinds.get(id);
    if (k) return k;
    const lg = SPECIES[id].legend, base = lg?.model ?? id, conf = CONF[base] ?? {}, src = assets.actor(base);
    let skinned = false; src.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skinned = true; });
    const meshes = skinned ? mergeSkin(src.root, assets.solid) : [];
    const actor = skinned ? src : null;
    const tint = lg ? new THREE.Color(lg.tint) : null;
    if (actor) { play(actor, conf, 'swim', 0); actor.mixer.update(0.3); }
    const fix = new THREE.Euler(conf.fix?.[0] ?? 0, conf.fix?.[1] ?? 0, 0);
    const b = bake(src.root, fix);
    const wig = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    let geo = b.geo, legend: LegendLook | null = null, deco: THREE.BufferGeometry | null = null, lamp: THREE.Vector3 | null = null;
    if (lg && tint) {
      // tìm đèn theo màu gốc rồi mới tô
      lamp = base === 'anglerfish' ? findLamp(geo, b.size) : null;
      tintColors(geo, tint);
      for (const m of meshes) tintColors(m.geometry, tint);
      // toạ độ chuẩn hoá cho shader nét riêng (cả lưới có xương)
      geo.setAttribute('unit', geo.getAttribute('position').clone());
      const v = new THREE.Vector3(), rot = new THREE.Matrix4().makeRotationFromEuler(fix);
      for (const m of meshes) {
        const n = m.geometry.getAttribute('position').count, u = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(rot).sub(b.center).multiplyScalar(b.k).toArray(u, i * 3);
        m.geometry.setAttribute('unit', new THREE.BufferAttribute(u, 3));
      }
      const look = { id: id as LegendId, color: tint, flash: { value: 0 }, time: { value: 0 }, width: b.size.x / 2 };
      legend = { ...look, swim: legendMaterial(look, true, 0.12), show: legendMaterial(look, !skinned, 0.4), skin: legendMaterial(look, false, 0.12) };
      if (look.id === 'kingSword') {
        const pos = geo.getAttribute('position');
        let top = 0;
        for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getZ(i) - 0.17) < 0.05 && Math.abs(pos.getX(i)) < 0.05) top = Math.max(top, pos.getY(i));
        deco = crownGeometry();
        deco.scale(1.35, 1.35, 1.35).translate(0, top - 0.03, 0.14);
        const u = new Float32Array(deco.getAttribute('position').count * 3); // unit = 0: không bị tô nét riêng
        deco.setAttribute('unit', new THREE.BufferAttribute(u, 3));
        geo = mergeGeometries([geo, deco])!;
        geo.computeBoundingBox();
      }
    }
    geo.setAttribute('wig', wig);
    // dưới nước chỉ thấy mờ: bơi bằng bản rút gọn, huyền thoại giữ nguyên vì shader nét riêng bám theo đỉnh
    const inst = new THREE.InstancedMesh(legend ? geo : swimLod(geo).setAttribute('wig', wig), legend?.swim ?? (id === 'puffer' ? swimPuff : swim), MAX); inst.renderOrder = 0; inst.frustumCulled = false; inst.count = 0; inst.visible = false;
    group.add(inst);
    const holder = new THREE.Group();
    let solo: THREE.InstancedMesh | null = null;
    // xương gốc: giữ nguyên tư thế bơi để clip quẫy cạn không lật cả thân cá
    const roots: Kind['roots'] = [];
    if (actor) {
      const inner = new THREE.Group();
      inner.scale.setScalar(b.k); inner.position.copy(b.center).multiplyScalar(-b.k); inner.add(actor.root); holder.add(inner);
      for (const m of meshes) for (const bone of m.skeleton.bones) {
        if (!(bone.parent instanceof THREE.Bone) && !roots.some((r) => r.bone === bone)) roots.push({ bone, p: bone.position.clone(), q: bone.quaternion.clone() });
      }
    } else {
      // model tĩnh: một bản instanced riêng 1 con để vẫn uốn được bằng shader
      const g = new THREE.BufferGeometry();
      for (const name of Object.keys(geo.attributes)) g.setAttribute(name, geo.getAttribute(name));
      g.setAttribute('wig', new THREE.InstancedBufferAttribute(new Float32Array(3), 3));
      solo = new THREE.InstancedMesh(g, swim, 1); solo.setMatrixAt(0, new THREE.Matrix4()); solo.frustumCulled = false; holder.add(solo);
    }
    if (deco) holder.add(new THREE.Mesh(deco, legend!.skin));
    const mul = conf.span ? conf.span / b.size.x : 1;
    k = { id, conf, holder, size: b.size, mul, actor, roots, solo, lamp: lamp ?? (base === 'anglerfish' ? findLamp(b.geo, b.size) : null), inst, wig, n: 0, legend, fine: false };
    if (k.lamp) { const g = glowMesh(1); put(g, 0, k.lamp, legend ? 0.36 : 0.3, legend ? FIRE : TEAL); commit(g, 1); g.name = 'lamp'; holder.add(g); }
    dress(k, false);
    kinds.set(id, k); list.push(k);
    return k;
  }

  /** làm tròn con sắp nhìn gần (khoe, mắc câu), một lần rồi giữ; đàn đang bơi vẫn dùng bản nhẹ */
  function refine(k: Kind): void {
    if (k.fine) return;
    k.fine = true;
    if (k.solo) {
      const src = new THREE.BufferGeometry(), wig = k.solo.geometry.getAttribute('wig');
      for (const [name, a] of Object.entries(k.solo.geometry.attributes)) if (name !== 'wig') src.setAttribute(name, a);
      k.solo.geometry = round(src, { budget: ROUND }).setAttribute('wig', wig);
      return;
    }
    const meshes: THREE.SkinnedMesh[] = [];
    k.actor!.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
    const tris = (m: THREE.Mesh) => (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;
    const total = meshes.reduce((s, m) => s + tris(m), 0);
    for (const m of meshes) m.geometry = round(m.geometry, { budget: Math.floor((ROUND * tris(m)) / total) });
  }

  function play(actor: Actor, conf: Conf, c: Clip, fade: number): void {
    // model thiếu clip (fishA, manta, shark2…) thì dùng tạm clip bơi
    for (const name of [conf.clips?.[c] ?? CLIPS[c], 'Swimming_Normal', 'Idle']) {
      try { actor.play(name, fade); return; } catch { /* thử clip kế */ }
    }
  }
  const act = (k: Kind, c: Clip, fade: number) => { if (k.actor) play(k.actor, k.conf, c, fade); };

  // mỗi nhóm loài một dáng, mỗi con hai mảng: bóng nắng dưới đáy, và quầng sẫm ôm thân ở đúng độ sâu của cá để cá sâu vẫn ngắm được
  const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shapes = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 1);
  const fades = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 1);
  shadowGeo.setAttribute('shape', shapes).setAttribute('fade', fades);
  const shadows = new THREE.InstancedMesh(shadowGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, night: { value: 0 }, seT: SEA.seT, seK: SEA.seK },
    vertexShader: `attribute float shape, fade; varying vec2 p; varying float kind, dim; uniform float time, seT, seK; void main(){ p = position.xz * 2.0; kind = shape; dim = fade; vec3 q = position;
      float w = time*6.0 + float(gl_InstanceID)*2.1;
      if (shape < 1.5 || shape > 3.5) q.x += sin(w + q.z*5.0) * 0.09 * smoothstep(0.2,-0.5,q.z);
      else if (shape < 2.5) q.z += sin(w * 0.5) * 0.12 * q.x * q.x;
      vec3 r = (modelMatrix * instanceMatrix * vec4(q,1.0)).xyz; ${REFRACT_GLSL}
      gl_Position = projectionMatrix * viewMatrix * vec4(r,1.0); }`,
    fragmentShader: `varying vec2 p; varying float kind, dim; uniform float time, night;
    float E;
    // phủ mềm khi d < 0
    float cov(float d){ return 1.0 - smoothstep(-E, E, d); }
    // cá nhìn từ trên: thân thuôn → cuống đuôi hẹp → đuôi chẻ đôi bo tròn. w = nửa thân, ped = cuống, tw = nửa đuôi
    float fishShape(vec2 q, float w, float ped, float tw){
      float x = abs(q.x);
      float t = clamp((q.y + 0.5) / 1.4, 0.0, 1.0);
      float half_ = ped * (1.0 - t) + w * pow(max(0.0, sin(3.14159 * pow(t, 1.25))), 0.7);
      float body = cov(max(x - half_, max(q.y - 0.88, -0.56 - q.y)));
      float u = clamp((-0.48 - q.y) / 0.34, 0.0, 1.0);
      float outer = ped + (tw - ped) * pow(u, 0.75);
      float back = -0.66 - 0.24 * sin(clamp(x / tw, 0.0, 1.0) * 2.0);
      float tail = cov(max(x - outer, max(back - q.y, q.y + 0.46)));
      return max(body, tail);
    }
    void main(){
      E = 0.05 + 0.07 * night; // đêm: mép mềm hơn
      float a, x = abs(p.x);
      if (kind < 0.5) a = fishShape(p, 0.5, 0.1, 0.46);
      else if (kind < 1.5) { // mực: áo nhọn + vây, đầu liền chùm tua
        float t = clamp((0.92 - p.y) / 0.92, 0.0, 1.0);
        float mantle = cov(max(x - (0.44 * pow(t, 0.7) - 0.08 * t * t), max(p.y - 0.92, -0.08 - p.y)));
        float fin = cov(length(vec2(x / 0.6, (p.y - 0.56 + x * 0.12) / 0.24)) - 1.0);
        float u = clamp((-p.y) / 0.9, 0.0, 1.0), wave = p.x + sin(p.y * 8.0 + time * 5.0) * 0.06 * u;
        float strands = smoothstep(-0.1, 0.25, cos(wave * 24.0) + 1.0 - u * 2.4);
        float arms = cov(max(abs(wave) - (0.3 + 0.12 * u), max(p.y, -0.9 - p.y + x * 0.5))) * strands;
        a = max(max(mantle, fin), arms);
      } else if (kind < 2.5) { // đuối: cánh hình thoi rộng ngang + đuôi roi
        float wing = x / 0.92 + abs(p.y - 0.28 + x * x * 0.45) / 0.56;
        float tail = cov(max(x - 0.035 * (p.y + 1.0), max(p.y, -0.92 - p.y)));
        a = max(1.0 - smoothstep(0.9, 1.02, wing), tail);
      } else if (kind < 3.5) { // cua: mai tròn + chân
        float body = length(vec2(p.x / 0.55, p.y / 0.7));
        float legs = smoothstep(0.75, 0.95, abs(sin((p.y - x * 0.5) * 7.0 + sin(time * 8.0) * 0.6))) * smoothstep(0.35, 0.5, x) * (1.0 - smoothstep(0.75, 0.92, x)) * (1.0 - smoothstep(0.55, 0.75, abs(p.y)));
        a = max(1.0 - smoothstep(0.8, 1.05, body), legs * 0.85);
      }
      else if (kind < 4.5) a = fishShape(p, 0.3, 0.06, 0.4);   // thon dài
      else if (kind < 5.5) a = fishShape(p, 0.76, 0.12, 0.38); // tròn
      else if (kind < 6.5) a = fishShape(p, 0.25, 0.07, 0.34); // dẹt đứng
      else a = fishShape(p, 0.66, 0.16, 0.56);                 // mập mạp
      // đêm: lõi tối hơn mặt nước, viền ánh trăng rất nhẹ
      // ngày: bóng tối; đêm: mảng sáng dịu như lưng cá bắt ánh trăng
      gl_FragColor = vec4(mix(vec3(0.008, 0.07, 0.125), vec3(0.09, 0.22, 0.4), night), a * mix(0.68, 0.5, night) * dim); }`,
  }), MAX * 2);
  shadows.frustumCulled = false; shadows.renderOrder = 0.5; group.add(shadows); // vẽ trước mặt nước để nước phủ lên
  const glows = glowMesh(96); group.add(glows); // đèn cá + đốm sáng huyền thoại
  // quầng màu trên mặt nước quanh huyền thoại (mỗi đảo chỉ một con)
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, time: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){ p = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 p; uniform vec3 color; uniform float time;
      void main(){ float d = length(p); if (d > 1.0) discard;
        float ring = smoothstep(0.82, 1.0, sin(d * 17.0 - time * 3.0)) * (1.0 - d);
        float a = smoothstep(1.0, 0.45, d) * smoothstep(0.1, 0.6, d) * 0.4 + smoothstep(1.0, 0.0, d) * 0.12 + ring * 0.7;
        gl_FragColor = vec4(color * 1.1, a);
        #include <colorspace_fragment>
      }`,
  }));
  aura.renderOrder = 2; aura.visible = false; group.add(aura);
  // bọt khi cá lắc đầu
  const foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xeefcff, transparent: true, opacity: 0.85, depthWrite: false }), FOAM);
  foam.frustumCulled = false; foam.renderOrder = 3; foam.visible = false; group.add(foam);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), sc = new THREE.Vector3(), sc2 = new THREE.Vector3();
  /** tư thế từng con: pha đuôi, hướng và độ cao khung trước, độ nghiêng và chúi ngẩng đã làm mượt */
  const poses = new Map<number, { ph: number; h: number; y: number; roll: number; pitch: number }>();
  const slope = new THREE.Vector3(), turn = new THREE.Quaternion();
  let shadowN = 0, glowN = 0;
  /** cỡ vẽ = chiều dài quy đổi của cá */
  const scaleOf = (k: Kind, cm: number) => Math.min(lengthOf(cm), k.legend ? 5.5 : 99) * k.mul;
  /** độ cao tâm thân tối đa: lưng chìm dưới mặt nước ≥ 0.15 m (cá mập, cá kiếm chỉ ló vây lưng) */
  const maxY = (k: Kind, x: number, z: number, len: number, t: number) => waveY(x, z, t) - 0.15 - len * k.size.y * 0.5 + (k.conf.fin ? Math.min(0.28, len * k.size.y * 0.15) : 0);
  function addShadow(k: Kind, x: number, y: number, z: number, heading: number, s: number, t: number): void {
    if (shadowN >= MAX * 2 - 1) return;
    const shape = k.conf.shadow ?? 0, w = s * k.size.x;
    if (shape === 2) sc.set(w * 1.15 + 0.1, 1, s * 1.15 + 0.1);
    else if (shape === 3) sc.set(w * 1.3 + 0.1, 1, s * 1.3 + 0.1);
    else sc.set(s * 0.95 + 0.08, 1, s * 1.2 + 0.12);
    if (k.legend) {
      aura.visible = true; aura.position.set(x, waveY(x, z, t) - 0.04, z);
      aura.scale.setScalar(Math.max(sc.x, sc.z) * 1.05);
      (aura.material as THREE.ShaderMaterial).uniforms.color.value.copy(k.legend.color);
    }
    const k0 = k.legend ? 0.5 : Math.max(smooth(1, 3, -y), DIM.uMurk.value * 0.55 * smooth(0.2, 0.9, -y));
    if (k0 > 0.02) {
      m4.compose(p.set(x, y - s * k.size.y * 0.2, z), q.setFromEuler(e.set(0, Math.PI - heading, 0)), sc2.set(sc.x * 1.15 + 0.12, 1, sc.z * 1.15 + 0.3));
      shapes.setX(shadowN, shape); fades.setX(shadowN, 0.8 * k0); shadows.setMatrixAt(shadowN++, m4);
    }
    // bóng dưới đáy: lệch xa dần theo độ cao cá so với đáy, ngược hướng nắng; càng sâu càng nhạt
    const floor = heightAt(x, z), up = Math.max(0, y - floor), off = up / Math.max(0.35, ATMOS.light.y);
    const bx = x - ATMOS.light.x * off, bz = z - ATMOS.light.z * off, by = heightAt(bx, bz);
    // nằm ép theo dốc đáy để không cắm vào cát
    slope.set(by - heightAt(bx + 0.4, bz), 0.4, by - heightAt(bx, bz + 0.4)).normalize();
    q.setFromUnitVectors(UP, slope).multiply(turn.setFromEuler(e.set(0, Math.PI - heading, 0)));
    m4.compose(p.set(bx, by + 0.07, bz), q, sc.multiplyScalar(1 + Math.min(0.35, up * 0.07)));
    shapes.setX(shadowN, shape);
    fades.setX(shadowN, by < 0 ? (1 - 0.8 * smooth(3, 9, -floor)) * (1 - 0.75 * DIM.uMurk.value) : 0);
    shadows.setMatrixAt(shadowN++, m4);
  }
  /** quầng đèn của cá lồng đèn, nổi lên sát mặt nước cho nhìn được từ cầu; m = ma trận thân cá */
  function addGlow(k: Kind, m: THREE.Matrix4, s: number, t: number): void {
    if (!k.lamp || glowN >= 96) return;
    p.copy(k.lamp).applyMatrix4(m);
    const size = (s * (k.legend ? 0.45 : 0.8) + 0.5) * (0.85 + 0.15 * Math.sin(t * 2.6 + glowN));
    p.y = Math.max(p.y, waveY(p.x, p.z, t) - 0.02);
    put(glows, glowN++, p, size, k.legend ? FIRE : TEAL);
  }
  /** đốm sáng quanh huyền thoại: c = tâm, r = bán kính, up = đáy đốm; mỗi con một kiểu */
  const col = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
  function motes(mesh: THREE.InstancedMesh, i: number, k: Kind, c: THREE.Vector3, r: number, size: number, t: number): number {
    const L = k.legend!;
    for (let j = 0; j < 18 && i < mesh.instanceMatrix.count; j++, i++) {
      const u = (t * (L.id === 'fireAngler' ? 0.8 : 0.3) + j * 0.618) % 1, a = j * 2.4 + t * 0.25;
      const tw = Math.sin(u * Math.PI);
      if (L.id === 'fireAngler') { // tàn lửa bay lên
        p.set(c.x + Math.sin(j * 7.1 + u * 5) * r * 0.45, c.y + u * r * 0.9, c.z + Math.cos(j * 4.3 + u * 4) * r * 0.45);
        put(mesh, i, p, size * (1 - u * 0.6), FIRE, tw * 1.4);
      } else if (L.id === 'ghostShark') { // sương trắng lững lờ
        p.set(c.x + Math.cos(a) * r * (0.4 + u * 0.6), c.y + Math.sin(j * 3.7) * r * 0.2 + u * r * 0.15, c.z + Math.sin(a) * r * (0.4 + u * 0.6));
        put(mesh, i, p, size * (j % 3 ? 5 : 1), L.color, tw * (j % 3 ? 0.14 : 0.9));
      } else { // vàng lấp lánh / sao tím
        p.set(c.x + Math.cos(a) * r * (0.5 + (j % 4) * 0.17), c.y + Math.sin(j * 5.3) * r * 0.3 + u * r * 0.2, c.z + Math.sin(a) * r * (0.5 + (j % 4) * 0.17));
        const flick = Math.max(0, Math.sin(t * 5 + j * 2.2));
        put(mesh, i, p, size * (0.6 + flick), col.copy(L.color).lerp(WHITE, flick * 0.5), tw * 1.2);
      }
    }
    return i;
  }
  const body = new THREE.Matrix4();

  function animate(k: Kind, dt: number, phase: number, amp: number): void {
    if (k.actor) {
      k.actor.mixer.update(dt);
      for (const r of k.roots) { r.bone.position.copy(r.p); r.bone.quaternion.copy(r.q); }
    } else {
      const w = k.solo!.geometry.getAttribute('wig') as THREE.InstancedBufferAttribute;
      w.setXYZ(0, phase, amp, 0); w.needsUpdate = true;
    }
  }

  // ── cá dính câu ──
  let hook: Kind | null = null, jumpT = -1, bout = 0, flash = 0;
  function setHook(k: Kind | null): void {
    if (k === hook) return;
    if (hook) group.remove(hook.holder);
    hook = k; jumpT = -1; bout = 0; flash = 0;
    if (k) { refine(k); group.add(k.holder); act(k, 'fast', 0); }
  }

  // ── khoe cá ──
  const stage = new THREE.Group(), spin = new THREE.Group();
  const sparkGeo = new THREE.OctahedronGeometry(1); sparkGeo.scale(0.35, 1, 0.35);
  const sparks = new THREE.InstancedMesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffe27a, toneMapped: false, fog: false }), SPARKS);
  sparks.frustumCulled = false; stage.add(spin, sparks); stage.visible = false;
  // tia sáng xoay sau lưng cá huyền thoại + đốm quanh cá
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, time: { value: 0 }, k: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){ p = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 p; uniform vec3 color; uniform float time, k;
      void main(){ float d = length(p), a = atan(p.y, p.x); if (d > 1.0) discard;
        float ray = smoothstep(0.2, 0.9, sin(a * 11.0 + time * 0.5)) * 0.7 + smoothstep(0.5, 1.0, sin(a * 7.0 - time * 0.8)) * 0.5;
        float v = (ray * (1.0 - d) + pow(1.0 - d, 2.0) * 0.8) * k;
        gl_FragColor = vec4(mix(color, vec3(1.0), pow(1.0 - d, 3.0) * 0.6), min(0.85, v));
        #include <colorspace_fragment>
      }`,
  }));
  rays.renderOrder = 3; rays.visible = false; stage.add(rays);
  const heroFx = glowMesh(18); heroFx.visible = false; heroFx.renderOrder = 5; stage.add(heroFx);
  const zero = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3();
  let shown: Kind | null = null, leaving = false, y = 0, vy = 0, age = 0, baseScale = 1, dist = 0.9, frameH = 1;
  const off = new THREE.Vector3(), poseE = new THREE.Euler();

  /** hộp bao của cá sau khi xoay theo góc khoe */
  function posedBox(k: Kind): THREE.Box3 {
    const pos = k.inst.geometry.getAttribute('position'), v = new THREE.Vector3(), box = new THREE.Box3();
    const [rx, ry] = k.conf.pose ?? [0.08, -0.62];
    q.setFromEuler(poseE.set(rx, ry, -0.06));
    for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyQuaternion(q));
    return box;
  }

  function present(c: Catch | null, camera: THREE.Camera): void {
    if (!c) { leaving = !!shown; return; }
    if (shown) { spin.remove(shown.holder); dress(shown, false); }
    setHook(null);
    const k = build(c.species);
    refine(k);
    shown = k; leaving = false; age = 0;
    const cam = camera as THREE.PerspectiveCamera;
    frameH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const frameW = frameH * cam.aspect;
    const big = THREE.MathUtils.clamp(Math.log(c.cm / 10) / Math.log(30), 0, 1);
    // vừa khít theo hộp bao thật ở góc khoe: không loài nào lọt khung
    const box = posedBox(k), size = box.getSize(new THREE.Vector3());
    baseScale = Math.min((frameW * (0.4 + 0.08 * big)) / size.x, (frameH * 0.56) / size.y, 0.4 / Math.max(box.max.z, 0.01)) * (k.conf.fit ?? 1);
    box.getCenter(off).multiplyScalar(-baseScale);
    y = -frameH; vy = 0;
    dress(k, true); spin.add(k.holder); k.holder.position.set(0, 0, 0); k.holder.rotation.set(0, 0, 0);
    act(k, 'out', 0);
    rays.visible = !!k.legend; heroFx.visible = false;
    if (k.legend) (rays.material as THREE.ShaderMaterial).uniforms.color.value.copy(k.legend.color);
    camera.add(stage); stage.visible = true;
  }

  function update(dt: number, t: number, agents: readonly FishAgent[], fight: Fight | null, hooked: THREE.Vector3 | null): void {
    dt = THREE.MathUtils.clamp(dt, 0, 0.05);
    const su = (shadows.material as THREE.ShaderMaterial).uniforms;
    su.time.value = t; su.night.value = ATMOS.night;
    DIM.uDim.value.lerpColors(DIM_DAY, DIM_NIGHT, ATMOS.night); DIM.uMurk.value = Math.min(1, ATMOS.overcast * 0.6 + ATMOS.rain * 0.5 + ATMOS.night);
    shadowN = 0; glowN = 0; aura.visible = false;
    (aura.material as THREE.ShaderMaterial).uniforms.time.value = t;
    flash *= Math.exp(-2.2 * dt);
    for (let i = 0; i < list.length; i++) {
      const k = list[i]; k.n = 0;
      if (k.legend) { k.legend.time.value = t; k.legend.flash.value = k === hook ? flash : 0; }
    }
    GLINT.uGlint.value = ATMOS.glintK * (1 - ATMOS.night) * 0.9;
    // cá đã đi thì bỏ tư thế cũ
    if (poses.size > MAX * 4) poses.clear();
    let caughtAgent: FishAgent | null = fight ? fight.fish : null, built = false;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (a.state === 'hooked') { caughtAgent ??= a; continue; }
      let k = kinds.get(a.species);
      // loài chưa dựng: mỗi khung chỉ dựng một để không khựng
      if (!k) { if (built) continue; built = true; k = build(a.species); }
      if (k.n >= MAX) continue;
      const len = scaleOf(k, a.cm), crab = a.species === 'crab';
      let m = poses.get(a.id);
      if (!m) poses.set(a.id, (m = { ph: a.id * 1.7, h: a.heading, y: a.y, roll: 0, pitch: 0 }));
      const way = HABITS[a.species]?.way;
      // đứng yên thì vây khẽ động chứ không đơ
      const ph = (m.ph = (m.ph + dt * (a.speed < 0.15 ? 6 : 4 + Math.min(a.speed, 4) * 7)) % (Math.PI * 4));
      if (dt > 0) {
        const turn = Math.atan2(Math.sin(a.heading - m.h), Math.cos(a.heading - m.h)) / dt, rise = (a.y - m.y) / dt, ease = Math.min(1, dt * 6);
        // nghiêng vào phía rẽ; ngẩng khi trồi, chúi khi lặn; cá gặm rạn dừng thì cắm đầu xuống
        m.roll += ((crab || way === 'flat' ? 0 : THREE.MathUtils.clamp(turn * 0.22, -0.5, 0.5)) - m.roll) * ease;
        m.pitch += ((way === 'graze' && a.speed < 0.45 ? 0.4 : THREE.MathUtils.clamp(-Math.atan2(rise, Math.max(0.5, a.speed)), -0.5, 0.5)) - m.pitch) * ease;
        m.h = a.heading; m.y = a.y;
      }
      // rỉa mồi: nhấp tới nhấp lui theo hướng đầu
      const peck = a.state === 'nibble' || a.state === 'bite' ? Math.max(0, Math.sin(t * 9 + a.id)) * len * 0.12 : 0;
      p.set(a.x + Math.sin(a.heading) * peck, a.y, a.z - Math.cos(a.heading) * peck);
      // cua bò dưới đáy, lắc người theo bước
      if (crab) p.y = heightAt(a.x, a.z) + (k.size.y * len) / 2;
      else p.y = Math.min(p.y, maxY(k, a.x, a.z, len, t) - (peck > 0 ? len * 0.12 : 0));
      const p0y = p.y;
      body.compose(p, q.setFromEuler(e.set(peck > 0 ? 0.25 : m.pitch, Math.PI - a.heading, crab ? Math.sin(ph * 2) * 0.12 : m.roll)), sc.setScalar(len));
      k.inst.setMatrixAt(k.n, body);
      const flat = k.conf.shadow === 2;
      k.wig.setXYZ(k.n, ph, crab || flat ? 0 : a.speed < 0.15 ? 0.012 : 0.03 + Math.min(a.speed, 3) * 0.028, flat ? 0.5 : a.speed < 0.15 && !crab ? 0.1 : 0);
      k.n++;
      addGlow(k, body, len, t);
      addShadow(k, a.x, p0y, a.z, a.heading, len, t);
      if (k.legend) glowN = motes(glows, glowN, k, at.set(a.x, waveY(a.x, a.z, t) + 0.1, a.z), len * 0.6, 0.22, t);
    }
    // cá đang khoe dùng chung model nên không vẽ cá dính câu cùng lúc
    setHook(caughtAgent && !shown ? build(caughtAgent.species) : null);
    let thrash = false;
    if (hook && caughtAgent) {
      const x = hooked ? hooked.x : caughtAgent.x, z = hooked ? hooked.z : caughtAgent.z, len = scaleOf(hook, caughtAgent.cm);
      const h = caughtAgent.heading, o = hook.holder;
      o.scale.setScalar(len);
      // sang hiệp mới: quẫy bật khỏi nước, chói màu rồi dịu
      const now = fight?.phase ?? 0;
      if (now > bout) { flash = 1; jumpT = 0; act(hook, 'out', 0.1); }
      bout = now;
      if (jumpT >= 0) {
        jumpT += dt / 0.9;
        const k = Math.min(1, jumpT);
        o.position.set(x, waveY(x, z, t) - 0.15 + Math.sin(k * Math.PI) * 1.7, z);
        o.rotation.set((k * 2 - 1) * 1.1, Math.PI - h + Math.sin(k * 7) * 0.3, Math.sin(k * Math.PI * 2) * 0.6, 'YXZ');
        if (jumpT >= 1) { jumpT = -1; act(hook, 'fast', 0.15); }
      } else {
        const action = fight?.action;
        thrash = action === 'thrash';
        const surf = maxY(hook, x, z, len, t) - len * 0.06; // chừa chỗ cho thân chúi/lắc
        if (action === 'anchor') { // ghì đáy: đứng yên, run bần bật
          o.position.set(x + Math.sin(t * 53) * 0.025, Math.min(surf - 0.5, hooked?.y ?? surf), z + Math.cos(t * 47) * 0.025);
          o.rotation.set(0.35, Math.PI - h + Math.sin(t * 31) * 0.04, 0, 'YXZ');
        } else {
          o.position.set(x, surf, z);
          if (thrash) o.rotation.set(Math.sin(t * 11) * 0.2, Math.PI - h + Math.sin(t * 22) * 1.0, Math.sin(t * 17) * 0.6, 'YXZ');
          else o.rotation.set(Math.sin(t * 7) * 0.15, Math.PI - h + Math.sin(t * 9) * 0.6, Math.sin(t * 13) * 0.35, 'YXZ');
        }
        addShadow(hook, o.position.x, o.position.y, o.position.z, h, len, t);
      }
      o.updateMatrix(); addGlow(hook, o.matrix, len, t);
      if (hook.legend) glowN = motes(glows, glowN, hook, at.set(o.position.x, Math.max(o.position.y, waveY(x, z, t) + 0.1), o.position.z), len * 0.55, 0.22, t);
      animate(hook, dt * (thrash ? 1.8 : 1), (t * 16) % (Math.PI * 4), fight?.action === 'anchor' ? 0.02 : 0.11);
      if (thrash) {
        for (let i = 0; i < FOAM; i++) {
          const life = (t * 2.2 + i * 0.618) % 1, ang = i * 2.4 + Math.floor(t * 2.2 + i * 0.618) * 1.7, r = 0.15 + life * (0.35 + len * 0.3);
          m4.compose(p.set(x + Math.cos(ang) * r, waveY(x, z, t) + Math.sin(life * Math.PI) * (0.1 + (i % 3) * 0.12), z + Math.sin(ang) * r), q.identity(), sc.setScalar((0.04 + (i % 4) * 0.018) * (1 - life * 0.7)));
          foam.setMatrixAt(i, m4);
        }
        foam.instanceMatrix.needsUpdate = true;
      }
    }
    foam.visible = thrash;
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      k.inst.count = k.n; k.inst.visible = k.n > 0;
      if (k.n) { k.inst.instanceMatrix.needsUpdate = true; k.wig.needsUpdate = true; }
    }
    shadows.count = shadowN; shadows.instanceMatrix.needsUpdate = true;
    shapes.needsUpdate = fades.needsUpdate = true;
    commit(glows, glowN);

    if (!shown) return;
    age += dt;
    const target = leaving ? -frameH * 1.2 : frameH * 0.1;
    for (let i = 0, n = Math.ceil(dt / 0.008); i < n; i++) { vy += ((target - y) * 110 - vy * (leaving ? 20 : 10)) * (dt / n); y += vy * (dt / n); }
    stage.position.set(-frameH * 0.07, y, -dist); // lệch trái chút, tránh thẻ cá góc phải
    shown.holder.scale.setScalar(baseScale);
    const [rx, ry] = shown.conf.pose ?? [0.08, -0.62];
    const sway = Math.sin(t * 0.9) * 0.2 + vy * 0.05;
    // huyền thoại: xoay chậm trọn một vòng rồi dừng ở góc 3/4
    const turn = shown.legend ? Math.PI * 2 * Math.pow(1 - Math.min(1, age / 3.5), 3) : 0;
    spin.position.copy(off).applyAxisAngle(UP, turn);
    spin.rotation.set(rx + Math.sin(t * 1.3) * 0.05, ry + turn + sway, -0.06 + Math.sin(t * 2.1) * 0.05, 'YXZ');
    if (shown.legend) {
      const u = (rays.material as THREE.ShaderMaterial).uniforms;
      u.time.value = t; u.k.value = Math.min(1, age * 1.5);
      rays.position.set(0, 0, -0.5); rays.scale.setScalar(frameH * 2.1);
      commit(heroFx, motes(heroFx, 0, shown, zero, frameH * 0.62, frameH * 0.035, t));
    }
    animate(shown, dt * 0.7, (t * 8) % (Math.PI * 4), shown.conf.shadow === 3 ? 0 : 0.045);
    const R = frameH * 0.42, pop = Math.min(1, age * 2.5);
    for (let i = 0; i < SPARKS; i++) {
      const a = (i / SPARKS) * Math.PI * 2 + t * 0.35, r = R * (i % 2 ? 1 : 0.8) * pop;
      const tw = 0.55 + 0.45 * Math.sin(t * 4 + i * 2.4);
      m4.compose(p.set(Math.cos(a) * r * 1.4, Math.sin(a) * r * 0.85, -0.35), q.setFromEuler(e.set(0, t * 2 + i, 0)), sc.setScalar(frameH * (i % 2 ? 0.055 : 0.032) * tw));
      sparks.setMatrixAt(i, m4);
    }
    sparks.instanceMatrix.needsUpdate = true;
    if (leaving && y < -frameH) { spin.remove(shown.holder); dress(shown, false); heroFx.visible = rays.visible = false; shown = null; leaving = false; stage.visible = false; stage.removeFromParent(); }
  }

  return {
    group, update, present,
    jump() { if (hook) { jumpT = 0; act(hook, 'out', 0.1); } },
    prepare(ids) {
      // làm tròn luôn ở đây, sau màn tải: để tới lúc cá cắn câu thì khựng một khung (tới 16 ms)
      for (const id of ids) refine(build(id));
    },
  };
}
