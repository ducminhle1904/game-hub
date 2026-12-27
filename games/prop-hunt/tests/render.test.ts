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
