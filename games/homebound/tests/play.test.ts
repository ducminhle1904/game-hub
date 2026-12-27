import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BODY, BOSS, DAY, FOE } from '../shared/config.ts';
import { freshNodes } from '../shared/map.ts';
import { BTN } from '../shared/types.ts';
import type { CampState, SaveData, SelfState, SnapFoe, SnapLoad, SnapPlayer } from '../shared/types.ts';
import { newMove, World } from '../shared/world.ts';
import { aimAngles, aimPoint, baseOpts, bearing, hudOf, mergeSaves, Predict, readSaves, shotPath, skyOf } from '../client/src/play.ts';
import type { Seen } from '../client/src/play.ts';
import { twinkle } from '../client/src/render/camp.ts';
import { alarmBeat } from '../client/src/render/shipstage.ts';
import { bendPoint } from '../client/src/render/bend.ts';
import { Foes } from '../client/src/render/foes.ts';
import { Fx } from '../client/src/render/fx.ts';
import { flat, input } from './helpers.ts';

const load: SnapLoad = { k: 0, x: 30, y: 0, z: 0, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0 };
const player = (id: number, x: number, z: number, f = 0): SnapPlayer => ({ id, x, y: 0, z, yaw: 0, pit: 0, vx: 0, vz: 0, f, hp: 100, o2: 100, en: 100 });
const map = flat();
const camp = (o: Partial<CampState> = {}): CampState => ({
  place: 'reu', day: 1, clock: 0.1, at: 0, storm: null, raid: 0, stock: Array(9).fill(0), nodes: freshNodes(map),
  sites: Array.from({ length: 10 }, () => ({ got: Array(9).fill(0), done: 0 as const })), plots: [], ups: 0, rocks: 0, caches: 0,
  laid: [], drops: [], shield: 0, beds: [], seats: [], launch: 0, left: 0, ship: null, ...o,
});
const self = (o: Partial<SelfState> = {}): SelfState => ({ m: newMove({ x: 0, z: 0 }), rev: 0, wake: 0, pack: Array(9).fill(0), act: null, crate: -1, ...o });
const seen = (o: Partial<Seen> = {}): Seen => ({ me: 1, self: self(), players: [player(1, 0, 0)], loads: [load], camp: camp(), cine: false, ...o });

describe('phần thuần của client', () => {
  it('điểm ngắm trùng chỗ tâm màn hình trên thế giới cong, đạn từ nòng trúng đúng đó', () => {
    const w = new World(flat()), me = { x: 0, y: 0, z: 0 };
    const foe: SnapFoe = { id: 1, k: 0, x: 0, y: 0, z: 30, yaw: 0, st: 0, hp: 1 };
    const eye = { x: 0, y: 2.5, z: -4 };
    const at3 = bendPoint({ x: 0, y: FOE.h / 2, z: 30 }, eye), l = Math.hypot(at3.y - eye.y, at3.z - eye.z);
    const at = aimPoint(w, eye, { x: 0, y: (at3.y - eye.y) / l, z: (at3.z - eye.z) / l }, 4, [foe]);
    const a = aimAngles(me, at), path = shotPath(w, me, a.yaw, a.pit, [foe]);
    expect(path.hit).toBe('foe');
    expect(Math.hypot(path.to.x - at.x, path.to.y - at.y, path.to.z - at.z)).toBeLessThan(0.1);
    expect(a.dist).toBeCloseTo(Math.hypot(at.z, at.y - BODY.muzzle), 2);
  });
  it('cách đi theo snapshot giống server', () => {
    expect(baseOpts(seen()).mode).toBe('free');
    expect(baseOpts(seen()).cores).toHaveLength(1);
    expect(baseOpts(seen({ loads: [{ ...load, a: 1 }] })).mode).toBe('drag');
    expect(baseOpts(seen({ loads: [{ ...load, a: 2, b: 1 }], players: [player(1, 0, 0), player(2, 2, 0)] }))).toMatchObject({ mode: 'duo', px: 2, cores: [] });
    expect(baseOpts(seen({ self: self({ crate: 3 }) })).mode).toBe('crate');
    expect(baseOpts(seen({ self: self({ wake: 9 }) })).mode).toBe('down');
    expect(baseOpts(seen({ camp: camp({ beds: [1] }) })).mode).toBe('busy');
    expect(baseOpts(seen({ cine: true })).mode).toBe('busy');
  });
  it('bấm E cầm đồ đổi cách đi ngay input sau, giữ E làm việc thì đứng yên mà không đợi server', () => {
    const w = new World(flat()), p = new Predict();
    const s = seen({ loads: [{ ...load, x: 1, z: 0 }] }), m = newMove({ x: 0, z: 0 });
    p.sync(s, 0);
    const press = input(1, { b: BTN.USE });
    p.begin(press); p.step(w, m, press);
    expect(p.end(w, s, m, press)?.k).toBe('load');
    expect(p.optsFor(1).mode).toBe('free');
    expect(p.optsFor(2).mode).toBe('drag');
    p.sync(seen({ loads: [{ ...load, a: 1 }] }), 1);
    expect(p.optsFor(2).mode).toBe('drag');
    // mạch ngay trước mặt
    const dig = new Predict(), wn = new World(flat([], { nodes: [{ k: 'fiber', x: 0, z: 1, r: 0, s: 1 }] })), d = newMove({ x: 0, z: 0 });
    const work = seen({ loads: [], camp: camp({ nodes: '3' }) });
    dig.sync(work, 0);
    for (let q = 1; q <= 10; q++) { const i = input(q, { b: BTN.USE, mz: q > 1 ? 1 : 0 }); dig.begin(i); dig.step(wn, d, i); dig.end(wn, work, d, i); }
    expect(dig.optsFor(10).mode).toBe('busy');
    expect(d.z).toBe(0);
    const off = input(11, { mz: 1 }); dig.begin(off); dig.step(wn, d, off);
    expect(d.z).toBeGreaterThan(0);
  });
  it('la bàn, giờ trời và bão', () => {
    expect(bearing({ x: 0, z: 0 }, { x: -5, z: 0 }, 0)).toBeCloseTo(Math.PI / 2);
    const sky = { clock: 0, night: 0, storm: 0, inside: false };
    expect(skyOf(null, 0, sky)).toMatchObject({ inside: true, night: 0 });
    expect(skyOf(camp({ clock: 0.1, at: 0 }), DAY / 2, sky).clock).toBeCloseTo(0.6);
    expect(skyOf(camp({ clock: 0.75 }), 0, sky).night).toBe(1);
    expect(skyOf(camp({ storm: { at: 0, until: 80 } }), 20, sky).storm).toBe(1);
  });
  it('đổi trạng thái thành HUD', () => {
    const w = new World(flat()), base = { w, foes: [], m: newMove({ x: 0, z: 0 }), now: 10, yaw: 0, en: 55.4, names: (id: number) => `bạn ${id}`, aiming: false, blocked: false, target: null };
    const h = hudOf({ ...base, s: seen({ camp: camp({ storm: { at: 40, until: 120 }, raid: 3 }) }) });
    expect(h).toMatchObject({ en: 55, air: true, raid: 3, storm: 30, boss: -1, shield: -1, count: -1, down: 0, strain: -1 });
    expect(h.goal).not.toBe('');
    expect(hudOf({ ...base, s: seen({ self: self({ wake: 15, rev: 0.5 }) }) })).toMatchObject({ goal: '', down: 5, hold: 0.5 });
    expect(hudOf({ ...base, s: seen({ camp: camp({ launch: 1, left: 42 }) }) })).toMatchObject({ count: 42 });
  });
  it('gộp bản lưu: tối đa ba hành trình, mới nhất trước, bản hỏng bị bỏ riêng', () => {
    const s = (id: string, at: number) => ({ id, at }) as SaveData;
    const list = [s('a', 1), s('b', 2), s('c', 3)].reduce(mergeSaves, [] as SaveData[]);
    expect(mergeSaves(list, s('d', 4)).map((x) => x.id)).toEqual(['d', 'c', 'b']);
    expect(mergeSaves(list, s('a', 5)).map((x) => x.id)).toEqual(['a', 'c', 'b']);
    const parse = (v: unknown) => { const x = v as SaveData; if (!x.id) throw new Error('hỏng'); return x; };
    expect(readSaves(JSON.stringify([s('a', 1), {}, s('b', 2)]), parse).map((x) => x.id)).toEqual(['b', 'a']);
    expect(readSaves('{không phải json', parse)).toEqual([]);
    expect(readSaves(null, parse)).toEqual([]);
  });
});

describe('Mẹ Gai giậm khi snapshot vẽ trễ', () => {
  it('không loé mũi tên hay dáng lao, cú lao thật sau đó vẫn báo', async () => {
    const foes = new Foes();
    await foes.load(); // không có model ở đây: khối thay thế
    const v = foes as unknown as { bossWarn: { mesh: { visible: boolean; geometry: { attributes: { position: { array: Float32Array } } } } }; puppets: { root: { scale: { z: number } } }[][] };
    const arrow = () => v.bossWarn.mesh.geometry.attributes.position.array.some((n) => n !== 0);
    const snap = (st: SnapFoe['st']): SnapFoe[] => [{ id: 7, k: 3, x: 0, y: 0, z: 0, yaw: 0, st, hp: 1 }];
    for (const delay of [0, 0.12, 0.25]) {
      foes.clear(); foes.update(snap(0), 1 / 60);
      foes.slam(7, BOSS.slamTele);
      // server: st 2 trong slamTele, st 3 thêm 0,2 giây; client thấy trễ delay
      for (let t = 0; t < 2; t += 1 / 60) {
        const at = t - delay;
        foes.update(snap(at < 0 ? 0 : at < BOSS.slamTele ? 2 : at < BOSS.slamTele + 0.2 ? 3 : 0), 1 / 60);
        expect(arrow(), `trễ ${delay}, giây ${t.toFixed(2)}`).toBe(false);
        expect(v.puppets[3][0].root.scale.z).toBeLessThan(1.25);
      }
      foes.update(snap(2), 1 / 60);
      expect(arrow()).toBe(true);
    }
  });
});

describe('phản hồi trúng đạn và sóng nổ', () => {
  it('bắn liên tục: Mẹ Gai chớp thân không quá 2 lần một giây nhưng phát nào cũng giật; Gai không quá 3 lần, đỉnh 0,5, tắt trong 80 ms', async () => {
    const foes = new Foes();
    await foes.load();
    const v = foes as unknown as { puppets: { body: { r: number }; root: { rotation: { x: number } } }[][]; gaiFx: { getY(i: number): number } };
    const snap: SnapFoe[] = [{ id: 7, k: 3, x: 0, y: 0, z: 0, yaw: 0, st: 0, hp: 1 }, { id: 8, k: 0, x: 3, y: 0, z: 0, yaw: 0, st: 0, hp: 1 }];
    foes.update(snap, 1 / 60);
    let flashes = 0, jolts = 0, was = 0, gai = 0, gaiWas = 0, peak = 0;
    for (let i = 0; i < 120; i++) {
      if (i % 12 === 0) { foes.hit(7); foes.hit(8); }
      foes.update(snap, 1 / 60);
      const lit = v.puppets[3][0].body.r;
      if (lit > was + 0.05) flashes++;
      was = lit;
      const g = v.gaiFx.getY(0);
      if (g > gaiWas + 0.05) gai++;
      gaiWas = g; peak = Math.max(peak, g);
      if (i % 12 === 0 && v.puppets[3][0].root.rotation.x < -0.05) jolts++;
      if (i % 12 === 5) expect(g).toBe(0);
    }
    expect(flashes).toBeGreaterThan(0);
    expect(flashes).toBeLessThanOrEqual(4);
    expect(jolts).toBe(10);
    expect(gai).toBeGreaterThanOrEqual(4); expect(gai).toBeLessThanOrEqual(6);
    expect(peak).toBeGreaterThan(0.35); expect(peak).toBeLessThanOrEqual(0.6);
  });
  it('vòng nổ và sóng đất không vượt bán kính sát thương', () => {
    const fx = new Fx(), cam = new THREE.PerspectiveCamera();
    const v = fx as unknown as { waves: { mesh: { getMatrixAt(i: number, m: THREE.Matrix4): void } }; earth: { mesh: { geometry: { attributes: { position: { array: Float32Array } } } } } };
    fx.boom({ x: 0, y: 0, z: 0 }, 3.6); fx.quake({ x: 0, y: 0, z: 0 }, 6);
    const M = new THREE.Matrix4();
    let ring = 0, earth = 0;
    for (let i = 0; i < 60; i++) {
      fx.update(1 / 60, cam);
      v.waves.mesh.getMatrixAt(0, M); ring = Math.max(ring, M.elements[0]);
      const a = v.earth.mesh.geometry.attributes.position.array;
      for (let j = 0; j < a.length; j += 3) earth = Math.max(earth, Math.hypot(a[j], a[j + 2]));
    }
    expect(ring).toBeGreaterThan(3.2); expect(ring).toBeLessThanOrEqual(3.6 + 1e-6);
    expect(earth).toBeGreaterThan(5.4); expect(earth).toBeLessThanOrEqual(6 + 1e-6);
  });
  it('cây chín lấp lánh cùng nhịp ở 30, 60, 144 khung', () => {
    for (const hz of [30, 60, 144]) {
      let n = 0;
      // số "ngẫu nhiên" rải đều để đếm được chính xác
      for (let i = 0; i < hz * 100; i++) if (twinkle(1 / hz, (i * 0.6180339887) % 1)) n++;
      expect(Math.abs(n / 100 - 2.4)).toBeLessThan(0.24);
    }
  });
  it('giảm chuyển động thì đèn báo động gần như không dao động, chế độ thường giữ nguyên', () => {
    const calm = Array.from({ length: 600 }, (_, i) => alarmBeat(i / 60, 0.9, true));
    expect(Math.max(...calm) - Math.min(...calm)).toBeLessThan(0.2);
    expect(Math.min(...calm)).toBeGreaterThan(0.5);
    expect(alarmBeat(1, 0.9, false)).toBeCloseTo(0.5 + 0.5 * Math.sin(8.5));
  });
  it('tia trúng người tắt trong 250 ms và bay về phía kẻ đánh', () => {
    const fx = new Fx(), cam = new THREE.PerspectiveCamera(), M = new THREE.Matrix4();
    const sparks = (fx as unknown as { sparks: { mesh: THREE.InstancedMesh; live: number } }).sparks;
    fx.hit({ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 });
    fx.update(1 / 60, cam);
    expect(sparks.live).toBeGreaterThan(5);
    for (let i = 0; i < sparks.live; i++) { sparks.mesh.getMatrixAt(i, M); expect(M.elements[12]).toBeGreaterThan(0); }
    for (let i = 0; i < 15; i++) fx.update(1 / 60, cam);
    expect(sparks.live).toBe(0);
  });
});
