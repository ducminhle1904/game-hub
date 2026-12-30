// Phần vẽ chạy được không cần WebGL: đồ ném không xuyên tường, tàng hình đổi sang vật liệu trong suốt đã mồi sẵn.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { DT, FX } from '../shared/config.ts';
import { buildMap, MAPS } from '../shared/maps/index.ts';
import { traceStill } from '../shared/flight.ts';
import { World } from '../shared/world.ts';
import { F } from '../shared/types.ts';
import { Actor } from '../client/src/render/actors.ts';
import { Fx, ringAt } from '../client/src/render/fx.ts';
import { fixture } from './server-fixture.ts';

const mesh = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); m.castShadow = true; return m; };
vi.mock('../client/src/render/assets.ts', () => ({
  loadModels: () => Promise.resolve(), partsOf: () => [],
  modelMesh: () => new THREE.Group().add(mesh()),
  loadChar: () => { const scene = new THREE.Group(), body = mesh(); body.name = 'Head'; const spine = new THREE.Object3D(); spine.name = 'spine'; return Promise.resolve({ scene: scene.add(body, spine), clips: new Map() }); },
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

describe('đi ngang', () => {
  it('hông xoay cho khớp hướng bước, cột sống giữ hướng nhìn, thôi đi thì về 0', async () => {
    const a = new Actor({ id: 4, team: 'hunter', skin: 0, name: 'D', x: 0, y: 0, z: 0, yaw: 0, d: null, f: F.GROUND, w: 0, hp: 100, mhp: 100 });
    a.update(DT, 0, 'prop', false, false); await new Promise((r) => setTimeout(r));
    const body = a.root.children[0], spine = a.root.getObjectByName('spine')!, q = new THREE.Quaternion(), e = new THREE.Euler();
    const yaw = () => e.setFromQuaternion(spine.getWorldQuaternion(q), 'YXZ').y;
    const run = (v: number) => { for (let i = 0; i < 60; i++) { a.s.x += v * DT; a.update(DT, 0, 'prop', false, false); expect(yaw()).toBeCloseTo(0, 5); } };
    for (const side of [1, -1]) { run(6 * side); expect(body.rotation.y).toBeCloseTo(side * (Math.PI / 2 - 1.045), 2); }
    run(0); expect(body.rotation.y).toBeCloseTo(0, 2);
  });
});

describe('tàng hình', () => {
  it('người còn hình người mờ bằng vật liệu trong suốt đã mồi, hết thì trả y như cũ', async () => {
    const guests: (() => (() => void) | null)[] = [];
    Actor.guest = (put) => guests.push(put);
    const a = new Actor({ id: 1, team: 'prop', skin: 0, name: 'A', x: 0, y: 0, z: 0, yaw: 0, d: null, f: 0, w: 0, hp: 100, mhp: 100 });
    const tick = (n: number) => { for (let i = 0; i < n; i++) a.update(DT, 0, 'prop', true, false); };
    tick(1); await new Promise((r) => setTimeout(r));
    let body: THREE.Mesh | undefined; a.root.traverse((c) => { if (c instanceof THREE.Mesh && c.geometry.type === 'BoxGeometry') body = c; });
    const solid = body!.material as THREE.Material, off = guests[0](), ghost = body!.material as THREE.Material;
    off!(); expect([ghost.transparent, body!.material, body!.castShadow]).toEqual([true, solid, true]);
    a.s.f = F.CLOAK; tick(120);
    const m = body!.material as THREE.Material;
    guests[0]()!(); // tới lượt mồi lúc đang tàng hình: không được làm người đó hiện ra
    expect([m, body!.material]).toEqual([ghost, ghost]);
    expect([m !== solid, m.transparent, m.opacity, body!.castShadow]).toEqual([true, true, expect.closeTo(0.38, 2), false]);
    a.s.f = 0; tick(120);
    expect([body!.material, solid.transparent, solid.opacity, body!.castShadow]).toEqual([solid, false, 1, true]);
  });
});

describe('hình khớp luật', () => {
  const R = (g: THREE.BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.max.x; };
  it('vòng báo tới đúng bán kính khi còn rõ, rồi mờ dần về 0', () => {
    const reach = Array.from({ length: 101 }, (_, i) => ringAt(i / 100)).find((a) => a.size >= 0.999)!;
    expect(reach.alpha).toBeGreaterThanOrEqual(0.5);
    expect(ringAt(0.97).alpha).toBeLessThan(0.05);
  });
  it('vành bẫy đúng vùng kích hoạt, vệt rìu đúng tầm và cung', () => {
    const fx = new Fx();
    fx.addTrap({ id: 1, x: 0, y: 0, z: 0, owner: 1 }, false);
    expect(R((fx.root.children.at(-1)!.children[0] as THREE.Mesh).geometry)).toBeCloseTo(FX.trap.r, 1);
    fx.swipe({ x: 0, y: 0, z: 0 }, 0);
    const o = fx.root.children.at(-1) as THREE.Mesh, p = o.geometry.getAttribute('position');
    const angles = Array.from({ length: p.count }, (_, i) => Math.atan2(p.getX(i), p.getZ(i)));
    expect(Math.max(...angles) - Math.min(...angles)).toBeCloseTo(FX.hammer.arc, 2);
    expect(o.scale.x * Math.hypot(p.getX(p.count - 1), p.getZ(p.count - 1))).toBeCloseTo(FX.hammer.range, 1);
  });
  it('nổ trên cao quá thì không vẽ vòng', () => {
    const fx = new Fx(), n = fx.root.children.length;
    fx.blastRing({ x: 0, y: 6, z: 0 }, 4, 0xffffff, 0.5);
    expect(fx.root.children.length).toBe(n);
  });
  it('vòng báo lựu đạn đứng yên đúng chỗ nổ trên cả 8 map', () => {
    let seen = 0, worst = 0;
    for (const { id } of MAPS) {
      const map = buildMap(id, 7), w = new World(map);
      for (let i = 0; i < 24; i++) {
        const a = i * 0.77, from = map.hunterSpawns[i % map.hunterSpawns.length], fx = new Fx();
        fx.cast = (o, d, len) => traceStill(w, [], new Set(), [], o, d, len);
        fx.proj(1, 'grenade', { x: from.x, y: from.y + 1.4, z: from.z }, { x: Math.cos(a) * (4 + i % 4 * 4), y: 2 + (i % 3) * 2, z: Math.sin(a) * (4 + i % 4 * 4) });
        const o = fx.root.children.at(-1)!;
        let ring: THREE.Object3D | null = null, at = new THREE.Vector3();
        for (let f = 0; f < 80; f++) {
          fx.update(DT, 0);
          const last = fx.root.children.at(-1)!;
          if (!ring && last !== o) { ring = last; at = last.position.clone(); }
          if (ring) expect(ring.position.equals(at)).toBe(true);
        }
        if (ring) { seen++; worst = Math.max(worst, Math.hypot(at.x - o.position.x, at.z - o.position.z)); expect((ring as THREE.Mesh).scale.x).toBe(FX.grenade.r); }
      }
    }
    console.log(`vòng lựu đạn: ${seen}/192 cú, lệch chỗ nổ tối đa ${worst.toFixed(3)} m`);
    expect(seen).toBeGreaterThan(150);
    expect(worst).toBeLessThan(0.3);
  });
});
