// Phần vẽ chạy được không cần WebGL: đồ ném không xuyên tường, tàng hình đổi sang vật liệu trong suốt đã mồi sẵn.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { DT } from '../shared/config.ts';
import { traceStill } from '../shared/flight.ts';
import { World } from '../shared/world.ts';
import { F } from '../shared/types.ts';
import { Actor } from '../client/src/render/actors.ts';
import { Fx } from '../client/src/render/fx.ts';
import { fixture } from './server-fixture.ts';

const mesh = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.castShadow = true; return m; };
vi.mock('../client/src/render/assets.ts', () => ({
  loadModels: () => Promise.resolve(), partsOf: () => [],
  modelMesh: () => new THREE.Group().add(mesh()),
  loadChar: () => { const scene = new THREE.Group(), body = mesh(); body.name = 'Head'; return Promise.resolve({ scene: scene.add(body), clips: new Map() }); },
}));

describe('đồ ném phía vẽ', () => {
  it('nảy khỏi tường như server, không bay xuyên', () => {
    const w = new World(fixture(1)), fx = new Fx(); // tường ở z = -10, dày 0,5
    fx.cast = (o, d, len) => traceStill(w, [], new Set(), [], o, d, len);
    fx.proj(1, 'grenade', { x: 0, y: 1.4, z: -5 }, { x: 0, y: 3, z: -18 });
    const o = fx.root.children.at(-1)!;
    let min = 0;
    for (let i = 0; i < 80; i++) { fx.update(DT, 0); min = Math.min(min, o.position.z); }
    expect(min).toBeGreaterThan(-9.8);
    expect(o.position.z).toBeGreaterThan(min + 0.5);
  });
});

describe('đồ giả nhún', () => {
  it.each([30, 60, 144])('%i khung/giây: không nhảy quá một nấc, dừng 0,15 s là khít đồ thật', async (hz) => {
    const a = new Actor({ id: 2, team: 'prop', skin: 0, name: 'B', x: 0, y: 0, z: 0, yaw: 1, d: 'dun/chair', f: F.GROUND, w: 0, hp: 100, mhp: 100 });
    a.update(1 / hz, 0, 'hunter', false, false); await new Promise((r) => setTimeout(r));
    const g = a.root.children[1];
    let prev = 0, jump = 0, top = 0;
    const tick = (sec: number, v: number) => { for (let i = 0; i < Math.round(sec * hz); i++) { a.s.x += v / hz; a.update(1 / hz, 0, 'hunter', false, false); jump = Math.max(jump, Math.abs(g.position.y - prev)); prev = g.position.y; top = Math.max(top, prev); } };
    // dừng ở nhiều pha khác nhau của cú nhún
    for (const run of [0.6, 0.65, 0.7, 0.75]) {
      tick(run, 4); tick(0.15 + 1 / hz, 0);
      expect([g.position.y, g.rotation.x, g.rotation.z, g.rotation.y]).toEqual([0, 0, 0, 1]);
    }
    expect(top).toBeGreaterThan(0.2);
    if (hz === 60) expect(jump).toBeLessThanOrEqual(0.05);
  });
});

describe('đồ giả nhún giữa các máy', () => {
  it('cùng thời điểm thì cùng độ cao và góc ở 30, 60, 144 khung/giây', async () => {
    const trace = async (hz: number) => {
      const a = new Actor({ id: 3, team: 'prop', skin: 0, name: 'C', x: 0, y: 0, z: 0, yaw: 0, d: 'dun/chair', f: F.GROUND, w: 0, hp: 100, mhp: 100 });
      a.update(1 / hz, 0, 'hunter', false, false); await new Promise((r) => setTimeout(r));
      const g = a.root.children[1], out: number[] = [];
      for (let i = 0; i < hz; i++) { if (i < (hz * 2) / 3) a.s.x += 4 / hz; a.update(1 / hz, 0, 'hunter', false, false); if ((i + 1) % (hz / 6) === 0) out.push(g.position.y, g.rotation.x, g.rotation.z); }
      return out;
    };
    const base = await trace(60);
    for (const hz of [30, 144]) (await trace(hz)).forEach((v, i) => expect(Math.abs(v - base[i])).toBeLessThan(0.009));
  });
});

describe('đồ ném, bẫy, vật phẩm', () => {
  it('vệt dày như nhau ở 30, 60, 144 khung/giây', () => {
    const count = (hz: number) => {
      const fx = new Fx(); fx.proj(1, 'orb', { x: 0, y: 1, z: 0 }, { x: 4, y: 0, z: 0 });
      for (let i = 0; i < hz / 5; i++) fx.update(1 / hz, 0);
      return (fx as unknown as { sparks: { list: unknown[] } }).sparks.list.length;
    };
    for (const hz of [30, 144]) expect(Math.abs(count(hz) - count(60))).toBeLessThanOrEqual(1);
    expect(count(60)).toBe(12);
  });
  it('dùng chung vật liệu đã mồi, bỏ đi không huỷ', () => {
    const fx = new Fx(), used = () => { const l = new Set<THREE.Material>(); fx.root.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) l.add(o.material as THREE.Material); }); return l; };
    const warm = new Set<THREE.Material>(); fx.warmGroup().traverse((o) => { if (o instanceof THREE.Mesh) warm.add(o.material as THREE.Material); });
    fx.proj(1, 'orb', { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 }); fx.addTrap({ id: 2, x: 0, y: 0, z: 0, owner: 0 }, true); fx.addPickup({ id: 3, kind: 'heal', x: 0, y: 0, z: 0 });
    const mine = [...used()].filter((m) => warm.has(m)), dropped = vi.fn();
    expect(mine.length).toBe(6); // cầu, hai của bẫy, ba của vật phẩm
    for (const m of mine) m.addEventListener('dispose', dropped);
    fx.projEnd(1); fx.removeTrap(2); fx.removePickup(3); fx.clear();
    expect(dropped).not.toHaveBeenCalled();
  });
});

describe('tàng hình', () => {
  it('người còn hình người mờ bằng vật liệu trong suốt đã mồi, hết thì trả y như cũ', async () => {
    const warmed = new Set<boolean>();
    Actor.warm = (o) => { o.traverse((c) => { if (c instanceof THREE.Mesh) warmed.add((c.material as THREE.Material).transparent); }); return Promise.resolve(); };
    const a = new Actor({ id: 1, team: 'prop', skin: 0, name: 'A', x: 0, y: 0, z: 0, yaw: 0, d: null, f: 0, w: 0, hp: 100, mhp: 100 });
    const tick = (n: number) => { for (let i = 0; i < n; i++) a.update(DT, 0, 'prop', true, false); };
    tick(1); await new Promise((r) => setTimeout(r));
    expect([...warmed].sort()).toEqual([false, true]);
    let body: THREE.Mesh | undefined; a.root.traverse((c) => { if (c instanceof THREE.Mesh && c.geometry.type === 'BoxGeometry') body = c; });
    const solid = body!.material as THREE.Material;
    a.s.f = F.CLOAK; tick(120);
    const m = body!.material as THREE.Material;
    expect([m !== solid, m.transparent, m.opacity, body!.castShadow]).toEqual([true, true, expect.closeTo(0.38, 2), false]);
    a.s.f = 0; tick(120);
    expect([body!.material, solid.transparent, solid.opacity, body!.castShadow]).toEqual([solid, false, 1, true]);
  });
});
