// Trang xem nhân vật, quái, lõi, hiệu ứng trên nền phẳng. ?s=<cảnh>&t=<giây mô phỏng>&freeze=1&back=1&bar=0
import * as THREE from 'three';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { createJuice } from '@hub/core/juice.ts';
import { bent, MOMENTS } from './feel.ts';
import { F, type SnapLoad, type SnapFoe, type SnapPlayer } from '../../shared/types.ts';
import { Gfx } from './render/gfx.ts';
import { Actors } from './render/actors.ts';
import { Fx } from './render/fx.ts';
import { bend } from './render/bend.ts';
import { bake, solid } from './render/materials.ts';
import { buildTerrain } from './render/terrain.ts';
import { buildMap } from '../../shared/map.ts';
import type { Frame } from './contracts.ts';

const q = new URLSearchParams(location.search), scene = q.get('s') ?? 'all', DT = 1 / 60;
const STATES = ['idle', 'run', 'aim', 'strafe', 'carry', 'drag', 'down', 'foes', 'dock', 'wave', 'slope', 'all', 'crate', 'work', 'put', 'bed', 'toss', 'robot', 'gai', 'fly', 'thief', 'boss', 'loads', 'raid', 'fx'];
const bar = document.getElementById('bar')!;
bar.innerHTML = STATES.map((s) => `<a href="?s=${s}">${s}</a>`).join('');
if (q.get('bar') === '0') bar.style.display = 'none';

const gfx = new Gfx(document.getElementById('view') as HTMLCanvasElement), actors = new Actors(), fx = new Fx();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160, 80, 80).rotateX(-Math.PI / 2), solid({ vertexColors: false, color: 0x5f9a4a }));
ground.receiveShadow = true; ground.frustumCulled = false;
// ô sàn để thấy chân có trượt không
const grid = new THREE.GridHelper(40, 40, 0x335533, 0x335533); grid.position.y = 0.01; bend(grid.material as THREE.Material);
const map = scene === 'slope' || scene === 'raid' ? buildMap(7) : null;
if (map) gfx.scene.add(await buildTerrain(map)); else gfx.scene.add(ground, grid);
gfx.scene.add(actors.root, fx.root);
await actors.load();
if (map) { actors.ground(map.height); fx.ground(map.height); }
const camp = await loadGltf('/models/homebound/camp.glb');
const dock = new THREE.Group();
const dockMat = solid();
for (const g of bake(camp.scene.getObjectByName('dock')!.clone(false))) { const m = new THREE.Mesh(g, dockMat); m.receiveShadow = true; dock.add(m); }
dock.visible = scene === 'dock';
gfx.scene.add(dock);
actors.cast(scene === 'robot' ? new Map([[1, 3], [2, 3], [3, 3], [4, 3]]) : new Map([[1, 0], [2, 1], [3, 2], [4, 0]]));

const player = (id: number, x: number, z: number, yaw: number, o: Partial<SnapPlayer> = {}): SnapPlayer =>
  ({ id, x, y: 0, z, yaw, pit: 0, vx: 0, vz: 0, f: 0, hp: 100, o2: 100, en: 100, ...o });
const foe = (id: number, x: number, z: number, yaw: number, st: SnapFoe['st'], k = 0): SnapFoe => ({ id, k, x, y: k === 1 ? 2.4 : 0, z, yaw, st, hp: 1 });
const load = (k: number, o: Partial<SnapLoad> = {}): SnapLoad => ({ k, x: 30, y: 0, z: 30, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0, ...o });
const noCore = (): SnapLoad => load(0);

/** dựng khung ở giây t; trả máy quay [vị trí, điểm nhìn] */
function make(t: number): { f: Frame; eye: [number, number, number]; look: [number, number, number] } {
  const f: Frame = { players: [], foes: [], loads: [], me: 1 };
  let core = noCore();
  let eye: [number, number, number] = [0, 2.4, 6], look: [number, number, number] = [0, 0.9, 0];
  const P = f.players;
  if (scene === 'idle') {
    P.push(player(1, -2.4, 0, 0, { hp: 100, o2: 75, en: 50 }), player(2, -0.8, 0, 0, { hp: 60, o2: 20, en: 90 }), player(3, 0.8, 0, 0, { hp: 15 }), player(4, 2.4, 0, 0));
    eye = [0, 2, 5.6];
  } else if (scene === 'run') {
    const d = 6.2 * t, w = 3.6 * t;
    P.push(player(1, d, -1.2, Math.PI / 2, { vx: 6.2, f: F.RUN }), player(2, w, 0.4, Math.PI / 2, { vx: 3.6 }), player(3, d - 2, 1.6, Math.PI / 2, { vx: 6.2, f: F.RUN }));
    eye = [d - 0.6, 1.8, 7]; look = [d - 0.6, 0.8, 0];
  } else if (scene === 'aim') {
    for (const [i, pit] of [-0.35, 0, 0.5].entries()) P.push(player(i + 1, -2.2 + i * 2.2, 0, Math.PI / 2 - 0.5, { f: F.AIM, pit }));
    eye = [0.6, 2, 6];
  } else if (scene === 'strafe') {
    // cả ba ngắm về phía -z: đi ngang phải, đi ngang trái, đi lùi
    const m = 2.6 * (t % 1.5), v = [[2.6, 0], [-2.6, 0], [0, 2.6]];
    v.forEach(([vx, vz], i) => P.push(player(i + 1, -2.6 + i * 2.6 + (vx ? Math.sign(vx) * (m - 2) * 0.3 : 0), vz ? m * 0.3 : 0, Math.PI, { vx, vz, f: F.AIM })));
    eye = [1.5, 3, 5]; look = [0, 0.8, -0.5];
  } else if (scene === 'carry') {
    // hai người khiêng đi vòng quanh gốc
    const w = 0.55, a = t * w, r = 3.2, gap = 1.9 / r;
    const at = (ang: number) => ({ x: Math.cos(ang) * r, z: Math.sin(ang) * r, vx: -Math.sin(ang) * r * w, vz: Math.cos(ang) * r * w });
    const p1 = at(a - gap / 2), p2 = at(a + gap / 2);
    for (const [i, p] of [p1, p2].entries()) P.push(player(i + 1, p.x, p.z, Math.atan2(p.vx, p.vz), { vx: p.vx, vz: p.vz, f: F.DUO }));
    const cx = (p1.x + p2.x) / 2, cz = (p1.z + p2.z) / 2;
    core = { k: 0, x: cx, y: 0.55, z: cz, vx: (p1.vx + p2.vx) / 2, vz: (p1.vz + p2.vz) / 2, a: 1, b: 2, strain: Number(q.get('strain') ?? 0.1), docked: 0 };
    eye = [cx + Math.cos(a) * 3.8, 2.2, cz + Math.sin(a) * 3.8]; look = [cx, 0.8, cz];
  } else if (scene === 'drag') {
    const x = 1.6 * t;
    P.push(player(1, x, 0, -Math.PI / 2, { vx: 1.6, f: F.DRAG }));
    core = { k: 0, x: x - 1.5, y: 0, z: 0, vx: 1.6, vz: 0, a: 1, b: 0, strain: 0, docked: 0 };
    // lõi thả dốc lăn ngay bên cạnh
    f.players.push(player(2, x + 1.5, -2.5, 0));
    eye = [x + 0.4, 2.2, 5]; look = [x - 0.6, 0.6, 0];
  } else if (scene === 'down') {
    P.push(player(1, -0.6, 0, 0.6, { f: F.DOWN, hp: 0 }), player(2, 0.7, 0.2, -1.6, { f: F.HELP }), player(3, 2.4, -0.4, 0, { f: F.AIR, y: 0.7 }));
    core = { ...noCore(), x: -2.8 + (t % 2) * 0.1, z: -0.5, vx: 2 };
    eye = [0.4, 2.4, 5]; look = [0, 0.5, 0];
  } else if (scene === 'foes') {
    const st: SnapFoe['st'][] = [0, 1, 2, 3, 4, 5];
    st.forEach((s, i) => f.foes.push(foe(i + 1, -4.5 + i * 1.8 + (s === 1 ? Math.sin(t * 3) * 0.3 : 0), 0, 0, s === 5 && t < 1 ? 0 : s)));
    P.push(player(1, 1, 8, Math.PI, { f: F.AIM }));
    eye = q.get('far') ? [2.2, 2.7, 12] : [0, 2.8, 6.5]; look = [0, 0.4, 0];
  } else if (scene === 'wave') {
    P.push(player(1, -1.2, 0, 0), player(2, 0, 0, 0), player(3, 1.2, 0, 0));
    eye = [0, 1.9, 4.6];
  } else if (scene === 'crate') {
    P.push(player(1, -1.3, 0, 0, { f: F.CRATE }), player(2, 0, 0, 0.9, { f: F.CRATE }), player(3, 1.3, 0, 1.6, { f: F.CRATE }));
    eye = [0.3, 1.8, 4.4];
  } else if (scene === 'put') {
    // trái: đào; phải: góp đồ
    P.push(player(1, -0.9, 0, 1.3, { f: F.WORK | F.DIG }), player(2, 0.9, 0, 1.3, { f: F.WORK }));
    eye = [0.2, 1.6, 3.6];
  } else if (scene === 'work') {
    P.push(player(1, -1.3, 0, 1.0, { f: F.WORK | F.DIG }), player(2, 0, 0, 1.6, { f: F.WORK | F.DIG }), player(3, 1.3, 0, 0.4, { f: F.WORK | F.DIG }));
    eye = [0.3, 1.8, 4.4];
  } else if (scene === 'bed') {
    P.push(player(1, -1.2, 0, 1.4, { f: F.BED }), player(2, 1, -0.5, 0.2, { f: F.BED }), player(3, 2.4, 0, 0, { f: F.SEAT }));
    eye = [0, 2.8, 4]; look = [0, 0.3, 0];
  } else if (scene === 'toss') {
    P.push(player(1, -1.2, 0, 1.2), player(2, 0, 0, 1.2), player(3, 1.2, 0, 1.2));
    eye = [0, 1.8, 4.4];
  } else if (scene === 'robot') {
    P.push(player(1, -2.2, 0, 0), player(2, -0.7, 0, 0.3, { f: F.WORK }), player(3, 0.8, 0, 1.6, { vx: 3.6, x: 0.8 }), player(4, 2.3, 0, 0, { f: F.DOWN }));
    eye = [0, 1.9, 4.8];
  } else if (scene === 'gai' || scene === 'fly' || scene === 'thief' || scene === 'boss') {
    // mỗi trạng thái một con, xếp hàng ngang; boss: ?st= chọn trạng thái, ?slam=1 xem cú giậm, ?d= khoảng nhìn
    const k = ['gai', 'fly', 'thief', 'boss'].indexOf(scene);
    if (scene === 'boss') {
      const st = Number(q.get('st') ?? 1) as SnapFoe['st'], hold = st === 2 || st === 3 || st === 5;
      f.foes.push(foe(1, st === 1 ? -1 + t * 1.2 : 0, 0, 0.5, hold && t < 1 ? 0 : st, 3));
      P.push(player(1, 2.6, 1.5, Math.PI + 0.9));
      const d = Number(q.get('d') ?? 9);
      eye = [0, d * 0.36 + 1, d]; look = [0, 1.4, 0];
    } else if (k === 2) {
      // chỉ có hai chỗ: ?st=0 đứng và đi lon ton, 1 ôm đồ chạy và đã bị bắn (rơi đồ), 2 trúng đòn và chết
      const v = Number(q.get('st') ?? 1), flee = (i: number) => foe(i, -1.5 + (i - 1) * 3 + (t - 1.2) * 4.6, 0, Math.PI / 2, 1, 2);
      if (v === 0) f.foes.push(foe(1, -1, 0, 0.4, 0, 2), foe(2, 0.2 + t * 0.6, 0, Math.PI / 2, 1, 2));
      else if (v === 1) f.foes.push(flee(1), flee(2));
      else f.foes.push(foe(1, -1, 0, 0.4, 4, 2), foe(2, 1, 0, 0.4, t < 1 ? 0 : 5, 2));
      eye = [0, 1.6, 5]; look = [0, 0.6, 0];
    } else {
      const sts: SnapFoe['st'][] = [0, 1, 2, 3, 4, 5], gap = k === 1 ? 1.8 : 1.6;
      sts.forEach((st, i) => {
        const run = st === 1 ? Math.sin(t * 3) * 0.3 : 0;
        f.foes.push(foe(i + 1, -2.5 * gap + i * gap + run, 0, 0, st === 5 && t < 1.7 ? 0 : st, k));
      });
      eye = [0, k === 1 ? 3 : 2.4, 8]; look = [0, k === 1 ? 2 : 0.6, 0];
    }
  } else if (scene === 'loads') {
    P.push(player(1, -3.6, 0.2, -Math.PI / 2, { vx: 0.001, f: F.DRAG }), player(2, 0.2, 0, Math.PI / 2, { f: F.DUO }), player(3, 2.2, 0, -Math.PI / 2, { f: F.DUO }));
    f.loads.push(load(1, { x: -2.1, z: 0.2, a: 1 }), load(2, { x: 1.2, z: 0, y: 0.55, a: 2, b: 3 }), load(3, { x: 3.8, z: 0.5, y: Math.max(0, 3 - t) }), load(0, { x: -0.6, z: -2 }));
    eye = [0, 2.6, 6.5]; look = [0, 0.6, 0];
  } else if (scene === 'fx') {
    P.push(player(1, 0, 4, Math.PI));
    eye = [0, 4, 8]; look = [0, 0.5, -1];
  } else if (scene === 'raid' && map) {
    // đợt 14 con lúc chập tối kéo vào trại, nhìn từ sau vai; bốn người, bốn món
    const h = map.height, at = (x: number, z: number) => ({ x, z, y: h(x, z) });
    for (let i = 0; i < 14; i++) {
      const x = -9 + (i % 7) * 3 + (i > 6 ? 1.4 : 0), z = -6 - (i > 6 ? 4 : 0) - (i % 3), k = i % 5 === 4 ? 1 : 0, st = ([1, 1, 2, 1, 3, 1, 2] as const)[i % 7];
      f.foes.push({ ...foe(i + 1, x, z, 0, st, k), y: h(x, z) + (k ? 2.4 : 0) });
    }
    for (const [i, x] of [-1.6, 1.2, 3.4, -4].entries()) P.push({ ...player(i + 1, x, 1 + (i % 2), Math.PI, { f: F.AIM }), ...at(x, 1 + (i % 2)) });
    for (let k = 0; k < 4; k++) f.loads.push(load(k, at(-7 + k * 4.5, 3)));
    eye = [-0.6, h(-0.6, 6) + 3, 6.5]; look = [0, h(0, -6) + 0.6, -6];
  } else if (map) {
    // sườn sống đồi: ba quái báo đòn, một đi; người đứng trước máy quay, ?d= quãng từ máy tới quái
    const h = map.height, dist = Number(q.get('d') ?? 8), at = { x: 15.5, z: -33 }, dir = { x: -0.45, z: -0.89 };
    const cam = { x: at.x - dir.x * dist, z: at.z - dir.z * dist }, yaw = Math.atan2(dir.x, dir.z), toCam = Math.atan2(-dir.x, -dir.z);
    for (const [i, [dx, dz, st]] of ([[0, 0, 2], [-2.6, -1.2, 2], [2.4, -1.8, 2], [3.4, 1.2, 1]] as const).entries()) {
      const x = at.x + dx, z = at.z + dz;
      f.foes.push({ ...foe(i + 1, x, z, toCam, st), y: h(x, z) });
    }
    const px = cam.x + dir.x * 3.6 + 0.9 * dir.z, pz = cam.z + dir.z * 3.6 - 0.9 * dir.x;
    P.push({ ...player(1, px, pz, yaw, { f: F.AIM }), y: h(px, pz) });
    // lõi bị lê ngang sườn để thấy vệt ôm đất
    const k = Math.min(t, 2) * 1.5, qx = at.x - 4.5 + k * 0.89, qz = at.z + 2 - k * 0.45;
    P.push({ ...player(2, qx + 1.34, qz - 0.67, Math.atan2(-0.89, 0.45), { vx: 1.34, vz: -0.67, f: F.DRAG }), y: h(qx + 1.34, qz - 0.67) });
    core = { k: 0, x: qx, y: h(qx, qz), z: qz, vx: 1.34, vz: -0.67, a: 2, b: 0, strain: 0, docked: 0 };
    eye = [cam.x, h(cam.x, cam.z) + 2.3, cam.z]; look = [at.x, h(at.x, at.z) + 0.4, at.z];
  } else if (scene === 'dock') {
    P.push(player(1, -2.2, 1, 1.8), player(2, 2.2, 1, -1.8));
    core = { k: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: t > 0.5 ? 1 : 0 };
    eye = [0, 2.4, 5]; look = [0, 0.7, 0];
  } else {
    for (let i = 0; i < 4; i++) P.push(player(i + 1, -2.4 + i * 1.6, 2, Math.PI, { f: i % 2 ? F.AIM : 0 }));
    for (let i = 0; i < 6; i++) f.foes.push(foe(i + 1, -4 + i * 1.6, -2 - (i % 2), 0, i === 2 ? 2 : 1));
    core = { ...noCore(), x: 3.5, z: 0 };
    eye = [0, 3.6, 8]; look = [0, 0.6, -0.5];
  }
  if (core.x !== 30) f.loads.push(core);
  return { f, eye, look };
}

let t = 0, updateMs = 0, fired = -1;
// người nghe: người đầu tiên của cảnh, cảnh không có người thì đứng trước gốc
const ear = { x: 0, z: 4 };
const juice = createJuice({ pipe: gfx, camera: gfx.camera, moments: MOMENTS, ear: () => ear, amount: () => 1, calm: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
const flat = new THREE.Vector3();
function step(draw = true): void {
  t += DT;
  const { f, eye, look } = make(t);
  if (f.players[0]) { ear.x = f.players[0].x; ear.z = f.players[0].z; }
  if (scene === 'wave' && t < DT * 1.5) actors.wave(2);
  if (scene === 'toss' && Math.floor(t / 1) !== fired) { fired = Math.floor(t); for (const p of f.players) actors.toss(p.id); }
  if (scene === 'boss' && q.get('slam') && t >= 1 && fired < 0) { fired = 0; actors.slam(1, 1.2); fx.ring({ x: 0, y: 0, z: 0 }, 6, 1.2); }
  if (scene === 'boss' && fired === 0 && q.get('slam') && t >= 2.2) { fired = 1; const p = { x: 0, y: 0, z: 0 }; fx.quake(p, 6); juice.fire('slam', { at: bent(p, gfx.camera.position) }); }
  if (scene === 'fx' && fired < 0 && t > Number(q.get('t') ?? 2) - 0.35) {
    fired = 0;
    fx.lob('spit', { x: -5, y: 2.5, z: -3 }, { x: -3, y: 0, z: 0 }, 0.9, 1.6); fx.lob('boom', { x: 5, y: 1, z: 3 }, { x: 3, y: 0, z: -1 }, 0.9, 3.6);
    fx.ring({ x: 0, y: 0, z: -4 }, 3, 1); fx.boom({ x: 0, y: 0, z: -0.5 }, 1.8); fx.chips({ x: -2, y: 0.8, z: 2 }, '#FF9A3C', 12); fx.sparkle({ x: 2, y: 0.2, z: 2 }, '#8ff0ff');
    for (let i = 0; i < 8; i++) fx.steam({ x: -5, y: 0.2 + i * 0.1, z: 1 });
  }
  if (scene === 'thief' && q.get('st') === '1' && t > 0.3 && fired < 0) { fired = 0; actors.foeHit(2); }
  const t0 = performance.now(); actors.update(f, DT); updateMs += (performance.now() - t0 - updateMs) * 0.02;
  if (scene === 'aim' && Math.floor(t / 0.2) !== fired) {
    fired = Math.floor(t / 0.2);
    for (const p of f.players) {
      actors.shoot(p.id);
      const from = actors.muzzle(p.id, flat), d = 6;
      const to = { x: from.x + Math.sin(p.yaw) * Math.cos(p.pit) * d, y: Math.max(0, from.y + Math.sin(p.pit) * d), z: from.z + Math.cos(p.yaw) * Math.cos(p.pit) * d };
      fx.bolt(from, to, to.y <= 0.01 ? 'ground' : p.id === 2 ? 'foe' : 'none');
    }
  }
  if (scene === 'down' && Math.floor(t / 1.2) !== fired) { fired = Math.floor(t / 1.2); actors.hurt(2); fx.land({ x: 2.4, y: 0, z: -0.4 }); }
  if (scene === 'run' && Math.floor(t / 0.16) !== fired) { fired = Math.floor(t / 0.16); for (const p of f.players) fx.dust({ x: p.x - 0.3, y: 0, z: p.z }, 2); }
  if (scene === 'dock' && t > 0.5 && fired < 0) fired = 0;
  if (scene === 'dock' && fired === 0 && t > 1.4) { fired = 1; fx.dock({ x: 0, y: 0, z: 0 }); }
  gfx.camera.position.set(...eye);
  if (q.get('back')) gfx.camera.position.z = -eye[2];
  gfx.camera.lookAt(...look); gfx.camera.updateMatrixWorld();
  const w = actors.popped();
  if (w) { fx.wreck(w); juice.fire('wreck', { at: bent(w, gfx.camera.position) }); }
  fx.update(DT, gfx.camera);
  if (!draw) return;
  gfx.sky({ clock: Number(q.get('clock') ?? (scene === 'raid' ? 0.6 : 0.3)), night: Number(q.get('night') ?? (scene === 'raid' ? 0.45 : 0.2)), storm: 0, inside: false });
  gfx.renderer.info.reset();
  gfx.render(DT, { x: look[0], y: look[1], z: look[2] });
}
gfx.renderer.info.autoReset = false;
addEventListener('resize', () => gfx.resize());
const run = Number(q.get('t') ?? 2);
for (let i = 0; i < run * 60; i++) step(i > run * 60 - 4);
await gfx.settle({ all: true }); // `freeze` đứng ở đúng khung này, nên phải đủ vật mới báo xong
const loop = () => { if (!q.get('freeze')) step(); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
document.title = 'ready';

const count = () => { gfx.renderer.info.reset(); gfx.render(0, { x: 0, y: 0, z: 0 }); return { calls: gfx.renderer.info.render.calls, triangles: gfx.renderer.info.render.triangles }; };
Object.assign(window, { __actors: {
  fx, juice, actors, gfx,
  /** nòng lệch hướng ngắm bao nhiêu độ, mỗi người đang hiện súng */
  gun() {
    const out: number[] = [], { f } = make(t);
    let i = 0;
    actors.root.traverseVisible((o) => {
      if (o.name !== 'Pistol') return;
      const p = f.players[i++], want = new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pit), Math.sin(p.pit), Math.cos(p.yaw) * Math.cos(p.pit));
      out.push(+THREE.MathUtils.radToDeg(new THREE.Vector3(0, -1, 0).transformDirection(o.matrixWorld).angleTo(want)).toFixed(1));
    });
    return out;
  },
  /** phần của nhân vật, quái, lõi, hiệu ứng: cả cảnh trừ đi khi ẩn chúng */
  stats() {
    const all = count();
    actors.root.visible = fx.root.visible = false;
    const bare = count();
    actors.root.visible = fx.root.visible = true;
    return { draw: all.calls - bare.calls, triangles: all.triangles - bare.triangles, updateMs: +updateMs.toFixed(3) };
  },
  /** thời gian một lần update, trung bình trên n lần */
  bench(n = 2000) {
    const { f } = make(t), t0 = performance.now();
    for (let i = 0; i < n; i++) actors.update(f, DT);
    return +((performance.now() - t0) / n).toFixed(3);
  },
  /** chạy thẳng 3 giây ở tốc độ v: chân trụ trôi bao xa (cm) trong mỗi lần chạm đất */
  slip(v = 6.2, crew = 2) {
    actors.clear(); actors.cast(new Map([[1, crew]]));
    const slips: number[] = [], start = new THREE.Vector3(), now = new THREE.Vector3();
    let foot = '', worst = 0, z = 0, feet: THREE.Object3D[] = [];
    for (let i = 0; i < 240; i++) {
      z += v * DT;
      actors.update({ players: [player(1, 0, z, 0, { vz: v, f: v > 4 ? F.RUN : 0 })], foes: [], loads: [], me: 1 }, DT);
      if (!feet.length) actors.root.traverseVisible((o) => { if (o.name === 'FootL' || o.name === 'FootR') feet.push(o); });
      if (i < 60) continue;
      const [l, r] = feet.map((o) => o.getWorldPosition(new THREE.Vector3())), low = l.y <= r.y ? l : r, name = l.y <= r.y ? 'L' : 'R';
      if (low.y > 0.07) { if (foot) slips.push(worst); foot = ''; continue; }
      now.copy(low);
      if (foot !== name) { if (foot) slips.push(worst); foot = name; start.copy(now); worst = 0; }
      else worst = Math.max(worst, Math.hypot(now.x - start.x, now.z - start.z) * 100);
    }
    slips.sort((a, b) => a - b);
    return { contacts: slips.length, median: +slips[slips.length >> 1].toFixed(1), max: +slips[slips.length - 1].toFixed(1) };
  },
  /** thêm ba người giữa trận: khung dài nhất (ms) */
  join() {
    const gl = gfx.renderer.getContext();
    const frame = (n: number) => {
      const P = [0, 1, 2, 3].slice(0, n).map((i) => player(i + 1, i * 1.5 - 2, 0, 0));
      const t0 = performance.now();
      actors.update({ players: P, foes: n > 1 ? [foe(1, 0, -2, 0, 1)] : [], loads: [], me: 1 }, DT);
      gfx.render(DT, { x: 0, y: 0, z: 0 }); gl.finish();
      return performance.now() - t0;
    };
    actors.clear(); actors.cast(new Map([[1, 0], [2, 1], [3, 2], [4, 1]]));
    let before = 0, after = 0;
    for (let i = 0; i < 30; i++) before = Math.max(before, i > 5 ? frame(1) : (frame(1), 0));
    for (let i = 0; i < 20; i++) after = Math.max(after, frame(4));
    return { before: +before.toFixed(1), after: +after.toFixed(1) };
  },
} });
