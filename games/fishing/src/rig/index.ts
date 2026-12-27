// Tay, cần, guồng (gắn camera) + dây, phao, mồi (thế giới).
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import type { Assets, BaitId, RigState, RigView, RodId } from '../contracts.ts';
import { waveY } from '../sim/island.ts';
import { RODS } from '../sim/data.ts';
import { bone, merge, paint } from './geo.ts';
import { armGeometry, crankHand, gripHand, WRIST_L, WRIST_R } from './hands.ts';
import { dockEdge, FishLine, SEG } from './line.ts';
import { bobberGeometry, shrimpGeometry } from './tackle.ts';
import { damp } from '@hub/core/math.ts';
import { vivid } from '@hub/core/render/env.ts';

const ROD_MODEL: Record<RodId, string> = { bamboo: 'rod1', willow: 'rod4', carbon: 'rod2', captain: 'rod3', abyss: 'rod5' };
const GRIPS: Record<RodId, number> = { bamboo: 0xd9b77c, willow: 0x8fae5a, carbon: 0x45b0c4, captain: 0xe8b64c, abyss: 0x7a5cd0 };
/** tâm thân cần trong model gốc (model hơi cong): x, z theo y = 0.1, 0.3, …, 2.1 */
const AXIS: Record<RodId, [number, number[]]> = {
  bamboo: [0.042, [0.052, 0.047, 0.043, 0.041, 0.015, 0.012, 0.031, -0.01, 0.008, -0.04, -0.048]],
  carbon: [0.027, [0.02, 0.016, 0.016, 0.016, 0.016, 0.016, 0.016, 0.016, 0.016, 0.016, 0.025]],
  captain: [0.029, [0.025, 0.022, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.015, 0.025]],
  willow: [0, [0.047, 0.042, 0.04, 0.048, 0.055, 0.06, 0.01, -0.03, -0.025, -0.038, -0.038]],
  abyss: [0.029, [0.042, 0.036, 0.028, 0.02, 0.016, 0.016, 0.016, 0.016, 0.016, 0.016, 0.028]],
};
const DROPS = 24, HANG = 0.3, BAIT_SIZE = 0.65; // mồi dài ~7 cm
const LEN = 1.6, BUTT = 0.14, REEL = 0.31; // m dọc cần; gốc nhóm cần = điểm tay phải nắm
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const GRIP = V(0.505, -0.445, -0.95), DIR = V(-0.055, 0.73, -0.68).normalize(); // đầu cần rơi vào ~(60%, 22%) màn 16:9
const CRANK = V(-0.075, REEL - BUTT, -0.075), KNOB_R = 0.043, LIFT = 0.5;

/** lò xo tắt dần, tích phân bước nhỏ để ổn định */
class Spring {
  x = 0; v = 0;
  private k: number; private d: number;
  constructor(k: number, d: number) { this.k = k; this.d = d; }
  step(target: number, dt: number): number {
    const n = Math.ceil(dt / 0.008), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; }
    return this.x;
  }
}

export function createRig(assets: Assets): RigView {
  const root = new THREE.Group(), world = new THREE.Group();
  root.scale.setScalar(0.5); // thu nhỏ quanh mắt: hình trên màn không đổi, khỏi đâm vào sàn
  // tự sáng nhẹ theo màu đỉnh: tay, cần, phao vẫn thấy được ban đêm
  const lit = (glow: number) => {
    const m = assets.solid.clone();
    m.roughness = 0.55;
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${glow.toFixed(2)};`); };
    m.customProgramCacheKey = () => `rig-${glow}`;
    return vivid(m); // clone() không chép độ tươi của assets.solid
  };
  const skin = lit(0.14), neon = lit(1.1);
  const mesh = (g: THREE.BufferGeometry, parent: THREE.Object3D) => {
    const m = new THREE.Mesh(g, skin); m.frustumCulled = false; parent.add(m); return m;
  };

  // ── cần ──
  const rod = new THREE.Group(); root.add(rod);
  const rodMesh = mesh(new THREE.BufferGeometry(), rod);
  const shapes = new Map<RodId, { geo: THREE.BufferGeometry; rest: Float32Array }>();
  let rest: Float32Array, reelSpeed = RODS.bamboo.reel;
  function setRod(id: RodId): void {
    reelSpeed = RODS[id].reel;
    let s = shapes.get(id);
    if (!s) {
      const geo = assets.prop(ROD_MODEL[id]).clone();
      // đưa trục thân cần về x=z=0, chia nhỏ theo chiều dài sẵn có
      const [cx, cz] = AXIS[id], pa = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        const y = pa.getY(i), j = Math.min(cz.length - 2, Math.max(0, Math.floor((y - 0.1) / 0.2))), k = THREE.MathUtils.clamp((y - 0.1) / 0.2 - j, 0, 1);
        // bỏ guồng có sẵn trong model (đã có guồng quay riêng)
        if (y < 0.75 && Math.hypot(pa.getX(i) - cx, pa.getZ(i) - (cz[j] + (cz[j + 1] - cz[j]) * k)) > 0.033) { pa.setXYZ(i, 0, y, 0); continue; }
        pa.setX(i, pa.getX(i) - cx); pa.setZ(i, pa.getZ(i) - (cz[j] + (cz[j + 1] - cz[j]) * k));
      }
      geo.scale(0.8, LEN / 2.2, 0.8); geo.translate(0, -BUTT, 0);
      // cán bọc to để tay nắm khít
      const cork = new THREE.CylinderGeometry(0.027, 0.031, 0.25, 16); cork.translate(0, -BUTT + 0.14, 0);
      const cap = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16); cap.translate(0, -BUTT + 0.008, 0);
      const ring = new THREE.CylinderGeometry(0.031, 0.031, 0.018, 16); ring.translate(0, -BUTT + 0.27, 0);
      const tip = new THREE.IcosahedronGeometry(0.009, 2); tip.translate(0, LEN - BUTT, 0);
      const col = GRIPS[id];
      const src = new TessellateModifier(0.13, 5).modify(geo.toNonIndexed()); // thân cần gốc là vài tam giác rất dài, phải chia nhỏ mới uốn được
      const all = merge([src, paint(cork, col), paint(cap, 0x3b2a22), paint(ring, col), paint(tip, 0xe8614f)]);
      s = { geo: all, rest: new Float32Array(all.getAttribute('position').array) };
      shapes.set(id, s);
    }
    rodMesh.geometry = s.geo; rest = s.rest;
  }
  const bend = V(0, 0, 0), aim = V(0, 0, -1), rel = V(0, 0, 0), STRAIGHT = V(0, 0, -1), tipLocal = V(0, 0, 0);
  const TOP = LEN - BUTT;
  /** độ võng tại độ cao y (hệ cần) */
  const curve = (y: number) => { const s = Math.max(0, (y - 0.12) / (TOP - 0.12)); return s * s * (0.35 + 0.65 * s); };
  function applyBend(): void {
    const p = rodMesh.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array;
    const short = (bend.x * bend.x + bend.z * bend.z) / TOP * 0.6;
    for (let i = 0; i < a.length; i += 3) {
      const f = curve(rest[i + 1]);
      a[i] = rest[i] + bend.x * f; a[i + 1] = rest[i + 1] - short * f; a[i + 2] = rest[i + 2] + bend.z * f;
    }
    p.needsUpdate = true;
    tipLocal.set(bend.x, TOP - short, bend.z);
  }

  // ── guồng ──
  const reelParts: THREE.BufferGeometry[] = [];
  const disc = (r: number, w: number, x: number, hex: number) => {
    const g = new THREE.CylinderGeometry(r, r, w, 20); g.rotateZ(Math.PI / 2); g.translate(x, 0, 0); reelParts.push(paint(g, hex));
  };
  disc(0.056, 0.016, -0.025, 0x3d4652); disc(0.04, 0.05, 0, 0xf6e7c6); disc(0.056, 0.016, 0.027, 0x3d4652); disc(0.018, 0.012, -0.04, 0xe8b64c);
  // khía vàng trên mặt trống để thấy trống quay
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, g = new THREE.SphereGeometry(0.008, 10, 6); g.translate(-0.033, Math.cos(a) * 0.038, Math.sin(a) * 0.038); reelParts.push(paint(g, 0xe8b64c)); }
  const spool = mesh(merge(reelParts), rod); spool.position.set(0, REEL - BUTT, -0.075);
  mesh(bone(V(0, REEL - BUTT, -0.07), V(0, REEL - BUTT, -0.012), 0.012, 0x3d4652), rod);
  const crank = mesh(merge([bone(V(0.04, 0, 0), V(0, 0, 0), 0.009, 0xc9ced6), bone(V(0, 0, 0), V(0, KNOB_R, 0), 0.008, 0xc9ced6), bone(V(0, KNOB_R, 0), V(-0.06, KNOB_R, 0), 0.02, 0xe8614f)]), rod);
  crank.position.copy(CRANK);

  // ── tay ──
  const handR = mesh(gripHand(), root), handL = mesh(crankHand(), root);
  const armG = armGeometry(), armR = mesh(armG, root), armL = mesh(armG, root);
  handR.scale.setScalar(1.12); handL.scale.setScalar(1.12);
  const ELBOW_R = V(0.92, -0.69, -0.71), ELBOW_L = V(-0.02, -0.92, -0.7);
  const Q_R = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -0.15);
  const wrist = V(0, 0, 0), UP = V(0, 1, 0), tmp = V(0, 0, 0);
  function placeArm(arm: THREE.Mesh, hand: THREE.Mesh, at: THREE.Vector3, elbow: THREE.Vector3): void {
    wrist.copy(at).multiply(hand.scale).applyQuaternion(hand.quaternion).add(hand.position);
    arm.position.copy(wrist);
    arm.quaternion.setFromUnitVectors(UP, tmp.copy(elbow).sub(wrist).normalize());
  }
  // hệ cần: Y dọc cần, Z hướng lên-về sau, X sang phải
  const zAxis = V(0, DIR.z * -1, DIR.y).normalize(), xAxis = V(0, 0, 0).crossVectors(DIR, zAxis).normalize();
  zAxis.crossVectors(xAxis, DIR);
  const BASE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, DIR, zAxis));

  // ── dây, phao, mồi ──
  const line = new FishLine(); world.add(line.mesh);
  const bobber = mesh(bobberGeometry(), world);
  function hangLure(name: string) { return assets.prop(name).clone().rotateZ(Math.PI / 2).translate(0, -0.06, 0); }
  const baitGeo: Record<BaitId, THREE.BufferGeometry> = {
    worm: assets.prop('worm').clone().translate(0, -0.1, 0),
    shrimp: shrimpGeometry().scale(1.25, 1.25, 1.25),
    lure: hangLure('lure1'), spinner: hangLure('lure2'), glow: hangLure('lure3'),
  };
  const bait = mesh(baitGeo.worm, world);
  function setBait(id: BaitId): void { bait.geometry = baitGeo[id]; bait.material = id === 'glow' ? neon : skin; }

  // ── trạng thái ──
  const rx = new Spring(120, 12), ry = new Spring(90, 14), drop = new Spring(70, 13), bendS = new Spring(160, 16);
  const swayX = new Spring(80, 11), swayY = new Spring(80, 11);
  const tip = V(0, 0, 0), camQ = new THREE.Quaternion(), prevQ = new THREE.Quaternion(), dq = new THREE.Quaternion(), e = new THREE.Euler();
  const hang = V(0, 0, 0), prev = V(0, 0, 0), end = V(0, 0, 0), side = V(0, 0, 0);
  // đầu cần có quán tính khi quay camera
  const whipX = new Spring(150, 6), whipY = new Spring(150, 6);
  // giọt nước bắn dọc dây khi cá kéo
  const drops = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.85, depthWrite: false }), DROPS);
  drops.frustumCulled = false; drops.visible = false; drops.renderOrder = 3; world.add(drops);
  const m4 = new THREE.Matrix4(), noQ = new THREE.Quaternion(), dp = V(0, 0, 0), ds = V(0, 0, 0), across = V(0, 0, 0);
  let back: { t: number; skim: number; from: THREE.Vector3 } | null = null, wasOut = false;
  const last = V(0, 0, 0), lift = V(0, 0, 0);
  let lastDist = -1, payout = 0, flight = 0, grip = 0;
  const CREAM = new THREE.Color(0xf6ecd0), YELLOW = new THREE.Color(0xffd23a), RED = new THREE.Color(0xff3b30);
  let crankA = 0, crankV = 0, spoolA = 0, pull = 0, walkPh = 0, first = true, boatV = 0;
  const camP = V(0, 0, 0), prevP = V(0, 0, 0);

  // đứt dây: đầu cụt văng từ chỗ cá về, quất vài nhịp rồi rũ xuống; cá nhả mồi: phao nảy
  const SNAP = 1.4, FLY = 0.4, STUB = 0.55;
  let snapT = -1, popT = -1;
  const cut = V(0, 0, 0), free = V(0, 0, 0), up2 = V(0, 0, 0);
  function whipLine(t: number): void {
    const k = Math.min(1, snapT / FLY), back = 1 - (1 - k) ** 3, late = Math.max(0, snapT - FLY), sway = Math.exp(-2.4 * late);
    free.set(tip.x + Math.sin(late * 8) * 0.3 * sway, tip.y - STUB + 0.06 * sway, tip.z + Math.sin(late * 6 + 1) * 0.16 * sway);
    free.lerpVectors(cut, free, back); free.y += Math.sin(Math.PI * k) * 1.1;
    side.copy(free).sub(tip).cross(UP).normalize();
    up2.copy(free).sub(tip).cross(side).normalize();
    // xoăn: sóng chạy dọc dây, mạnh ở đầu tự do, tắt dần
    const amp = Math.min(0.45, tip.distanceTo(free) * 0.09 + 0.09) * Math.exp(-2.6 * snapT) * Math.min(1, snapT * 14);
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, p = line.points[i].lerpVectors(tip, free, u), a = u * 10 - snapT * 24;
      p.addScaledVector(side, Math.sin(a) * amp * u).addScaledVector(up2, Math.cos(a) * amp * u * 0.8);
      p.y -= u * (1 - u) * 0.22 * back;
    }
    line.bent = false; line.color.copy(CREAM); line.commit();
    bobber.visible = bait.visible = drops.visible = false; line.mesh.visible = true;
    // mồi mới treo đúng chỗ đầu cụt đang đu, khỏi giật
    hang.copy(free).sub(tip).setLength(HANG).add(tip); prev.copy(hang);
  }

  function update(dt: number, t: number, s: RigState): void {
    dt = THREE.MathUtils.clamp(dt, 0, 0.05);
    const shown = s.phase !== 'title' && s.phase !== 'map';
    root.visible = world.visible = shown;
    if (!shown) { first = true; return; }
    const cam = root.parent;
    if (cam) {
      cam.updateWorldMatrix(true, false); cam.getWorldQuaternion(camQ);
      if (first) prevQ.copy(camQ);
      e.setFromQuaternion(dq.copy(prevQ).invert().multiply(camQ), 'YXZ'); prevQ.copy(camQ);
      // trễ nhẹ khi quay đầu
      const ey = THREE.MathUtils.clamp(e.y, -0.2, 0.2), ex = THREE.MathUtils.clamp(e.x, -0.2, 0.2);
      swayX.v += ey * -2.2; swayY.v += ex * -2.2;
      whipX.v += ey * 1.6; whipY.v += ex * -1.6;
    }
    // vừa thu dây: phao lướt trên mặt nước về gần rồi nhấc lên đầu cần (chỉ là hình, luật chơi đã sang 'walk')
    if (s.lure) { last.copy(s.lure); wasOut = s.phase === 'wait'; back = null; }
    else if (wasOut) { wasOut = false; const d = Math.hypot(last.x - tip.x, last.z - tip.z); if (s.phase === 'walk' && d > 1) back = { t: 0, skim: THREE.MathUtils.clamp(d / 14, 0.25, 1.2), from: last.clone() }; }
    if (back && (s.phase !== 'walk' || s.helping || (back.t += dt) > back.skim + LIFT)) back = null;
    const sx = swayX.step(0, dt), sy = swayY.step(0, dt);
    // ngồi thuyền: không lắc theo bước chân; tốc độ thuyền đo từ camera
    const walk = s.aboard ? 0 : s.walk;
    if (cam) {
      camP.setFromMatrixPosition(cam.matrixWorld);
      if (first) prevP.copy(camP);
      const v = dt > 0 ? Math.hypot(camP.x - prevP.x, camP.z - prevP.z) / dt : boatV;
      boatV += ((s.aboard && v < 30 ? v : 0) - boatV) * damp(6, dt); prevP.copy(camP);
    }
    const stow = s.aboard && (s.phase === 'walk' || s.phase === 'sail') && boatV > 0.6;
    walkPh += dt * walk * 3.6;
    const w = Math.min(1, walk / 3.2), breath = Math.sin(t * 1.7) * 0.004;
    const c = s.phase === 'charge' ? s.charge : 0, caught = stow || s.phase === 'caught' || s.phase === 'shop' || s.phase === 'chart' || s.phase === 'book' || s.phase === 'sail';
    const fighting = s.phase === 'fight', tension = fighting ? s.tension : 0;
    // vùng đỏ (> 0.72): cần run, tay siết
    const red = THREE.MathUtils.clamp((tension - 0.72) / 0.28, 0, 1);
    const shake = red * (Math.sin(t * 61) + Math.sin(t * 43)) * 0.006;
    grip += (red - grip) * damp(12, dt);
    const steer = THREE.MathUtils.clamp(s.steer, -1, 1);
    // đang cuốn thì nhịp cần lên xuống nhè nhẹ theo sức kéo
    pull += ((fighting && s.reeling ? 1 : 0) - pull) * damp(5, dt);
    const pitch = rx.step(c * 0.95 + tension * 0.1 + pull * (0.03 + 0.045 * Math.sin(t * 2.4)) - (s.lower ? 0.38 : 0) - (caught ? 0.9 : 0), dt);
    const yaw = ry.step(-steer * 0.14 - c * 0.4, dt);
    const dy = drop.step(caught ? -1.2 : 0, dt);
    rod.position.set(GRIP.x + c * 0.07 + Math.cos(walkPh * 0.5) * 0.012 * w - sx * 0.3 + steer * 0.03,
      GRIP.y + dy + c * 0.02 + breath + Math.abs(Math.sin(walkPh * 0.5)) * 0.016 * w + sy * 0.3, GRIP.z + c * 0.04);
    e.set(pitch + sy + shake, yaw + sx, -c * 0.55 - steer * 0.08, 'YXZ');
    rod.quaternion.setFromEuler(e).multiply(BASE);

    if (fighting && s.lure && cam) {
      const d = camP.distanceTo(s.lure), v = lastDist < 0 || dt <= 0 ? 0 : THREE.MathUtils.clamp((d - lastDist) / dt, -8, 8);
      payout += (v - payout) * damp(8, dt); lastDist = d;
    } else { lastDist = -1; payout = 0; }
    // tay quay có quán tính; cá rút dây thì trống xả còn tay quay đứng yên như cần thật
    const running = fighting && payout > 0.25;
    crankV += ((running ? 0 : back ? 13 : s.reeling ? Math.min(13, reelSpeed * 6) * (1 - 0.35 * tension) : 0) - crankV) * damp(running ? 14 : 7, dt);
    crankA += crankV * dt; spoolA += (crankV * 1.4 - (running ? Math.min(30, 4 + payout * 9) : 0)) * dt;
    spool.rotation.x = spoolA;
    crank.rotation.x = crankA;
    handR.position.set(0, 0, 0).applyQuaternion(rod.quaternion).add(rod.position);
    handR.quaternion.copy(rod.quaternion).multiply(Q_R);
    handL.position.set(CRANK.x - 0.035, CRANK.y + Math.cos(crankA) * KNOB_R, CRANK.z + Math.sin(crankA) * KNOB_R)
      .applyQuaternion(rod.quaternion).add(rod.position);
    // cổ tay đưa theo vòng quay chứ không cứng đờ
    handL.quaternion.copy(rod.quaternion).multiply(dq.setFromEuler(e.set(Math.sin(crankA) * 0.2, Math.sin(crankA) * 0.07, Math.cos(crankA) * 0.1)));
    const squeeze = 1.12 * (1 - 0.07 * grip);
    handR.scale.set(squeeze, 1.12, squeeze); handL.scale.set(squeeze, 1.12, squeeze);
    handR.position.y += shake * 0.4; handL.position.y += shake * 0.4;
    placeArm(armR, handR, WRIST_R, ELBOW_R); placeArm(armL, handL, WRIST_L, ELBOW_L);
    root.updateWorldMatrix(true, true);

    // độ cong: hướng về phía đầu kia của dây (phao, hay trùm, thùng, cá của bạn), chiếu vuông góc trục cần
    const load = s.pulled ? s.pulled.tension : fighting && s.lure ? tension : -1;
    const amount = bendS.step(load >= 0 ? 0.05 + load * 0.3 + load * load * 0.4 : s.lure ? 0.015 : 0.01, dt);
    const at = s.pulled ? s.pulled.at : s.lure ? (line.bent ? line.touch : s.lure) : null; // vướng mép cầu thì cần cong về chỗ dây tì
    if (at) { rod.worldToLocal(rel.copy(at)).setY(0); if (rel.lengthSq() < 1e-4) aim.copy(STRAIGHT); else aim.copy(rel).normalize(); }
    else aim.lerp(STRAIGHT, damp(6, dt)).normalize(); // hết dây: xoay dần về thẳng trước, khỏi nảy sang bên
    bend.copy(aim).multiplyScalar(amount);
    bend.x += shake * 1.5 + THREE.MathUtils.clamp(whipX.step(0, dt), -0.12, 0.12);
    bend.z += THREE.MathUtils.clamp(whipY.step(0, dt), -0.12, 0.12);
    applyBend();
    rod.localToWorld(tip.copy(tipLocal));

    // mồi treo: con lắc verlet dài HANG
    if (first) { hang.copy(tip); hang.y -= HANG; prev.copy(hang); }
    side.copy(hang);
    hang.addScaledVector(tmp.copy(hang).sub(prev), Math.exp(-1.2 * dt)); hang.y -= 9.8 * dt * dt; prev.copy(side);
    hang.sub(tip).setLength(HANG).add(tip);
    first = false;

    let lure = s.lure;
    if (back) {
      const b = back, dx = tip.x - b.from.x, dz = tip.z - b.from.z, d = Math.hypot(dx, dz);
      // nhấc khỏi nước khi còn cách đầu cần một đoạn, và luôn ở ngoài mép cầu
      const near = Math.min(d, Math.max(1.3, (dockEdge(tip, b.from, lift) ? Math.hypot(lift.x - tip.x, lift.z - tip.z) : 0) + 0.6));
      const k = Math.min(1, b.t / b.skim), go = (1 - near / d) * k * k * (3 - 2 * k);
      last.set(b.from.x + dx * go, 0, b.from.z + dz * go); last.y = waveY(last.x, last.z, t);
      const u = Math.max(0, b.t - b.skim) / LIFT; // lên nhanh trước, vào sau, nên không quệt mép gỗ
      if (u > 0) last.set(last.x + (hang.x - last.x) * u * u, last.y + (hang.y - last.y) * (1 - (1 - u) ** 3), last.z + (hang.z - last.z) * u * u);
      lure = last;
    }
    // người chơi quăng lại (hay làm việc khác) thì bỏ diễn ngay
    if (snapT >= 0 && (s.lure || s.helping || (s.phase !== 'walk' && s.phase !== 'pause') || (snapT += dt) > SNAP)) snapT = -1;
    if (popT >= 0 && (!s.lure || (popT += dt) > 1.4)) popT = -1;
    const air = !!lure && lure.y > 0.25;
    if (lure) {
      const dip = THREE.MathUtils.clamp(s.dip, 0, 1);
      // khi kéo cá, lure nằm dưới nước: phao trượt trên mặt
      bobber.position.set(lure.x, (fighting ? Math.max(lure.y, waveY(lure.x, lure.z, t) - 0.04) : lure.y) - dip * 0.2, lure.z);
      bobber.scale.setScalar(THREE.MathUtils.clamp(tip.distanceTo(lure) / 7, 0.3, 1.9) * (back ? 1 - Math.max(0, back.t - back.skim) / LIFT * 0.99 : 1));
      bobber.rotation.set(Math.sin(t * 2.3) * 0.08 + dip * 0.5, 0, Math.sin(t * 1.9) * 0.08);
      if (popT >= 0) {
        // vọt khỏi mặt nước một đoạn (xa thì cao hơn cho còn thấy), rồi nhấp nhô lắc lư đứng lại
        const h = THREE.MathUtils.clamp(tip.distanceTo(lure) * 0.035, 0.22, 0.6), u = popT / 0.42;
        bobber.position.y += u < 1 ? h * Math.sin(Math.PI * u) : Math.sin((popT - 0.42) * 17) * h * 0.22 * Math.exp(-(popT - 0.42) * 4);
        bobber.rotation.z += Math.sin(popT * 15) * 0.75 * Math.exp(-popT * 2.8);
      }
      end.copy(bobber.position); if (!air) end.y += 0.19 * bobber.scale.y;
      bait.position.copy(lure); bait.position.y -= 0.14 * bobber.scale.y; bait.scale.setScalar(BAIT_SIZE); bait.quaternion.identity();
      if (!back) { hang.copy(tip); hang.y -= HANG; prev.copy(hang); }
    } else {
      end.copy(hang);
      bait.position.copy(hang); bait.scale.setScalar(BAIT_SIZE);
      bait.quaternion.setFromUnitVectors(UP, tmp.copy(tip).sub(hang).normalize());
    }
    bobber.visible = !!lure;
    // kéo trùm, thùng hay kéo cùng bạn: dây do coop/view vẽ từ đầu cần, không treo thêm mồi với dây chờ
    const hooked = s.helping || (fighting && !s.lure);
    bait.visible = !hooked && (!lure || air) && !caught && c < 0.15;
    line.mesh.visible = !hooked && !caught && (!!lure || c < 0.15);

    if (snapT >= 0) return whipLine(t);
    const dist = tip.distanceTo(end), slack = 1 - THREE.MathUtils.clamp(fighting ? tension * 1.4 : air ? 0.8 : 0.15, 0, 1);
    const sag = lure ? slack * slack * Math.min(1.4, dist * 0.07) : 0;
    side.copy(end).sub(tip).cross(UP).normalize();
    const vib = tension > 0.7 ? (tension - 0.7) * 0.16 : 0;
    // dây uốn sóng khi đang bay, tắt dần
    flight = s.phase === 'flight' ? flight + dt : 0;
    const wave = s.phase === 'flight' ? Math.min(0.3, dist * 0.05) * Math.exp(-2.2 * flight) : 0;
    line.lay(tip, end, sag);
    for (let i = 0; i <= SEG; i++) {
      const k = i / SEG, p = line.points[i];
      if (i > 0 && i < SEG && end.y >= 0) p.y = Math.max(p.y, end.y - 0.02); // dây chùng không võng xuống dưới phao
      p.addScaledVector(side, vib * (Math.sin(k * Math.PI * 3) * Math.sin(t * 90) + 0.5 * Math.sin(k * Math.PI * 7) * Math.sin(t * 131)));
      if (wave) { const env = Math.sin(k * Math.PI), a = k * 16 - t * 24; p.addScaledVector(side, Math.sin(a) * wave * env); p.y += Math.cos(a) * wave * env * 0.7; }
    }
    line.commit();
    drops.visible = fighting && tension > 0.5 && line.mesh.visible;
    if (drops.visible) {
      across.copy(side);
      for (let i = 0; i < DROPS; i++) {
        const life = (t * 2.1 + i * 0.618) % 1, k = 0.2 + ((i * 0.381) % 1) * 0.78, out = (i % 2 ? 1 : -1) * (0.15 + (i % 5) * 0.09);
        dp.copy(line.points[Math.round(k * SEG)]).addScaledVector(across, out * life);
        dp.y += life * (0.5 + (i % 3) * 0.25) - life * life * 1.3;
        // cỡ theo khoảng cách để xa vẫn thấy
        const size = (0.0022 + (i % 3) * 0.001) * Math.max(0.7, camP.distanceTo(dp)) * (1 - life) * Math.min(1, (tension - 0.5) * 3);
        drops.setMatrixAt(i, m4.compose(dp, noQ, ds.set(size, size * 1.8, size)));
      }
      drops.instanceMatrix.needsUpdate = true;
    }
    if (tension < 0.55) line.color.lerpColors(CREAM, YELLOW, THREE.MathUtils.clamp((tension - 0.25) / 0.3, 0, 1));
    else line.color.lerpColors(YELLOW, RED, THREE.MathUtils.clamp((tension - 0.55) / 0.3, 0, 1));
  }

  setRod('bamboo');
  return {
    root, world, tip, setRod, setBait, update,
    swing() { rx.v -= 13; whipY.v += 2.2; },
    snap() {
      snapT = 0; cut.copy(last);
      // hết lực căng: cần bật thẳng rồi rung
      rx.v -= 8; bendS.v -= 3; whipX.v += 1.4; whipY.v -= 1.8;
    },
    pop() { popT = 0; },
    jerk(power) { rx.v += 1.5 + 4 * THREE.MathUtils.clamp(power, 0, 1); },
  };
}
