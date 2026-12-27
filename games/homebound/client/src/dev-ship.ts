// Trang xem tàu và phim. ?spot=deck|helm|radio|locker|panel, ?play=<nguy cấp 0..1>, ?cam=x,y,z,tx,ty,tz (đặt máy tay, cả ở menu lẫn lúc chơi), ?cine=crash|liftoff&t=<giây> (dừng ở giây đó), bar=0.
import * as THREE from 'three';
import { SHIP, CINE } from '../../shared/config.ts';
import { buildMap } from '../../shared/map.ts';
import { buildShip } from '../../shared/ship.ts';
import type { CampState, SnapPlayer } from '../../shared/types.ts';
import { Gfx } from './render/gfx.ts';
import { Stage } from './render/stage.ts';
import { Actors } from './render/actors.ts';
import { ShipStage, SHIP_FOV } from './render/shipstage.ts';
import { Cine } from './render/cine.ts';
import { bendPoint } from './render/bend.ts';
import type { MenuSpot } from './contracts.ts';

const q = new URLSearchParams(location.search), $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
if (q.get('bar') === '0') $('bar').style.display = 'none';
const gfx = new Gfx($<HTMLCanvasElement>('view')), deck = new ShipStage(), cine = new Cine(), actors = new Actors(), reu = new Stage();
const ship = buildShip(7), map = buildMap(7);
await Promise.all([deck.build(ship), cine.load(), actors.load(), reu.build(map)]);
gfx.scene.add(deck.root, cine.root, actors.root, reu.root);
gfx.renderer.info.autoReset = false;
actors.ground(() => 0);

let mode: 'menu' | 'play' | 'cine' = 'menu', spot = (q.get('spot') ?? 'deck') as MenuSpot, k = +(q.get('play') ?? 0.3), now = 0, clip = (q.get('cine') ?? 'crash') as 'crash' | 'liftoff';
const pos = new THREE.Vector3(), look = new THREE.Vector3(), cam = gfx.camera;
const player = (id: number, x: number, z: number, yaw: number, f = 0): SnapPlayer => ({ id, x, y: 0, z, yaw, pit: 0, vx: 0, vz: 0, f, hp: 100, o2: 100, en: 100 });
let players: SnapPlayer[] = [];

/** tình huống giả theo mức nguy cấp */
function scene(): CampState {
  const nf = Math.round(1 + k * 6), nl = Math.round(k * 3);
  return {
    ship: {
      until: now + SHIP.sec * (1 - k), fires: [1, 7, 3, 11, 0, 8, 14].slice(0, nf).map((i, n) => ({ i, hp: n % 3 ? 0.6 : 1 })), leaks: [4, 1, 3].slice(0, nl),
      crates: ship.crates.map((c, i) => ({ ...c, by: i === 6 && k < 0.9 ? 2 : i >= 9 - k * 4 ? -1 : i === 5 && k > 0.6 ? -2 : 0 })),
    },
  } as unknown as CampState;
}
function setMode(m: typeof mode): void {
  mode = m;
  deck.root.visible = actors.root.visible = m !== 'cine';
  reu.root.visible = false; cine.root.visible = false;
  deck.sync(m === 'play' ? scene() : null);
}
function startCine(c: 'crash' | 'liftoff'): void {
  setMode('cine'); clip = c;
  const at = c === 'crash' ? { x: 3, z: 3 } : map.pad;
  cine.play(c, { x: at.x, z: at.z, y: map.height(at.x, at.z) }, null);
}
for (const b of document.querySelectorAll<HTMLElement>('[data-spot]')) b.onclick = () => { spot = b.dataset.spot as MenuSpot; setMode('menu'); };
$<HTMLInputElement>('k').oninput = (e) => { k = +(e.target as HTMLInputElement).value; setMode('play'); };
$('play').onclick = () => setMode('play');
$('crash').onclick = () => startCine('crash');
$('liftoff').onclick = () => startCine('liftoff');

function step(dt: number): void {
  now += dt;
  const inside = mode !== 'cine' || cine.space;
  if (mode === 'cine') {
    cine.update(dt, cam);
    reu.root.visible = !!cine.active && !cine.space;
    $('fade').style.opacity = String(cine.fade);
  }
  gfx.sky({ clock: clip === 'liftoff' && mode === 'cine' ? 0.54 : 0.2, night: 0, storm: 0, inside: mode === 'cine' ? cine.space : inside });
  if (mode !== 'cine') {
    if (cam.fov !== SHIP_FOV) { cam.fov = SHIP_FOV; cam.updateProjectionMatrix(); }
    const c = q.get('cam')?.split(',').map(Number);
    if (mode === 'menu') {
      deck.shot(spot, now, cam.aspect, pos, look);
      if (c) { pos.fromArray(c); look.fromArray(c, 3); }
      players = deck.heroes.map((h, i) => player(i + 1, h.x, h.z, h.yaw));
    } else {
      pos.fromArray(c ?? [0.6, 2.6, -8, 0, 0.9, 1]); look.fromArray(c ?? [0.6, 2.6, -8, 0, 0.9, 1], 3);
      players = [player(1, -0.5, -4.2, 0.3), player(2, 0.5, -1.5, 0), player(3, 0.8, -5.5, 2)];
      deck.sync(scene());
    }
    cam.position.copy(pos); cam.lookAt(look);
    deck.update(now, dt, now, cam.position, players);
    actors.cast(new Map([[1, 0], [2, 1], [3, 2]]));
    actors.update({ players, foes: [], loads: [], me: 0 }, dt);
  } else if (reu.root.visible) reu.update(now, dt, { clock: clip === 'liftoff' ? 0.54 : 0.2, night: 0, storm: 0, inside: false }, cam.position, []);
}

/** vẽ một khung, trả số đo */
function draw(dt: number): { calls: number; tris: number; ms: number } {
  const info = gfx.renderer.info;
  info.reset();
  const t0 = performance.now();
  gfx.render(dt, cam.position);
  return { calls: info.render.calls, tris: info.render.triangles, ms: performance.now() - t0 };
}
addEventListener('resize', () => gfx.resize());
let frozen = false;
if (q.has('cine')) { startCine(clip); for (let t = 0; t < Math.min(+(q.get('t') ?? 0), CINE[clip] - 0.02) - 1e-6; t += 1 / 60) step(1 / 60); frozen = q.has('t'); }
else setMode(q.has('play') ? 'play' : 'menu');

let last = performance.now();
function loop(t: number): void {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  step(frozen ? 0 : dt);
  const s = draw(dt);
  $('info').textContent = `${s.calls} draw, ${(s.tris / 1000) | 0}k tam giác`;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
Object.assign(window, {
  __ready: true,
  /** khung chữ nhật trên màn hình của 4 vật bấm được và 3 người ở góc hiện tại, kèm quãng tới máy */
  __boxes: () => {
    const v = new THREE.Vector3(), out: { n: string; x0: number; x1: number; y0: number; y1: number; d: number }[] = [];
    step(0);
    const add = (n: string, root: THREE.Object3D) => {
      const b = { n, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, d: Infinity };
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !o.visible) return;
        for (let i = 0; i < o.geometry.attributes.position.count; i++) {
          o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
          b.d = Math.min(b.d, v.distanceTo(cam.position));
          bendPoint(v, cam.position).project(cam);
          const x = ((v.x + 1) / 2) * innerWidth, y = ((1 - v.y) / 2) * innerHeight;
          b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
        }
      });
      out.push(b);
    };
    const hot = (deck as unknown as { outline: Record<string, THREE.Object3D> }).outline;
    for (const k of ['panel', 'radio', 'helm', 'locker']) add(k === 'helm' ? 'cần gạt' : k, hot[k].parent!);
    const rigs: THREE.Object3D[] = [];
    for (const c of actors.root.children) for (const r of c.visible ? [c] : []) if (r.getObjectByName('Torso')) rigs.push(r);
    rigs.forEach((r, i) => add(`người ${i + 1}`, r));
    return { W: innerWidth, H: innerHeight, out };
  },
  /** chạy phim 60 khung/giây, trả vị trí máy, khoang, tên lửa, màn che và chớp từng khung */
  __trace: (c: 'crash' | 'liftoff') => {
    startCine(c);
    const x = cine as unknown as { pod: THREE.Object3D; rocket: THREE.Object3D; flash: THREE.Object3D }, rows = [];
    for (let i = 1; cine.active; i++) {
      step(1 / 60);
      if (cine.active) rows.push({ t: i / 60, cam: cam.position.toArray(), pod: x.pod.visible ? x.pod.position.toArray() : null, rocket: x.rocket.visible ? x.rocket.position.toArray() : null, fade: cine.fade, flash: x.flash.visible });
    }
    return rows;
  },
  /** dỡ rồi dựng lại n lần: số hình và ảnh không được tăng */
  __cycle: async (n: number) => {
    const out: string[] = [], mem = gfx.renderer.info.memory;
    for (let i = 0; i < n; i++) {
      deck.dispose(); cine.dispose();
      await Promise.all([deck.build(ship), cine.load()]);
      setMode('play'); step(1 / 60); draw(1 / 60); setMode('menu'); step(1 / 60); draw(1 / 60);
      out.push(`${mem.geometries}/${mem.textures}`);
    }
    return out;
  },
  __stats: async () => {
    // đo ms: vẽ liền nhiều khung rồi chờ GPU xong
    const gl = gfx.renderer.getContext(), px = new Uint8Array(4), N = 60;
    const s = draw(1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t0 = performance.now();
    for (let i = 0; i < N; i++) draw(1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { calls: s.calls, tris: s.tris, ms: +((performance.now() - t0) / N).toFixed(2), geo: gfx.renderer.info.memory.geometries };
  },
});
