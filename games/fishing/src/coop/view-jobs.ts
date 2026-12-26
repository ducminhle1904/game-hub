// Hình của việc chung: thùng hàng trôi, ánh nhẫn, ụ đào kho báu, dấu tiếp sức, nồi canh và chiến lợi phẩm.
// Dựng khi vào phòng, dispose() khi rời; update() không cấp phát mỗi khung.
import * as THREE from 'three';
import { clamp, smooth } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';
import { POT_AT, type Job, type PotState } from '../../shared/coop.ts';
import type { Assets, SpeciesId } from '../contracts.ts';
import { ISLE, OBSTACLES, groundAt, heightAt, waveY, type IsleId } from '../sim/island.ts';
import { merge, paint } from '../rig/geo.ts';
import { bbox } from '../world/kit.ts';
import { ATMOS } from '../world/atmos.ts';
import type { Mate } from './contracts.ts';

const SPARKS = 48, CLODS = 24, COINS = 24, STEAM = 14, FLAMES = 7;
const LOOT_SEC = { crate: 6, chest: 8 }, FEAST_SEC = 3;
/** thùng phóng lên cỡ 1,6 m, chìm chừng một phần ba */
const CRATE_S = 1.95, DRAFT = 0.5;
const SAND: Record<IsleId, number> = { bay: 0xe9c987, frost: 0xdce8f6, ember: 0x8a6a5c, ruins: 0xcdb183 };
const FISH_HUES = [0xff8a3d, 0x4fc3f7, 0xef6f9b, 0x8bd450, 0xffd24a, 0xb18cff, 0xff6a5a, 0x46d9c0];
const hue = (s: SpeciesId) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return FISH_HUES[h % FISH_HUES.length]; };

export interface JobScene {
  job: Job | null; pot: PotState; now: number; me: number; mates: readonly Mate[]; camera: THREE.Camera;
}
export interface RigLook { x: number; y: number; z: number; visible: boolean }

export function createJobsView(assets: Assets, addFoam: (x: number, y: number, z: number, s: number) => void, rigOf: (id: number) => RigLook | null) {
  const group = new THREE.Group();
  group.name = 'jobs';
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), color = new THREE.Color();
  const add = <T extends THREE.Object3D>(o: T): T => { o.visible = false; o.frustumCulled = false; group.add(o); return o; };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => add(new THREE.Mesh(own(g), m));
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const o = add(new THREE.InstancedMesh(own(g), m, n)); o.count = 0; owned.push(o); return o; };
  /** model trong kho: chép ra, đặt cỡ và chỗ để gộp */
  const part = (name: string, s: number, x = 0, y = 0, z = 0, ry = 0, rz = 0) => {
    const c = assets.prop(name).clone(), g = c.toNonIndexed();
    c.dispose();
    return g.applyMatrix4(m4.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, rz)), sc.setScalar(s)));
  };
  const fuse = (parts: THREE.BufferGeometry[]) => { const g = merge(parts); for (const x of parts) x.dispose(); return g; };
  const put = (o: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number, rx = 0, ry = 0, rz = 0) =>
    o.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.setScalar(s)));
  const flush = (o: THREE.InstancedMesh, n: number) => { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; };

  // ── tia lấp lánh dùng chung: nhẫn, chiến lợi phẩm, nồi canh ──
  const sparkGeo = own(new THREE.BufferGeometry());
  const sparkPos = new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3), sparkSize = new THREE.BufferAttribute(new Float32Array(SPARKS), 1);
  sparkGeo.setAttribute('position', sparkPos); sparkGeo.setAttribute('size', sparkSize);
  const sparkH = { value: 900 };
  const sparks = add(new THREE.Points(sparkGeo, own(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { h: sparkH },
    vertexShader: `attribute float size; uniform float h;
      void main(){ vec4 v = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(size * h * projectionMatrix[1][1] * 0.5 / -v.z, size > 0.0 ? 3.0 : 0.0, 48.0); }`,
    fragmentShader: `void main(){ vec2 d = abs(gl_PointCoord - 0.5) * 2.0;
        float star = max(0.0, 1.0 - (d.x + d.y) - 5.0 * d.x * d.y), core = max(0.0, 1.0 - length(d) * 2.2);
        float a = clamp(star * 1.6 + core, 0.0, 1.0); if (a < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.68, 0.12), vec3(1.0, 0.95, 0.7), core), a);
        #include <colorspace_fragment>
      }`,
  }))));
  sparks.renderOrder = 5;
  sparks.onBeforeRender = (r) => { sparkH.value = r.domElement.height; };
  let sparkN = 0;
  const spark = (x: number, y: number, z: number, s: number) => { if (sparkN < SPARKS && s > 0.005) { sparkPos.setXYZ(sparkN, x, y, z); sparkSize.setX(sparkN++, s); } };

  /** độ tối 0..1 theo mặt trời: đèn, quầng ấm chỉ rõ khi chạng vạng trở đi */
  let dark = 0;

  /** vật liệu như đồ trong kho, thêm thuộc tính `lit` cho phần tự sáng (kính đèn, cờ, nước canh) */
  const litMat = () => {
    const m = own(vivid(assets.solid.clone())), k = { value: 1 }, patch = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, r) => {
      patch.call(m, sh, r);
      sh.uniforms.uLit = k;
      sh.vertexShader = 'attribute float lit; varying float vLit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit;');
      sh.fragmentShader = 'uniform float uLit; varying float vLit;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vLit * uLit;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => `${key}|lit`;
    return { m, k };
  };
  const lit = (g: THREE.BufferGeometry, v: number) => g.setAttribute('lit', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(v), 1));

  // ── quầng mềm: hơi nồi, quầng đèn, vệt sáng trên nước và đất, chung một lượt vẽ ──
  // màu nhân sẵn alpha: alpha = 0 là cộng sáng, alpha > 0 là che như khói
  const SOFT = 48, softGeo = own(new THREE.BufferGeometry());
  const softAt = (size: number) => new THREE.BufferAttribute(new Float32Array(SOFT * 4 * size), size);
  const sPos = softAt(3), sOff = softAt(3), sUv = softAt(2), sCol = softAt(4);
  softGeo.setAttribute('position', sPos); softGeo.setAttribute('off', sOff); softGeo.setAttribute('at', sUv); softGeo.setAttribute('tint', sCol);
  softGeo.setIndex(Array.from({ length: SOFT }, (_, i) => [0, 1, 2, 2, 1, 3].map((v) => i * 4 + v)).flat());
  const soft = add(new THREE.Mesh(softGeo, own(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: `attribute vec3 off; attribute vec2 at; attribute vec4 tint; varying vec2 v; varying vec4 c;
      void main(){ v = at; c = tint; vec4 p = modelViewMatrix * vec4(position,1.0); p.xy += off.xy; p.xyz *= 1.0 - off.z / max(length(p.xyz), 2.0); gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying vec2 v; varying vec4 c;
      void main(){ float f = max(0.0, 1.0 - length(v)); f = f * f * (3.0 - 2.0 * f);
        gl_FragColor = c * f;
        #include <colorspace_fragment>
      }`,
  }))));
  soft.renderOrder = 4;
  let softN = 0;
  const vert = (i: number, x: number, y: number, z: number, ox: number, oy: number, oz: number, u: number, v: number, r: number, g: number, b: number, a: number) => {
    sPos.setXYZ(i, x, y, z); sOff.setXYZ(i, ox, oy, oz); sUv.setXY(i, u, v); sCol.setXYZW(i, r, g, b, a);
  };
  /** đĩa mềm luôn quay mặt về mắt; near: kéo về phía mắt để khỏi bị vật ở tâm cắt ngang */
  const puff = (x: number, y: number, z: number, rad: number, r: number, g: number, b: number, a: number, near = 0) => {
    if (softN >= SOFT) return;
    for (let k = 0; k < 4; k++) { const u = k & 1 ? 1 : -1, v = k & 2 ? 1 : -1; vert(softN * 4 + k, x, y, z, u * rad, v * rad, near, u, v, r, g, b, a); }
    softN++;
  };
  /** một ô của đĩa sáng nằm áp mặt đất hay mặt nước: tâm (cx, cz), bán kính rx × rz, phần uv từ (u0, v0) tới (u1, v1) */
  const patch = (cx: number, cz: number, rx: number, rz: number, u0: number, v0: number, u1: number, v1: number, height: (x: number, z: number) => number, r: number, g: number, b: number, near = 0) => {
    if (softN >= SOFT) return;
    for (let k = 0; k < 4; k++) {
      const u = k & 1 ? u1 : u0, v = k & 2 ? v1 : v0, x = cx + u * rx, z = cz + v * rz;
      vert(softN * 4 + k, x, height(x, z), z, 0, 0, near, u, v, r, g, b, 0);
    }
    softN++;
  };
  let time = 0;
  const onWater = (x: number, z: number) => waveY(x, z, time) + 0.06;
  const onGround = (x: number, z: number) => groundAt(x, z) + 0.05;

  // ── thùng hàng trôi ──
  const rope = (r: number, y: number) => {
    const g = new THREE.TorusGeometry(r, 0.05, 6, 4, Math.PI * 2).rotateZ(Math.PI / 4).rotateX(Math.PI / 2).translate(0, y, 0);
    return paint(g, 0xf0d9a0);
  };
  const LAMP = { x: 0.25, y: 2.35, z: 0.15 }, LAMP_S = 1.5;
  const crateLit = litMat();
  const crate = mesh(fuse([
    ...[part('crate2', CRATE_S), rope(1.17, 0.5), rope(1.17, 1.05),
      part('barrel3', 0.8, 1.02, 0.15, 0.25, 0.4, -0.12), part('barrel3', 0.62, -0.98, 0.3, -0.4, 1.7, 0.16)].map((g) => lit(g, 0.28)),
    lit(part('flag', 0.95, -0.3, 1.52, -0.25, 0.25), 1.6),
    // tay đòn chìa từ cột cờ ra, đèn treo dưới lá cờ
    lit(paint(new THREE.CylinderGeometry(0.04, 0.04, 0.66, 8).rotateZ(Math.PI / 2).translate(-0.02, LAMP.y + 0.4, LAMP.z - 0.05), 0x6b4228), 0.3),
    lit(part('lampHang', LAMP_S, LAMP.x, LAMP.y, LAMP.z), 0.35), lit(part('lampHangGlow', LAMP_S, LAMP.x, LAMP.y, LAMP.z), 3),
  ]), crateLit.m);
  const lampAt = new THREE.Vector3();
  /** đầu dây cắm vào đây */
  const anchor = new THREE.Vector3();
  // con sóng: sống cong mềm, ngọn trắng
  const waveGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 10, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2);
  {
    const at = waveGeo.getAttribute('position'), col = new Float32Array(at.count * 4), deep = new THREE.Color(0x2fb8c8), white = new THREE.Color(0xf2fdff);
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), end = Math.max(0, 1 - (2 * x) ** 2), z = at.getZ(i);
      const h = Math.max(0, 1 - Math.abs(z)) ** 0.8;
      at.setXYZ(i, x, h * end * (0.85 + 0.15 * Math.sin(x * 23)), z + (h * h) * 0.45);
      color.copy(deep).lerp(white, clamp((h - 0.3) * 2.2, 0, 1)).toArray(col, i * 4);
      col[i * 4 + 3] = clamp(h * 1.6, 0, 1) * end ** 0.5;
    }
    waveGeo.setAttribute('color', new THREE.BufferAttribute(col, 4)); waveGeo.computeVertexNormals();
  }
  const swell = mesh(waveGeo, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, transparent: true, opacity: 0.95, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false, emissive: 0x1c5a66 })));
  swell.renderOrder = 3;
  let far = 0, tow = 0;

  function updateCrate(dt: number, t: number, j: Extract<Job, { k: 'crate' }>): void {
    const y = waveY(j.x, j.z, t);
    crate.visible = true;
    crate.position.set(j.x, y - DRAFT, j.z);
    crate.rotation.set(Math.sin(t * 1.4) * 0.06 + (j.surge ? Math.sin(t * 11) * 0.12 : 0), 0.3, Math.sin(t * 1.1 + 1) * 0.07 + (j.surge ? Math.sin(t * 8) * 0.1 : 0));
    anchor.set(j.x, y + 0.75, j.z + 0.85);
    crateLit.k.value = 0.12 + 0.88 * dark;
    crate.updateMatrix(); lampAt.set(LAMP.x, LAMP.y, LAMP.z).applyMatrix4(crate.matrix);
    if (dark > 0.02) {
      const glow = dark * (0.93 + 0.07 * Math.sin(t * 9) * Math.sin(t * 5.3));
      puff(lampAt.x, lampAt.y - 0.35, lampAt.z, 1.8, 0.34 * glow, 0.16 * glow, 0.035 * glow, 0, 0.9);
      puff(lampAt.x, lampAt.y, lampAt.z, 0.6, 0.7 * glow, 0.45 * glow, 0.14 * glow, 0, 0.9);
      // vệt phản chiếu đứt quãng kéo về phía cầu
      for (let i = 0; i < 7; i++) {
        const w = Math.sin(t * 2.1 + i * 2.7), k = glow * (1 - i / 8) * (0.75 + 0.25 * Math.sin(t * 3.3 + i * 1.9));
        patch(j.x + lampAt.x - crate.position.x + w * 0.16, j.z + 1.4 + i * 0.65, 0.75 - i * 0.045 + w * 0.12, 0.24, -1, -1, 1, 1, onWater, 0.75 * k, 0.4 * k, 0.09 * k);
      }
    }
    for (let i = 0; i < 18; i++) { // viền bọt quanh thân
      const a = (i / 18) * Math.PI * 2, r = 1.05 + Math.sin(t * 2 + i) * 0.08, x = j.x + Math.cos(a) * r, z = j.z + Math.sin(a) * r;
      addFoam(x, waveY(x, z, t) + 0.02, z, 0.09 + 0.03 * Math.sin(t * 3 + i * 2));
    }
    // đang được kéo về: rẽ nước thành hai vệt phía sau
    if (far - j.far > 1e-5) tow = 0.3; else tow = Math.max(0, tow - dt);
    far = j.far;
    if (tow > 0) for (let i = 0; i < 28; i++) {
      const life = (t * 1.1 + i * 0.618) % 1, side = i % 2 ? 1 : -1, x = j.x + side * (0.8 + life * 1.5), z = j.z + 0.7 - life * 3.2;
      addFoam(x, waveY(x, z, t) + 0.05 + Math.sin(life * Math.PI) * 0.18, z, 0.17 * (1 - life));
    }
    // sóng giật: báo trước thì dồn tới từ ngoài khơi, tới nơi thì trùm qua thùng
    swell.visible = j.warn > 0 || j.surge;
    if (!swell.visible) return;
    const k = (t * 0.9) % 1, dz = j.surge ? -1.2 + k * 2.4 : -5 + j.warn * 3.8, h = j.surge ? 2 * Math.sin(k * Math.PI) + 0.5 : 0.5 + j.warn * 1.1;
    swell.position.set(j.x, waveY(j.x, j.z + dz, t) - 0.05, j.z + dz); swell.scale.set(8, h, 1.2);
    for (let i = 0; i < 30; i++) {
      const u = (i / 29 - 0.5) * 5, life = (t * 1.8 + i * 0.618) % 1;
      const jit = Math.sin(i * 12.9 + Math.floor(t * 1.8 + i * 0.618) * 4.1);
      addFoam(j.x + u + jit * 0.25, swell.position.y + h * (1 - (u / 3.5) ** 2) * (0.82 + jit * 0.12) + (j.surge ? life * 0.6 : 0), j.z + dz + 0.5 + life * 0.5 + jit * 0.3, (j.surge ? 0.24 : 0.14) * (1 - life * 0.7) * (0.3 + 1.5 * ((i * 0.381) % 1) ** 2));
    }
  }

  // ── ánh nhẫn: vệt vàng loang trên mặt nước, lõi chìm và đốm lấp lánh ──
  const ringGeo = new THREE.PlaneGeometry(4.4, 4.4, 10, 10).rotateX(-Math.PI / 2);
  const ringT = { value: 0 };
  const gleam = mesh(ringGeo, own(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: ringT },
    vertexShader: `varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 v; uniform float time;
      void main(){ float r = length(v), a = atan(v.y, v.x);
        float swirl = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - time * 2.6), band = 0.5 + 0.5 * sin(r * 17.0 - time * 3.4 + sin(a * 5.0 + time) * 1.3);
        float soft = smoothstep(1.0, 0.15, r), core = smoothstep(0.34, 0.0, r);
        float al = clamp(soft * (0.22 + 0.4 * pow(swirl * band, 2.0)) + core * (0.55 + 0.15 * sin(time * 4.0)), 0.0, 0.85);
        gl_FragColor = vec4(mix(vec3(1.0, 0.55, 0.04), vec3(1.0, 0.86, 0.3), clamp(core + swirl * band * 0.6, 0.0, 1.0)), al);
        #include <colorspace_fragment>
      }`,
  })));
  gleam.renderOrder = 4;
  function updateRing(t: number, x: number, z: number): void {
    const at = ringGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) at.setY(i, waveY(x + at.getX(i), z + at.getZ(i), t) + 0.07);
    at.needsUpdate = true; ringT.value = t;
    gleam.position.set(x, 0, z); gleam.visible = true;
    for (let i = 0; i < 16; i++) {
      const life = (t * 0.7 + i * 0.618) % 1, a = i * 2.4 + t * 0.4, r = 0.2 + ((i * 0.382) % 1) * 1.5, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r;
      spark(sx, waveY(sx, sz, t) + 0.1 + life * 0.55, sz, 0.3 * Math.sin(life * Math.PI));
    }
  }

  // ── ụ đào: vành cát đắp dần quanh hố sẫm, bám theo địa hình ──
  const RN = 7, SN = 22, RAD = [0, 0.25, 0.48, 0.68, 0.85, 1.05, 1.3];
  const moundGeo = new THREE.BufferGeometry();
  {
    const idx: number[] = [];
    for (let i = 0; i < RN - 1; i++) for (let j = 0; j < SN; j++) {
      const a = i * SN + j, b = i * SN + ((j + 1) % SN);
      idx.push(a, b, a + SN, b, b + SN, a + SN);
    }
    moundGeo.setIndex(idx);
    moundGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * SN * 3), 3));
    moundGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(RN * SN * 3), 3));
    moundGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(RN * SN * 3), 3));
  }
  const mound = mesh(moundGeo, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  mound.receiveShadow = true;
  const clods = inst(new THREE.SphereGeometry(1, 9, 7).scale(1, 0.8, 0.9), own(new THREE.MeshStandardMaterial({ roughness: 0.9 })), CLODS);
  let moundX = NaN, moundZ = NaN, moundDig = -1, moundIsle: IsleId = ISLE;
  function shapeMound(x: number, z: number, dig: number): void {
    const step = Math.round(dig * 40);
    if (x === moundX && z === moundZ && step === moundDig && ISLE === moundIsle) return;
    moundX = x; moundZ = z; moundDig = step; moundIsle = ISLE;
    const at = moundGeo.getAttribute('position') as THREE.BufferAttribute, col = moundGeo.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < RN; i++) for (let j = 0; j < SN; j++) {
      const r = RAD[i], a = (j / SN) * Math.PI * 2, lump = 1 + 0.22 * Math.sin(j * 2.7 + i) + 0.12 * Math.sin(j * 5.1);
      const vx = x + Math.cos(a) * r, vz = z + Math.sin(a) * r;
      const h = i === RN - 1 ? -0.04 : (0.1 + 0.36 * dig) * Math.exp(-(((r - 0.82) / 0.24) ** 2)) * lump + 0.04;
      at.setXYZ(i * SN + j, vx, heightAt(vx, vz) + h, vz);
      color.setHex(SAND[ISLE]).multiplyScalar(r < 0.75 ? 1 - (0.25 + 0.55 * dig) * (1 - (r / 0.75) ** 2) : 0.9 + 0.1 * lump).toArray(col.array, (i * SN + j) * 3);
    }
    at.needsUpdate = col.needsUpdate = true;
    moundGeo.computeVertexNormals();
    (clods.material as THREE.MeshStandardMaterial).color.setHex(SAND[ISLE]);
  }
  function updateChest(t: number, j: Extract<Job, { k: 'chest' }>): void {
    if (!(j.on > 0 || j.dig > 0)) return; // chưa ai đào thì không lộ chỗ
    shapeMound(j.x, j.z, j.dig);
    mound.visible = true;
    const n = j.on > 0 ? CLODS : 0, y = heightAt(j.x, j.z);
    for (let i = 0; i < n; i++) {
      const life = (t * 1.5 + i * 0.618) % 1, a = i * 2.4, r = 0.2 + life * (0.7 + (i % 3) * 0.25);
      put(clods, i, j.x + Math.cos(a) * r, y + 0.15 + Math.sin(life * Math.PI) * (0.55 + (i % 4) * 0.14), j.z + Math.sin(a) * r, 0.085 * (1 - life * 0.5), t * 4 + i, i, 0);
    }
    flush(clods, n);
  }

  // ── chiến lợi phẩm ──
  const openBox = [
    bbox(1.3, 0.12, 0.95, 0x9a6438, 0, 0.04).translate(0, 0.06, 0),
    bbox(1.34, 0.6, 0.12, 0xc08450, 0, 0.045).translate(0, 0.36, 0.45), bbox(1.34, 0.6, 0.12, 0xc08450, 0, 0.045).translate(0, 0.36, -0.45),
    bbox(0.12, 0.6, 0.86, 0xa9713f, 0, 0.045).translate(0.61, 0.36, 0), bbox(0.12, 0.6, 0.86, 0xa9713f, 0, 0.045).translate(-0.61, 0.36, 0),
    bbox(1.34, 0.11, 0.95, 0xc9925c, 0, 0.045).rotateX(-1.9).translate(0, 0.9, -0.7), // nắp bật ra sau
  ].map((g) => { const o = g.index ? g.toNonIndexed() : g.clone(); g.dispose(); return o; });
  for (const g of openBox) g.deleteAttribute('uv');
  const lootCrate = mesh(fuse([...openBox, part('coinPile~far', 1.15, 0.05, 0.2, 0), part('coinBag~far', 0.42, -0.2, 0.5, 0.1, 0.5)]), assets.solid);
  const lootChest = mesh(fuse([part('chestGold', 1), part('coinPile~far', 1, 0.8, 0, 0.3, 1.2)]), assets.solid);
  const coins = inst(new THREE.CylinderGeometry(1, 1, 0.28, 10), own(new THREE.MeshStandardMaterial({ color: 0xffc93a, roughness: 0.35, metalness: 0.3, emissive: 0x6a4300 })), COINS);
  let lootKind: 'crate' | 'chest' = 'crate', lootLeft = 0;
  const lootAt = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(0, 0, -1);
  let crowd: readonly Mate[] = [];
  /** m: chiến lợi phẩm cách mắt ít nhất chừng này */ const LOOT_NEAR = 2.8;
  /** Hướng trống nhất quanh hướng đang nhìn: bạn cùng đào thường đứng đối diện, rương ở sau lưng họ thì không ai thấy. */
  function lootYaw(): number {
    const yaw = Math.atan2(look.x, look.z);
    let best = yaw, low = Infinity;
    for (const off of [0, 0.4, -0.4, 0.62, -0.62]) {
      const a = yaw + off, sx = Math.sin(a), sz = Math.cos(a), x = eye.x + sx * LOOT_NEAR, z = eye.z + sz * LOOT_NEAR;
      let cost = Math.abs(off) + (heightAt(x, z) < 0.1 ? 1 : 0) + Math.max(0, groundAt(x, z) - groundAt(eye.x, eye.z) - 0.5) * 3;
      const block = (ox: number, oz: number, rad: number, w: number) => {
        const along = (ox - eye.x) * sx + (oz - eye.z) * sz, side = Math.abs((ox - eye.x) * sz - (oz - eye.z) * sx);
        if (along > 0 && along < LOOT_NEAR + 0.6 && side < rad) cost += w * (1 - side / rad);
      };
      for (const m of crowd) block(m.x, m.z, 1.1, 6);
      for (const o of OBSTACLES) block(o.x, o.z, o.r + 0.6, 4);
      if (cost < low) { low = cost; best = a; }
    }
    return best;
  }
  function updateLoot(dt: number, t: number): void {
    lootLeft = Math.max(0, lootLeft - dt);
    if (lootLeft <= 0) return;
    const age = LOOT_SEC[lootKind] - lootLeft, shrink = clamp(lootLeft / 0.7, 0, 1), box = lootKind === 'crate' ? lootCrate : lootChest;
    if (lootKind === 'crate') lootAt.y = waveY(lootAt.x, lootAt.z, t) - 0.2;
    const rise = clamp(age / 1.1, 0, 1), pop = lootKind === 'crate' ? 1 + Math.sin(clamp(age / 0.45, 0, 1) * Math.PI) * 0.18 : 1;
    box.visible = true;
    box.position.copy(lootAt).y -= lootKind === 'chest' ? (1 - rise * (2 - rise)) * 1.4 - 0.5 - Math.sin(t * 2.2) * 0.05 : 0; // nhô khỏi cát rồi lơ lửng, cao hơn bụi cây
    box.scale.setScalar(shrink * pop);
    let n = 0;
    for (let i = 0; i < COINS; i++) {
      const life = (age * 0.8 - (i % 6) * 0.07 - (i / COINS) * 0.2);
      if (life < 0 || (age > LOOT_SEC[lootKind] - 2 && life % 1 < 0.2)) continue;
      const u = life % 1, a = i * 2.4, r = 0.15 + u * (0.6 + (i % 3) * 0.3);
      put(coins, n++, lootAt.x + Math.cos(a) * r, lootAt.y + 0.55 + u * (3.2 + (i % 4) * 0.4) - u * u * 3.6, lootAt.z + Math.sin(a) * r, 0.085 * shrink, t * 6 + i, a, 0.6);
    }
    flush(coins, n);
    for (let i = 0; i < 14; i++) {
      const life = (t * 0.9 + i * 0.618) % 1, a = i * 2.4, r = 0.25 + ((i * 0.382) % 1) * 0.8;
      spark(lootAt.x + Math.cos(a) * r, lootAt.y + 0.4 + life * 1.1, lootAt.z + Math.sin(a) * r, 0.28 * Math.sin(life * Math.PI) * shrink);
    }
  }

  // ── dấu tiếp sức: mũi vàng trên tên, người kế mờ hơn ──
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  {
    const g = canvas.getContext('2d')!;
    g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(14, 18); g.lineTo(50, 18); g.lineTo(32, 46); g.closePath();
    g.lineWidth = 16; g.strokeStyle = '#2a1f3d'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#ffc93a'; g.stroke(); g.fillStyle = '#ffc93a'; g.fill();
  }
  const tex = own(new THREE.CanvasTexture(canvas)); tex.colorSpace = THREE.SRGBColorSpace;
  const marks = [1, 0.45].map((opacity) => {
    const s = add(new THREE.Sprite(own(new THREE.SpriteMaterial({ map: tex, opacity, transparent: true, depthTest: false, fog: false, sizeAttenuation: false, toneMapped: false }))));
    s.renderOrder = 21;
    return s;
  });
  function updateRelay(t: number, j: Extract<Job, { k: 'relay' }>, mates: readonly Mate[], me: number): void {
    const cur = j.ids[j.i], next = j.ids[(j.i + 1) % j.ids.length];
    for (let k = 0; k < 2; k++) {
      const id = k ? next : cur;
      if (id === me || (k === 1 && id === cur)) continue;
      const rig = rigOf(id);
      if (!rig?.visible) continue;
      let sit = false;
      for (let i = 0; i < mates.length; i++) if (mates[i].id === id) sit = mates[i].aboard !== 0;
      const s = marks[k], size = k ? 0.05 : 0.075;
      s.visible = true; s.position.set(rig.x, rig.y + (sit ? 1.45 : 2.05), rig.z);
      // đẩy lên khỏi bảng tên bằng tâm sprite, vì cả hai cỡ cố định trên màn hình
      s.scale.set(size, size, 1); s.center.set(0.5, -0.064 / size - (k ? 0 : (1 + Math.sin(t * 5)) * 0.12));
    }
  }

  // ── nồi canh ──
  const SOUP_Y = 0.54;
  const potLit = litMat();
  const pot = mesh(fuse([
    lit(part('bonfire1', 1.15), 0.2), lit(part('pot', 0.78, 0, 0.2, 0), 0.12),
    lit(paint(new THREE.CircleGeometry(0.31, 24).rotateX(-Math.PI / 2).translate(0, SOUP_Y, 0), 0xe8963a), 0.45),
  ]), potLit.m);
  pot.receiveShadow = true;
  const fishGeo = fuse([
    paint(new THREE.SphereGeometry(1, 10, 8).scale(1, 0.55, 0.5), 0xffffff),
    paint(new THREE.ConeGeometry(0.55, 0.8, 8).rotateZ(-Math.PI / 2).scale(1, 1, 0.3).translate(-1.15, 0, 0), 0xffffff),
    paint(new THREE.SphereGeometry(0.14, 6, 4).translate(0.62, 0.25, 0.36), 0x241a2e),
  ]);
  const catchFish = inst(fishGeo, own(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })), 4);
  catchFish.setColorAt(0, color);
  const flames = inst(new THREE.SphereGeometry(1, 8, 6).scale(0.55, 1, 0.55).translate(0, 0.7, 0), own(new THREE.MeshBasicMaterial({ toneMapped: false })), FLAMES);
  for (let i = 0; i < FLAMES; i++) flames.setColorAt(i, color.setHex(i % 2 ? 0xffc02e : 0xff6a1c));
  let feastLeft = 0;
  function updatePot(dt: number, t: number, s: PotState, now: number): void {
    feastLeft = Math.max(0, feastLeft - dt);
    const x = POT_AT.x, z = POT_AT.z, y = groundAt(x, z), hot = s.cool <= now;
    pot.visible = true;
    pot.position.set(x, y, z);
    potLit.k.value = hot ? 1 : 0.5;
    if (hot && dark > 0.02) { // quầng lửa trên đất quanh bếp
      const k = dark * (0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 6.7));
      for (let i = 0; i < 16; i++) {
        const u = -1 + (i % 4) * 0.5, v = -1 + (i >> 2) * 0.5;
        patch(x, z, 2.3, 2.3, u, v, u + 0.5, v + 0.5, onGround, 0.5 * k, 0.21 * k, 0.035 * k, 0.45);
      }
    }
    const n = Math.min(4, s.kinds.length);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * 0.25, r = n > 1 ? 0.16 : 0;
      put(catchFish, i, x + Math.cos(a) * r, y + SOUP_Y + 0.025 + Math.sin(t * 3 + i * 2) * 0.012, z + Math.sin(a) * r, 0.095, 0.25, -a - Math.PI / 2, 0);
      catchFish.setColorAt(i, color.setHex(hue(s.kinds[i])));
    }
    flush(catchFish, n);
    if (catchFish.instanceColor) catchFish.instanceColor.needsUpdate = true;
    for (let i = 0; i < FLAMES; i++) { // lửa liếm quanh đáy nồi
      const a = (i / FLAMES) * Math.PI * 2 + 0.3, k = 0.8 + 0.2 * Math.sin(t * 11 + i * 2.1) + 0.12 * Math.sin(t * 17 + i);
      put(flames, i, x + Math.cos(a) * 0.37, y + 0.06, z + Math.sin(a) * 0.37, 0.2 * k, -Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2);
    }
    flush(flames, hot ? FLAMES : 0);
    const boom = feastLeft / FEAST_SEC, puffs = hot || feastLeft > 0 ? (feastLeft > 0 ? STEAM : 6) : 0;
    // hơi: càng lên càng phồng và nhạt; ban đêm sẫm lại theo trời
    const tone = 1 - 0.6 * dark;
    for (let i = 0; i < puffs; i++) {
      const life = (t * (feastLeft > 0 ? 0.8 : 0.4) + i * 0.618) % 1, a = i * 2.4, r = 0.06 + life * (0.14 + boom * 0.9);
      const al = (0.75 + 0.1 * boom) * Math.min(1, life * 5) * (1 - life) ** 1.3;
      puff(x + Math.cos(a) * r, y + SOUP_Y + 0.08 + life * (0.9 + boom * 1.6), z + Math.sin(a) * r, 0.1 + life * (0.3 + boom * 0.35), al * tone, al * 0.96 * tone, al * 0.9 * tone, al);
    }
    if (feastLeft > 0) for (let i = 0; i < 30; i++) {
      const u = ((FEAST_SEC - feastLeft) * 0.9 + (i % 5) * 0.11) % 1, a = i * 2.4, r = 0.2 + u * (0.7 + (i % 3) * 0.5);
      spark(x + Math.cos(a) * r, y + 0.7 + Math.sin(u * Math.PI * 0.8) * (0.8 + (i % 4) * 0.25), z + Math.sin(a) * r, 0.3 * (1 - u) * Math.min(1, feastLeft));
    }
  }

  return {
    group, anchor,
    update(dt: number, t: number, s: JobScene): void {
      sparkN = softN = 0;
      time = t; dark = 1 - smooth(-3, 7, ATMOS.sunEl);
      crate.visible = swell.visible = gleam.visible = mound.visible = lootCrate.visible = lootChest.visible = marks[0].visible = marks[1].visible = pot.visible = false;
      clods.visible = coins.visible = catchFish.visible = flames.visible = false;
      crowd = s.mates; eye.copy(s.camera.position); s.camera.getWorldDirection(look);
      const j = s.job;
      if (j?.k === 'crate') updateCrate(dt, t, j);
      else if (j?.k === 'ring') {
        // đang nhử thì ai cũng thấy ánh quanh phao người nhử; còn lại chỉ người được chỉ định thấy
        let x = j.x, z = j.z;
        for (let i = 0; i < s.mates.length; i++) { const m = s.mates[i]; if (m.id === j.by && m.lure) { x = m.lure.x; z = m.lure.z; } }
        if (j.by !== 0 || j.spotter === s.me) updateRing(t, x, z);
      } else if (j?.k === 'chest') updateChest(t, j);
      else if (j?.k === 'relay') updateRelay(t, j, s.mates, s.me);
      if (s.mates.length) updatePot(dt, t, s.pot, s.now);
      updateLoot(dt, t);
      soft.visible = softN > 0;
      softGeo.setDrawRange(0, softN * 6);
      sPos.needsUpdate = sOff.needsUpdate = sUv.needsUpdate = sCol.needsUpdate = true;
      sparks.visible = sparkN > 0;
      sparkGeo.setDrawRange(0, sparkN);
      sparkPos.needsUpdate = sparkSize.needsUpdate = true;
    },
    loot(kind: 'crate' | 'chest', x: number, z: number): void {
      lootKind = kind; lootLeft = LOOT_SEC[kind];
      lootAt.set(x, 0, z);
      if (kind === 'crate') return; // thùng mở ngay chỗ vừa kéo tới, nổi cạnh cầu, xem updateLoot
      // người đào đứng ngay trên rương: đẩy rương ra trước mặt, không thì nó che kín màn hình
      if (Math.hypot(x - eye.x, z - eye.z) < LOOT_NEAR) {
        const yaw = lootYaw();
        lootAt.x = eye.x + Math.sin(yaw) * LOOT_NEAR; lootAt.z = eye.z + Math.cos(yaw) * LOOT_NEAR;
      }
      lootChest.rotation.y = Math.atan2(eye.x - lootAt.x, eye.z - lootAt.z); // miệng rương quay về người xem
      lootAt.y = groundAt(lootAt.x, lootAt.z);
    },
    feast(): void { feastLeft = FEAST_SEC; },
    dispose(): void { for (const o of owned) o.dispose(); group.removeFromParent(); },
  };
}
export type JobsView = ReturnType<typeof createJobsView>;
