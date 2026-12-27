// Trang thử: /dev-rig.html?s=idle|charge|wait|fight|hot|caught|top|boat&fish=snapper[&rod=carbon&bait=shrimp&jump=1&pitch=-0.2&night=1&act=anchor|thrash&v=move|turn|dock]
import * as THREE from 'three';
import { loadAssets } from './assets.ts';
import { ATMOS } from './world/atmos.ts';
import type { BaitId, Fight, FishAgent, RigState, RodId, SpeciesId } from './contracts.ts';
import { SEAT_EYE, createBoatView } from './boatview.ts';
import { createFishView } from './fishview.ts';
import { createRig } from './rig/index.ts';
import { Player, walkY } from './rig/player.ts';
import { DECKS, ISLE_IDS, OBSTACLES, POI, setIsle, waveY } from './sim/island.ts';

const Q = new URLSearchParams(location.search), mode = Q.get('s') ?? 'idle';
const species = (Q.get('fish') ?? 'snapper') as SpeciesId;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
const night = Q.has('night');
ATMOS.night = night ? 1 : 0;
renderer.setClearColor(night ? 0x0b1430 : 0x9fd3e8); document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 300);
scene.add(camera, new THREE.HemisphereLight(night ? 0x35508a : 0xdff1ff, night ? 0x0c1018 : 0x7a6a55, night ? 0.55 : 1.5));
const sun = new THREE.DirectionalLight(night ? 0x8aa8ff : 0xffe6c0, night ? 0.35 : 2.2); sun.position.set(-0.55, 0.42, -0.72); scene.add(sun);
const water = new THREE.Mesh(new THREE.PlaneGeometry(120, 120, 160, 160).rotateX(-Math.PI / 2).translate(0, 0, -30), new THREE.MeshStandardMaterial({ color: night ? 0x0e2c4a : 0x2f9db0, transparent: true, opacity: 0.72, roughness: 0.6, depthWrite: false }));
water.renderOrder = 1; scene.add(water);
const bed = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: night ? 0x071a2c : 0x2b8f9c })); bed.position.y = -4; scene.add(bed);
const wood = new THREE.MeshStandardMaterial({ color: 0x9a6b42, flatShading: true });
for (const d of DECKS) { const m = new THREE.Mesh(new THREE.BoxGeometry(d.x1 - d.x0, 0.2, d.z1 - d.z0), wood); m.position.set((d.x0 + d.x1) / 2, d.y - 0.1, (d.z0 + d.z1) / 2); scene.add(m); }

const assets = await loadAssets(() => {});
const rig = createRig(assets), fish = createFishView(assets), boatView = createBoatView(assets);
scene.add(boatView.group);
camera.add(rig.root); scene.add(rig.world, fish.group);
rig.setRod((Q.get('rod') ?? 'bamboo') as RodId); rig.setBait((Q.get('bait') ?? 'worm') as BaitId);
const player = new Player(camera); player.pitch = +(Q.get('pitch') ?? -0.2);

const ids: SpeciesId[] = ['clownfish', 'butterfly', 'tang', 'snapper', 'puffer', 'swordfish', 'crab', 'yellowtang', 'parrotfish', 'grouper', 'lionfish', 'fishA', 'fishB', 'fishC', 'mackerel', 'tuna', 'tuna2', 'turbot', 'flatfish', 'sunfish', 'squid', 'manta', 'piranha', 'anglerfish', 'blobfish', 'goblinshark', 'shark', 'shark2'];
const LEGENDS: SpeciesId[] = ['kingSword', 'ghostShark', 'fireAngler', 'starManta'];
const CM: Partial<Record<SpeciesId, number>> = { swordfish: 180, shark: 250, shark2: 320, goblinshark: 260, kingSword: 380, ghostShark: 420, fireAngler: 200, starManta: 600, manta: 280, tuna: 160, tuna2: 180, sunfish: 180, squid: 90, grouper: 90, clownfish: 12, butterfly: 16, piranha: 25, crab: 20 };
const cmOf = (id: SpeciesId) => CM[id] ?? 40;
const agents: FishAgent[] = Array.from({ length: 26 }, (_, i) => ({ id: i, species: ids[i % 28], cm: cmOf(ids[i % 28]), kg: 1, x: 0, z: 0, y: -0.6, heading: 0, speed: 1, state: 'wander', by: 0 }));
if (mode === 'top') { agents.length = 0; ids.forEach((id, i) => agents.push({ id: i, species: id, cm: Math.min(cmOf(id), 70), kg: 1, x: ((i % 7) - 3) * 2.2, z: -50 + Math.floor(i / 7) * 2.6, y: -0.6, heading: Math.PI / 2, speed: 0.8, state: 'wander', by: 0 })); }
const fishAt = agents.find((a) => a.species === species) ?? agents[0];
if (!agents.some((a) => a.species === species)) { fishAt.species = species; fishAt.cm = cmOf(species); }
// s=legend: bốn huyền thoại xếp dưới nước để soát bóng
if (mode === 'legend') LEGENDS.forEach((id, i) => { agents[i] = { ...agents[i], species: id, cm: cmOf(id) }; });
function moveAgents(t: number): void {
  if (mode === 'top') return;
  if (mode === 'legend') { agents.length = 4; agents.forEach((a, i) => { a.x = (i % 2 ? 4.5 : -4.5); a.z = -35 - Math.floor(i / 2) * 8; a.heading = Math.PI / 2 - (i % 2) * 0.5; }); return; }
  for (const a of agents) {
    if (a.state === 'hooked') continue;
    const cx = ((a.id % 6) - 2.5) * 2.6, cz = -35 - Math.floor(a.id / 6) * 2.4, w = 0.5 + (a.id % 3) * 0.15, u = t * w + a.id * 1.9, R = 1 + (a.id % 4) * 0.35;
    a.x = cx + Math.cos(u) * R; a.z = cz + Math.sin(u) * R; a.speed = w * R;
    a.heading = Math.atan2(-Math.sin(u), -Math.cos(u)); // tiếp tuyến của vòng tròn
  }
}
const fighting = mode === 'fight' || mode === 'hot';
const lure = new THREE.Vector3(fighting ? -2.2 : 0.6, 0, fighting ? -34 : -35);
const hooked = fighting ? fishAt : null;
if (hooked) hooked.state = 'hooked';
const fight = hooked ? ({ fish: hooked, action: Q.get('act') ?? 'pull', phase: 0 } as { fish: FishAgent; action: string; phase: number } as unknown as Fight) : null;
const state: RigState = {
  pulled: null,
  phase: mode === 'charge' ? 'charge' : mode === 'wait' ? 'wait' : fighting ? 'fight' : mode === 'caught' ? 'caught' : 'walk',
  charge: mode === 'charge' ? +(Q.get('c') ?? 1) : 0, lure: mode === 'wait' || fighting ? lure : null,
  tension: mode === 'hot' ? 0.97 : mode === 'fight' ? 0.55 : 0, reeling: fighting, steer: +(Q.get('steer') ?? (mode === 'hot' ? 0.7 : 0)), lower: false, aboard: mode === 'boat', dip: 0, walk: 0, helping: false,
};
if (mode === 'caught') fish.present({ species, cm: cmOf(species), kg: 2, value: 10 }, camera, { x: 0, z: -34 });
const top = new THREE.OrthographicCamera(-8.2, 8.2, 4.6, -4.6, 0.1, 40);
top.position.set(0, 20, -46); top.rotation.x = -Math.PI / 2;
const view = Q.get('v') ?? 'idle';
const boat = { x: mode === 'boat' && view === 'dock' ? POI.boat.x : 0, z: mode === 'boat' && view === 'dock' ? POI.boat.z : -36, heading: 0, speed: view === 'move' ? 4.5 : view === 'turn' ? 3.5 : 0 };
const wp = water.geometry.getAttribute('position') as THREE.BufferAttribute;

// bare=1: bỏ bóng và nước để soát hướng đầu cá
if (Q.has('bare')) { water.visible = false; fish.prepare(ids); fish.group.traverse((o) => { if (o instanceof THREE.InstancedMesh && o.geometry.getAttribute('shape')) o.layers.set(1); }); }
let t = 0, frames = 0;
function frame(dt: number): void {
  t += dt;
  if (mode === 'boat') {
    const rate = view === 'turn' ? 0.6 : 0;
    boat.heading += rate * dt; boat.x += Math.sin(boat.heading) * boat.speed * dt; boat.z -= Math.cos(boat.heading) * boat.speed * dt;
    if (view === 'dock') { player.pos.set(0, 1, -17); player.yaw = -1.15; player.update(dt, { x: 0, y: 0 }, false, true); }
    else { player.yaw = -boat.heading + +(Q.get('yaw') ?? 0); player.seat(boat.x, waveY(boat.x, boat.z, t) + SEAT_EYE, boat.z); }
    boatView.update(dt, t, boat, view !== 'dock', view === 'idle' ? 0 : 1);
    for (let i = 0; i < wp.count; i++) wp.setY(i, waveY(wp.getX(i), wp.getZ(i), t));
    wp.needsUpdate = true;
  } else player.update(dt, { x: 0, y: 0 }, false, true);
  moveAgents(t);
  if (hooked) { hooked.x = lure.x; hooked.z = lure.z; hooked.heading = 0.9; }
  if (mode === 'wait') state.dip = Math.max(0, Math.sin(t * 3)) * 0.3;
  rig.update(dt, t, state);
  fish.update(dt, t, agents, fight, hooked ? lure : null);
  if (mode === 'top') { rig.root.visible = rig.world.visible = false; renderer.render(scene, top); } else renderer.render(scene, camera);
}
let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now(); frame(Math.min(0.05, (now - last) / 1000)); last = now;
  if (++frames === 90) { if (Q.has('jump')) fish.jump(); document.title = 'ready'; }
});

// ── kiểm thử (gọi từ tools/shot.mjs) ──
Object.assign(window, {
  /** thời gian dựng sẵn mọi loài (ms) */
  prepMs() { const f = createFishView(assets), a = performance.now(); f.prepare(ids); return +(performance.now() - a).toFixed(0); },
  /** đổi hiệp: cá bật khỏi nước, chói màu */
  nextPhase() { if (fight) (fight as unknown as { phase: number }).phase++; },
  /** CPU update trung bình (ms/khung): 26 cá + 1 huyền thoại đang đấu */
  bench(n = 3000) {
    const list: FishAgent[] = agents.slice(0, 26).map((a) => ({ ...a, state: 'wander' }));
    const big: FishAgent = { ...list[0], id: 99, species: 'starManta', cm: 600, state: 'hooked', x: -2, z: -34 };
    list.push(big);
    const f = { fish: big, action: 'pull', phase: 0 } as unknown as Fight, at = new THREE.Vector3(-2, 0, -34);
    const st: RigState = { ...state, phase: 'fight', tension: 0.9, reeling: true, lure: at };
    let fishMs = 0, rigMs = 0;
    for (let i = -200; i < n; i++) {
      const tt = t + i / 60, a = performance.now();
      rig.update(1 / 60, tt, st);
      const b = performance.now();
      fish.update(1 / 60, tt, list, f, at);
      if (i >= 0) { rigMs += b - a; fishMs += performance.now() - b; }
    }
    return { fishMs: +(fishMs / n).toFixed(3), rigMs: +(rigMs / n).toFixed(3), total: +((fishMs + rigMs) / n).toFixed(3) };
  },
  show(id: SpeciesId) { fish.present({ species: id, cm: cmOf(id), kg: 2, value: 10 }, camera, { x: 0, z: -34 }); },
  stats() {
    const total = renderer.info.render.calls, tris = renderer.info.render.triangles;
    rig.root.visible = rig.world.visible = fish.group.visible = boatView.group.visible = false;
    const st = camera.children.filter((c) => c !== rig.root && c.visible); st.forEach((c) => (c.visible = false));
    renderer.render(scene, camera);
    const base = renderer.info.render.calls, baseTris = renderer.info.render.triangles;
    rig.root.visible = rig.world.visible = fish.group.visible = true; boatView.group.visible = mode === 'boat'; st.forEach((c) => (c.visible = true));
    return { mine: total - base, mineTris: tris - baseTris };
  },
  /** mũi cần so với đầu dây */
  tipGap() { const line = rig.world.children[0] as THREE.Mesh, a = line.geometry.getAttribute('position'); return rig.tip.distanceTo(new THREE.Vector3(a.getX(0), a.getY(0), a.getZ(0))); },
  testPlayer() {
    const out: Record<string, unknown> = {};
    for (const isle of ISLE_IDS) for (const hz of [144, 60, 20]) {
      setIsle(isle);
      const cam = new THREE.PerspectiveCamera(), pl = new Player(cam), dt = 1 / hz;
      const fwd = { x: 0, y: 1 };
      const walk = (x: number, z: number, secs: number) => {
        for (let i = 0; i < secs * hz; i++) {
          if (Math.hypot(x - pl.pos.x, z - pl.pos.z) < 0.25) return true;
          pl.yaw = Math.atan2(-(x - pl.pos.x), -(z - pl.pos.z)); pl.update(dt, fwd, false, false);
        }
        return false;
      };
      const push = (yaw: number, secs: number) => { pl.yaw = yaw; for (let i = 0; i < secs * hz; i++) pl.update(dt, fwd, true, false); };
      const at = () => [+pl.pos.x.toFixed(2), +pl.pos.y.toFixed(2), +pl.pos.z.toFixed(2)];
      push(Math.PI / 2, 4); const westEdge = at(); push(0, 4); const northEdge = at();
      const back = walk(0, -26.4, 6) && walk(0, -9, 12);
      const toShop = walk(0, -6, 4) && walk(2.5, -5.6, 6);
      push(Math.atan2(-(POI.shop.x - pl.pos.x), -(POI.shop.z - pl.pos.z)), 3);
      const shopDist = Math.hypot(pl.pos.x - POI.shop.x, pl.pos.z - POI.shop.z);
      const toDock = walk(0, -6, 8) && walk(0, -9, 5) && walk(0, -20, 8); const onDockY = at();
      walk(0, -9, 8); walk(4, -5, 6); push(-Math.PI / 2, 8); const sea = at();
      const depthOk = walkY(pl.pos.x, pl.pos.z) >= -0.35;
      const lockedAt = at(); for (let i = 0; i < hz; i++) pl.update(dt, fwd, true, true);
      out[`${isle}@${hz}`] = { westEdge, northEdge, back, toShop, shopDist: +shopDist.toFixed(2), minShop: POI.shop.r + 0.3, toDock, onDockY, sea, depthOk, locked: String(at()) === String(lockedAt), obstacles: OBSTACLES.length };
    }
    // tới được sạp: đi từ chỗ xuất phát, dừng ở tầm mở sạp (4 m)
    for (const isle of ISLE_IDS) {
      setIsle(isle);
      const pl = new Player(new THREE.PerspectiveCamera()), legs = [[0, -9], [0, -6], [2.6, -5.4]];
      let ok = true;
      for (const [x, z] of legs) {
        let i = 0;
        for (; i < 20 * 60 && Math.hypot(x - pl.pos.x, z - pl.pos.z) > 0.3; i++) { pl.yaw = Math.atan2(-(x - pl.pos.x), -(z - pl.pos.z)); pl.update(1 / 60, { x: 0, y: 1 }, false, false); }
        ok &&= i < 20 * 60;
      }
      out[`shop:${isle}`] = { ok: ok && Math.hypot(pl.pos.x - POI.shop.x, pl.pos.z - POI.shop.z) < 4, at: [+pl.pos.x.toFixed(2), +pl.pos.y.toFixed(2), +pl.pos.z.toFixed(2)] };
    }
    setIsle('bay');
    return out;
  },
});
