// Thuyền gỗ: thân + đồ trên thuyền, mái chèo, đèn bão, vệt bọt, tia nước mũi, dây neo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { vivid } from '@hub/core/render/env.ts';
import type { Assets, Boat, BoatView } from './contracts.ts';
import { bone, merge, paint } from './rig/geo.ts';
import { POI, waveY } from './sim/island.ts';
import { damp, wrap } from '@hub/core/math.ts';

/** mắt người ngồi cao hơn mặt nước (m) */
export const SEAT_EYE = 1.35;
export const DRAFT = 0.24;
/** Chỗ ngồi [x, z] theo thân thuyền (x dương = bên trái người ngồi): người lái, rồi ba người đi nhờ. Ngồi lệch hai bên để không che tầm nhìn người lái. */
const SEATS = [[0, -0.75], [-0.36, 0.95], [0.4, -1.45], [0.36, 0.95]] as const;
/** Ghế theo thứ tự trong phòng của người ngồi và chủ thuyền: mỗi người một ghế, máy nào cũng tính ra như nhau. */
export const seatOf = (order: number, owner: number): readonly [number, number] => SEATS[(order - owner + 4) % 4];
const FLOOR = 0.4, TRAIL = 28, SPRAY = 24;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const WOOD = 0x8a5a36, PALE = 0xb98654, ROPE = 0xd8c08a, IRON = 0x3b3f46;

function box(w: number, h: number, d: number, x: number, y: number, z: number, hex: number): THREE.BufferGeometry {
  // mép bo thật: ghế và đèn ở sát mắt người ngồi
  return paint(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.45).translate(x, y, z), hex);
}
/** hộp bao trong lòng thuyền theo z: nửa bề rộng */
const HALF: [number, number][] = [[-1.75, 0.66], [-1.0, 0.82], [-0.3, 0.9], [0.5, 0.82], [1.1, 0.56], [1.65, 0.14]];

const LX = 0.5, LZ = 1.2; // vị trí đèn bão

/** ván sàn kín, nằm cao hơn mặt nước nên không thấy nước trong lòng thuyền */
function floorGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < HALF.length - 1; i++) {
    const [z0, w0] = HALF[i], [z1, w1] = HALF[i + 1];
    for (let j = 0; j < 4; j++) { // 4 tấm ván dọc, đổi tông xen kẽ
      const a = -1 + j * 0.5, b = a + 0.5, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([a * w0, FLOOR, z0, a * w1, FLOOR, z1, b * w1, FLOOR, z1, a * w0, FLOOR, z0, b * w1, FLOOR, z1, b * w0, FLOOR, z0], 3));
      g.computeVertexNormals();
      parts.push(paint(g, j % 2 ? 0x7c5030 : 0x94633c));
    }
  }
  return merge(parts);
}

function boatMaterial(assets: Assets): THREE.MeshStandardMaterial {
  const mat = assets.solid.clone();
  mat.roughness = 0.55;
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.12;'); };
  mat.customProgramCacheKey = () => 'boat';
  return vivid(mat);
}
function hullParts(assets: Assets): THREE.BufferGeometry[] {
  const rim = (z: number, w: number) => V(w, 0.74, z);
  const prop = assets.prop('boat').clone().toNonIndexed(); prop.deleteAttribute('uv');
  const parts = [prop, floorGeometry(),
    // ghế sau (chỗ người ngồi) và ghế trước
    box(1.75, 0.07, 0.34, 0, 0.6, -0.75, PALE), box(1.5, 0.07, 0.3, 0, 0.6, 0.85, PALE),
    // cột đèn thấp bên mạn trái mũi (x cục bộ dương = trái người ngồi), dưới đường chân trời
    bone(V(LX, 0.45, LZ - 0.2), V(LX, 1.02, LZ - 0.18), 0.028, WOOD), bone(V(LX, 1.02, LZ - 0.18), V(LX, 1.02, LZ), 0.016, IRON),
    // đèn bão: đế, nắp
    box(0.13, 0.03, 0.13, LX, 0.78, LZ, IRON), box(0.15, 0.035, 0.15, LX, 0.955, LZ, IRON), bone(V(LX, 0.97, LZ), V(LX, 1.02, LZ), 0.01, IRON),
    // nẹp mạn
    bone(rim(-1.7, 0.78), rim(-0.4, 1.0), 0.04, PALE), bone(rim(-0.4, 1.0), rim(0.9, 0.82), 0.04, PALE),
    bone(rim(-1.7, -0.78), rim(-0.4, -1.0), 0.04, PALE), bone(rim(-0.4, -1.0), rim(0.9, -0.82), 0.04, PALE),
  ];
  for (const [x, z, y, r] of [[-0.42, 1.2, 0.44, 0.17], [-0.42, 1.2, 0.49, 0.14]]) parts.push(paint(new THREE.TorusGeometry(r, 0.03, 10, 24).rotateX(Math.PI / 2).translate(x, y, z), ROPE));
  for (const sx of [-1, 1]) for (const [dz, len] of [[0, 0.1]]) parts.push(bone(V(sx * 0.98, 0.72, -0.15 + dz), V(sx * 0.98, 0.72 + len, -0.15 + dz), 0.025, IRON));
  return parts;
}
const oarParts = (sx: number) => [bone(V(-sx * 0.42, 0, 0), V(sx * 1.15, 0, 0), 0.028, PALE), box(0.46, 0.035, 0.17, sx * 1.36, 0, 0, WOOD)];

/** thuyền của người chơi khác: cùng thân, chèo gác dọc mạn, gộp một mesh. Gốc như thân thuyền: đặt y = waveY - DRAFT */
export function createBoatShell(assets: Assets): THREE.Mesh {
  const oars = [-1, 1].flatMap((sx) => oarParts(sx).map((g) => g.applyMatrix4(new THREE.Matrix4().compose(V(sx * 0.98, 0.8, -0.15), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sx * 1.45, sx * 0.02, 'YZX')), V(1, 1, 1)))));
  return new THREE.Mesh(merge([...hullParts(assets), ...oars]), boatMaterial(assets));
}

export function createBoatView(assets: Assets): BoatView {
  const group = new THREE.Group(), hull = new THREE.Group();
  group.add(hull);
  const mat = boatMaterial(assets);

  const body = new THREE.Mesh(merge(hullParts(assets)), mat); hull.add(body);

  // kính đèn + quầng sáng
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.15, 16), new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false }));
  glass.position.set(LX, 0.865, LZ); hull.add(glass);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 p; void main(){ p = position.xy * 2.0; vec4 c = modelViewMatrix * vec4(0.0,0.0,0.0,1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
    fragmentShader: `varying vec2 p; void main(){ float a = pow(max(0.0, 1.0 - length(p)), 2.0); gl_FragColor = vec4(vec3(1.0,0.66,0.28) * a * 0.45, 1.0); }`,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), haloMat); halo.position.copy(glass.position); halo.renderOrder = 3; hull.add(halo);

  // mái chèo: cán + bản chèo, xoay quanh cọc chèo
  const oars = [-1, 1].map((sx) => {
    const g = merge(oarParts(sx));
    const o = new THREE.Mesh(g, mat); o.position.set(sx * 0.98, 0.8, -0.15); o.rotation.order = 'YZX'; hull.add(o); return o;
  });

  // dây neo buộc vào cầu khi để không
  const rope = new THREE.Mesh(merge([bone(V(0, 0, 0), V(0, 1, 0), 0.02, ROPE)]), mat); rope.visible = false; group.add(rope);

  // ── vệt bọt: dải theo đường đã đi, loe dần và mờ dần ──
  const hist = Array.from({ length: TRAIL }, () => ({ x: 0, z: 0, dx: 0, dz: 1, age: 9, v: 0 }));
  const wPos = new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3), wA = new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 2), 2);
  const wGeo = new THREE.BufferGeometry(), idx: number[] = [];
  for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  wGeo.setAttribute('position', wPos); wGeo.setAttribute('info', wA); wGeo.setIndex(idx);
  const wake = new THREE.Mesh(wGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 info; varying vec2 v; varying vec3 w; void main(){ v = info; w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 v; varying vec3 w; void main(){
      float side = abs(v.x);
      float edge = smoothstep(0.45, 0.8, side) * (1.0 - smoothstep(0.85, 1.0, side));
      float churn = (1.0 - smoothstep(0.1, 0.55, side)) * 0.55;
      float n = 0.6 + 0.4 * sin(w.x * 9.0 + sin(w.z * 7.0) * 2.0) * sin(w.z * 8.0);
      gl_FragColor = vec4(0.93, 0.99, 1.0, max(edge, churn * n) * v.y); }`,
  }));
  wake.frustumCulled = false; wake.renderOrder = 2; group.add(wake);
  let head = 0, since = 0;

  // ── tia nước mũi ──
  const spray = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xeafaff, transparent: true, opacity: 0.85 }), SPRAY);
  spray.frustumCulled = false; group.add(spray);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(0, 0, 0), sc = V(0, 0, 0), a = V(0, 0, 0), up = V(0, 1, 0);
  let prevH: number | null = null, turn = 0, row = 0;

  function update(dt: number, t: number, b: Boat | null, aboard: boolean, throttle: number): void {
    dt = THREE.MathUtils.clamp(dt, 0, 0.05);
    group.visible = !!b;
    if (!b) { prevH = null; for (const h of hist) h.age = 9; return; }
    const fx = Math.sin(b.heading), fz = -Math.cos(b.heading), speed = Math.abs(b.speed);
    const dh = prevH === null || dt === 0 ? 0 : wrap(b.heading - prevH) / dt;
    prevH = b.heading; turn += (THREE.MathUtils.clamp(dh, -2, 2) - turn) * damp(4, dt);
    // nhấp nhô theo sóng ở mũi, đuôi và hai mạn
    const f = waveY(b.x + fx * 1.8, b.z + fz * 1.8, t), k = waveY(b.x - fx * 1.8, b.z - fz * 1.8, t);
    const l = waveY(b.x + fz * 0.9, b.z - fx * 0.9, t), r = waveY(b.x - fz * 0.9, b.z + fx * 0.9, t);
    hull.position.set(b.x, waveY(b.x, b.z, t) - DRAFT, b.z);
    const roll = THREE.MathUtils.clamp(turn * speed * 0.045, -0.16, 0.16) + (l - r) * 0.3;
    hull.rotation.set((k - f) / 3.6 - Math.min(speed, 5) * 0.008, Math.PI - b.heading, roll, 'YXZ');

    // chèo: khi có ga thì khua, không thì gác dọc mạn
    const rowing = aboard && Math.abs(throttle) > 0.05;
    row += dt * (rowing ? 3.6 * Math.sign(throttle) : 0);
    for (let i = 0; i < 2; i++) {
      const sx = i ? 1 : -1, o = oars[i], ease = damp(6, dt);
      const swing = rowing ? Math.sin(row) * 0.45 : sx * 1.45, dip = rowing ? -0.22 - Math.max(0, Math.cos(row)) * 0.3 : 0.02;
      o.rotation.y += ((rowing ? sx * swing : swing) - o.rotation.y) * ease;
      o.rotation.z += (sx * dip - o.rotation.z) * ease;
    }

    const moored = !aboard && Math.hypot(b.x - POI.boat.x, b.z - POI.boat.z) < 1.5;
    rope.visible = moored;
    if (moored) {
      hull.updateMatrix();
      a.set(0, 0.8, 1.85).applyMatrix4(hull.matrix);
      p.set(1.3, 1.05, a.z).sub(a); // cọc ở mép cầu
      rope.position.copy(a); rope.scale.set(1, p.length(), 1); rope.quaternion.setFromUnitVectors(up, p.normalize());
    }

    // vệt bọt
    for (const h of hist) h.age += dt;
    since += dt;
    const sx = b.x - fx * 1.9 * Math.sign(b.speed || 1), sz = b.z - fz * 1.9 * Math.sign(b.speed || 1);
    if (since > 0.1) { since = 0; head = (head + 1) % TRAIL; hist[head].age = 0; }
    const h0 = hist[head];
    if (h0.age < 0.12) { h0.x = sx; h0.z = sz; h0.dx = fx; h0.dz = fz; h0.v = speed; h0.age = 0; }
    for (let i = 0; i < TRAIL; i++) {
      const h = hist[(head - i + TRAIL) % TRAIL], half = 0.55 + h.age * 0.75, y = waveY(h.x, h.z, t) + 0.025;
      const fade = Math.min(1, h.v / 2.5) * Math.max(0, 1 - h.age / 2.7) * 0.8;
      for (let j = 0; j < 2; j++) {
        const s = j ? 1 : -1;
        wPos.setXYZ(i * 2 + j, h.x - h.dz * half * s, y, h.z + h.dx * half * s); wA.setXY(i * 2 + j, s, fade);
      }
    }
    wPos.needsUpdate = wA.needsUpdate = true;

    // tia nước hai bên mũi, mạnh theo tốc độ
    const power = THREE.MathUtils.clamp((b.speed - 1) / 3.5, 0, 1);
    spray.visible = power > 0;
    for (let i = 0; i < SPRAY; i++) {
      const life = (t * 1.7 + i * 0.618) % 1, s = i % 2 ? 1 : -1, out = 0.6 + life * (0.7 + (i % 5) * 0.16), back = life * 0.9;
      const x = b.x + fx * (1.75 - back) - fz * s * out, z = b.z + fz * (1.75 - back) + fx * s * out;
      m4.compose(p.set(x, waveY(x, z, t) + Math.sin(life * Math.PI) * power * (0.55 + (i % 3) * 0.2), z), q.identity(), sc.setScalar((0.018 + (i % 4) * 0.008) * power * (1 - life * 0.6)));
      spray.setMatrixAt(i, m4);
    }
    spray.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
