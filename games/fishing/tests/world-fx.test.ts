import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ATMOS } from '../src/world/atmos.ts';
import type { Bits } from '../src/world/bits.ts';
import { buildBolt, buildSplash } from '../src/world/fx.ts';
import { buildParty } from '../src/world/party.ts';

afterEach(() => { vi.restoreAllMocks(); ATMOS.motion = 1; });

/** số giọt, màn nước, vòng đang hiện ở vài mốc sau khi gọi */
const trace = (fire: (s: ReturnType<typeof buildSplash>) => void) => {
  const s = buildSplash(), [drops, sheets, , rings] = s.meshes as THREE.Mesh[];
  const alpha = (rings as THREE.InstancedMesh).geometry.getAttribute('aA');
  fire(s);
  const out: number[][] = [];
  for (let i = 1; i <= 36; i++) {
    s.update(1 / 60, i / 60);
    let lit = 0;
    for (let k = 0; k < alpha.count; k++) if (alpha.getX(k) > 0) lit++;
    out.push([(drops.geometry as THREE.InstancedBufferGeometry).instanceCount, (sheets.geometry as THREE.InstancedBufferGeometry).instanceCount, lit]);
  }
  return out;
};

describe('bể hạt nước', () => {
  it('bốn cú cá vọt cùng cú trùm lao trong một khung không ghi đè nhau', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const burst = trace((s) => s.burst(0, 0, 1)), boss = trace((s) => s.splash(0, 0, 1));
    const all = trace((s) => { for (let i = 0; i < 4; i++) s.burst(0, 0, 1); s.splash(0, 0, 1); });
    expect(all).toEqual(burst.map((row, i) => row.map((n, j) => n * 4 + boss[i][j])));
  });
});

describe('pháo hoa', () => {
  it('quả nào cũng báo lúc bay lên, 0,6 giây sau mới nở, để tiếng rít và tiếng nổ trùng hình', () => {
    let now = 0;
    const up: { t: number; x: number }[] = [], open = new Map<number, number>(); // nở: chùm tia ở trên cao, cùng x với quả đã bay lên
    const bits = { emit: (_type: number, x: number, y: number) => { if (y > 6 && !open.has(x)) open.set(x, now); } } as unknown as Bits;
    const party = buildParty(bits, (x) => up.push({ t: now, x }));
    party.celebrate(0, -30, true);
    for (; now < 6; now += 1 / 60) party.update(1 / 60);
    expect(up.length).toBeGreaterThanOrEqual(5); expect(open.size).toBe(up.length);
    for (const s of up) expect(open.get(s.x)! - s.t).toBeCloseTo(0.6, 1);
  });
});

describe('tia sét', () => {
  const eye = new THREE.Vector3(), look = new THREE.Vector3(0, 0, -1);
  const run = (motion: number) => {
    ATMOS.motion = motion;
    const b = buildBolt(), mat = b.mesh.material as THREE.MeshBasicMaterial;
    b.update(1 / 60, 1, eye, look);
    const first = mat.opacity, shape = [...b.mesh.geometry.getAttribute('position').array];
    let t = 0;
    while (b.mesh.visible && t < 1) { b.update(1 / 60, Math.exp(-(t += 1 / 60) / 0.07), eye, look); }
    expect([...b.mesh.geometry.getAttribute('position').array]).toEqual(shape); // một lần sét một hình
    return { first, t };
  };
  it('tàn trong 0,2 đến 0,3 giây, dịu khi giảm chuyển động', () => {
    const full = run(1), calm = run(0.3);
    expect(full.t).toBeGreaterThanOrEqual(0.2);
    expect(full.t).toBeLessThanOrEqual(0.3);
    expect(calm.first).toBeCloseTo(full.first * 0.3);
  });
});
