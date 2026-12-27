// Trang xem trại và mạch: trạng thái giả, không cần server. ?scene=day1|mid|full, cam=x,y,z,lx,ly,lz, clock, shield, parts, launch, bar=0. Kéo chuột để xoay, lăn để tiến lùi.
import * as THREE from 'three';
import { ITEMS, N_ITEMS, NODES, SITES, siteIndex, type SiteId } from '../../shared/data.ts';
import { buildMap, freshNodes } from '../../shared/map.ts';
import { nightOf } from '../../shared/state.ts';
import type { CampState } from '../../shared/types.ts';
import { Camp } from './render/camp.ts';
import { Gfx } from './render/gfx.ts';
import { Props } from './render/props.ts';
import { Stage } from './render/stage.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => +(q.get(k) ?? d);
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const map = buildMap(num('seed', 7)), gfx = new Gfx($<HTMLCanvasElement>('view')), stage = new Stage(), camp = new Camp(), props = new Props();
if (q.get('bar') === '0') $('bar').style.display = 'none';

const costOf = (i: number) => Object.entries(SITES[i].cost as Record<string, number>).flatMap(([id, n]) => Array<number>(n).fill(ITEMS.findIndex((x) => x.id === id)));
const fresh = (): CampState => ({
  place: 'reu', day: 1, clock: 0.3, at: 0, storm: null, raid: 0, stock: Array(N_ITEMS).fill(0), nodes: freshNodes(map),
  sites: SITES.map(() => ({ got: Array(N_ITEMS).fill(0), done: 0 as 0 | 1 })), plots: map.plots.map(() => ({ k: -1, g: 0 })),
  ups: 0, rocks: 0, caches: 0, laid: [], drops: [], shield: 0, beds: [], seats: [], launch: 0, left: 0, ship: null,
});
let s = fresh(), powered = false;
const parts = [false, false, false];
const finish = (...ids: SiteId[]) => { for (const id of ids) { const i = siteIndex(id); s.sites[i].done = 1; for (const k of costOf(i)) s.sites[i].got[k]++; } };
const give = (id: SiteId, n: number) => { const i = siteIndex(id); s.sites[i].got.fill(0); for (const k of costOf(i).slice(0, n)) s.sites[i].got[k]++; };
function scene(name: string): void {
  s = fresh(); powered = name !== 'day1'; parts.fill(false);
  if (name === 'mid') { finish('bench', 'dome', 'garden', 'pump1'); give('shield', 5); give('frame', 9); give('radar', 3); plant(); }
  if (name === 'full') { finish(...SITES.map((d) => d.id)); s.shield = 100; parts.fill(true); plant(); }
  if (powered) s.laid = [{ id: 1, k: 'lamp', x: -4, z: 3, until: 1e9 }, { id: 2, k: 'lamp', x: 5, z: -4, until: 1e9 }, { id: 3, k: 'hop', x: 3, z: -3, until: 1e9 }];
}
function plant(): void { const k = (id: string) => ITEMS.findIndex((x) => x.id === id); s.plots = [[k('hop'), 0.15], [k('lamp'), 0.6], [k('boom'), 1], [k('berry'), 1], [k('lamp'), 1], [-1, 0]].map(([k, g]) => ({ k, g })); }
scene(q.get('scene') ?? 'day1');
if (q.has('shield')) s.shield = num('shield', 100);
if (q.has('parts')) { parts.forEach((_, i) => (parts[i] = i < num('parts', 0))); }
if (q.has('launch')) { s.launch = num('launch', 0) as 0; s.left = 20; }
const slider = { clock: num('clock', 0.25) };

gfx.scene.add(stage.root, camp.root, props.root);
const sync = (first: boolean) => { camp.sync(s, first); props.sync(s, first); parts.forEach((on, i) => camp.docked(i + 1, on)); };
async function build() { await camp.build(map); await props.build(map); camp.power(powered, true); sync(true); }
await stage.build(map);
await build();

// bảng điều khiển
const ctl = $('ctl');
const row = (label: string, type: 'range' | 'checkbox', max: number, value: number, on: (v: number) => void, step = 1) => {
  const l = document.createElement('label'), i = document.createElement('input');
  i.type = type; i.max = String(max); i.step = String(step); i.value = String(value); i.checked = !!value;
  i.oninput = () => on(type === 'checkbox' ? +i.checked : +i.value);
  l.append(label, i); ctl.append(l);
};
for (const name of ['day1', 'mid', 'full']) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { scene(name); camp.power(powered, true); sync(true); }; ctl.append(b); }
row('Giờ', 'range', 0.999, slider.clock, (v) => (slider.clock = v), 0.005);
row('Có điện', 'checkbox', 1, +powered, (v) => { powered = !!v; camp.power(powered, false); });
row('Khiên', 'range', 100, s.shield, (v) => { s = { ...s, shield: v }; sync(false); });
SITES.forEach((d, i) => {
  const cost = costOf(i);
  row(`${d.name} ${d.id}`, 'range', cost.length, 0, (v) => {
    const got = Array<number>(N_ITEMS).fill(0);
    for (const k of cost.slice(0, v)) got[k]++;
    const added = got.findIndex((n, k) => n > s.sites[i].got[k]);
    s = { ...s, sites: s.sites.map((x, j) => (j === i ? { got, done: 0 } : x)) };
    sync(false);
    if (added >= 0) camp.put(i, added, { x: 0, y: 0, z: 0 });
  });
  row(`xong ${d.id}`, 'checkbox', 1, s.sites[i].done, (v) => { s = { ...s, sites: s.sites.map((x, j) => (j === i ? { got: x.got, done: v as 0 | 1 } : x)) }; sync(false); });
});
['buồng lái', 'động cơ', 'pin'].forEach((n, i) => row(n, 'checkbox', 1, +parts[i], (v) => { parts[i] = !!v; camp.docked(i + 1, parts[i]); }));
row('Hâm máy', 'range', 3, s.launch, (v) => { s = { ...s, launch: v as 0, left: 20 }; sync(false); });
row('Lớn cây', 'range', 1, 0, (v) => { s = { ...s, plots: s.plots.map((p) => ({ k: p.k < 0 ? 5 : p.k, g: v })) }; sync(false); }, 0.05);
row('Đào hết mạch', 'checkbox', 1, 0, (v) => { s = { ...s, nodes: v ? '0'.repeat(map.nodes.length) : freshNodes(map) }; sync(false); });
row('Vỡ đá, mở kho', 'checkbox', 1, 0, (v) => { s = { ...s, rocks: v ? 7 : 0, caches: v ? 7 : 0 }; sync(false); });

const look = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3(0, 14, -24), cam = q.get('cam')?.split(',').map(Number);
if (cam) { eye.set(cam[0], cam[1], cam[2]); look.set(cam[3], cam[4], cam[5]); }
addEventListener('mousemove', (e) => { if (e.buttons & 1 && e.target instanceof HTMLCanvasElement) eye.sub(look).applyAxisAngle(gfx.camera.up, -e.movementX * 0.005).add(look); });
addEventListener('wheel', (e) => { if (e.target instanceof HTMLCanvasElement) eye.sub(look).multiplyScalar(1 + Math.sign(e.deltaY) * 0.1).add(look); });
addEventListener('resize', () => gfx.resize());

let last = performance.now(), frames = 0, cpu = 0, peak = 0;
const walkers = [look];
function frame(ms: number) {
  const dt = Math.min(0.05, (ms - last) / 1000), t = ms / 1000; last = ms; frames++;
  gfx.camera.position.copy(eye); gfx.camera.lookAt(look); gfx.camera.updateMatrixWorld();
  const clock = slider.clock, sky = { clock, night: nightOf(clock), storm: 0, inside: false };
  gfx.sky(sky);
  stage.update(t, dt, sky, gfx.camera.position, walkers);
  const t0 = performance.now();
  camp.update(t, dt, t, sky, look); props.update(t, dt, t, sky);
  const used = performance.now() - t0;
  if (frames > 30) { cpu += (used - cpu) * 0.05; peak = Math.max(peak, used); }
  gfx.render(dt, look);
  if (frames % 20 === 0) $('info').textContent = `${gfx.renderer.info.render.calls} draw, ${(gfx.renderer.info.render.triangles / 1000).toFixed(0)}k tam giác, update ${cpu.toFixed(2)} ms`;
  if (frames === 30) document.title = 'ready';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
Object.assign(window, { __camp: {
  map, camp, props,
  get state() { return s; },
  set(next: Partial<CampState>) { s = { ...s, ...next }; sync(false); },
  view(c: number[], clock?: number) { eye.set(c[0], c[1], c[2]); look.set(c[3], c[4], c[5]); if (clock !== undefined) slider.clock = clock; },
  give(id: SiteId, n: number) { give(id, n); sync(true); },
  finish(id: SiteId) { finish(id); s = { ...s }; sync(false); },
  nodes: NODES,
  /** số lượt vẽ và tam giác của riêng Camp và Props (kể cả bóng): hiệu giữa có và không */
  async cost() {
    const read = async () => { await wait(250); return { ...gfx.renderer.info.render }; };
    const all = await read(); camp.root.visible = props.root.visible = false;
    const none = await read(); camp.root.visible = props.root.visible = true;
    return { calls: all.calls - none.calls, triangles: all.triangles - none.triangles, updateMs: +cpu.toFixed(3), peakMs: +peak.toFixed(2) };
  },
  async cycle(n = 5) {
    const out: { geometries: number; textures: number }[] = [];
    for (let i = 0; i < n; i++) { camp.dispose(); props.dispose(); await build(); await wait(500); out.push({ ...gfx.renderer.info.memory }); }
    return out;
  },
} });
