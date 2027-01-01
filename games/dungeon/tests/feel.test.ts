import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Actor, Actors } from '../client/src/render/actors.ts';
import { Fx } from '../client/src/render/fx.ts';
import { createJuice } from '@hub/core/juice.ts';
import { Flare } from '@hub/core/render/flare.ts';
import { Shaker } from '@hub/core/render/shake.ts';
import { MOMENTS } from '../client/src/feel.ts';
import { contactSpeed, HEROES, loadRigs } from '../client/src/render/rigs.ts';
import { SeerGrid } from '../client/src/render/stage-grid.ts';
import { curtains } from '../client/src/render/stage-sleep.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { cleave } from '../shared/config.ts';
import type { ClassId, GameEvent } from '../shared/types.ts';
import type { FxCtx } from '../client/src/contracts.ts';
import { Teles } from '../client/src/render/tele.ts';
import { Ribbons } from '../client/src/render/trails.ts';

// core gắn nghe sự kiện trang ngay lúc import
vi.hoisted(() => { const g = globalThis as Record<string, unknown>; g.addEventListener ??= () => {}; g.screen ??= {}; g.document ??= { addEventListener: () => {} }; });

describe('phần hình', () => {
  it('màn trướng của Điện Ngủ: vào lại tầng không dựng thêm hình và vật liệu', () => {
    // `dispose()` của InstancedMesh không bỏ hai thứ này: mỗi tầng một bộ mới là bộ nhớ tăng mãi
    const first = curtains(buildFloor(2, 1, 1, 2)); first.dispose();
    const again = curtains(buildFloor(2, 9, 4, 2));
    expect([again.geometry === first.geometry, again.material === first.material]).toEqual([true, true]);
    expect(again.count).toBeGreaterThan(0);
  });
  it('sải chân chỉ đo lúc bàn chân sát đất, khung đang nhấc không kéo số xuống', () => {
    // 10 khung chạm đất lùi 3 m/s, 30 khung nhấc chân lùi chậm 0,5 m/s
    const foot: { y: number; z: number }[] = [];
    let z = 0;
    for (let i = 0; i < 40; i++) { foot.push({ y: i < 10 ? 0 : 0.3, z }); z -= (i < 9 ? 3 : 0.5) * 0.1; }
    expect(contactSpeed([foot], 0.1)).toBeCloseTo(3);
  });
  it('chông phòng tiên tri không bị cắt khi nhìn vào lưới, vẫn bị cắt khi ở phòng khác', () => {
    const grid = new SeerGrid({ kind: 'seer', x0: 40, z0: 40, nx: 4, nz: 5, size: 2, dir: 1 } as ConstructorParameters<typeof SeerGrid>[0]);
    const spikes = grid.root.children[2] as THREE.InstancedMesh;
    const sees = (x: number, z: number) => {
      const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200);
      cam.position.set(x, 20, z + 14); cam.lookAt(x, 0, z); cam.updateMatrixWorld();
      return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsObject(spikes);
    };
    expect([sees(44, 45), sees(-40, -40)]).toEqual([true, false]);
  });
  it('rung 0 thì hình đứng yên, giảm chuyển động còn 30%', () => {
    const moved = (amount: number, calm: boolean) => {
      vi.spyOn(Math, 'random').mockReturnValue(0.9);
      const shaker = new Shaker(), cam = new THREE.PerspectiveCamera();
      createJuice({ pipe: { shaker, flare: new Flare() }, camera: cam, moments: MOMENTS, ear: () => ({ x: 0, z: 0 }), amount: () => amount, calm: () => calm }).fire('castM', { at: { x: 0, z: 0 } });
      vi.restoreAllMocks();
      return shaker.push(cam) ? Math.hypot(cam.projectionMatrix.elements[8], cam.projectionMatrix.elements[9]) : 0;
    };
    expect(moved(0, false)).toBe(0);
    expect(moved(1, false)).toBeGreaterThan(0);
    expect(moved(1, true)).toBeCloseTo(moved(1, false) * 0.3);
  });
  /** chạy một sự kiện qua `Fx` thật, ghi khung nào có rung chớp và khung nào có tiếng */
  const play = (e: Partial<GameEvent> & { k: string }, sec: number, o: { cls?: ClassId; me?: number; soft?: boolean } = {}) => {
    const log: { at: number; what: string; k?: number }[] = [], fx = new Fx(), cam = new THREE.PerspectiveCamera();
    let now = 0;
    const ctx = {
      juice: { fire: (what: string, c: { k?: number }) => log.push({ at: now, what, k: c.k }) }, play: (what: string) => log.push({ at: now, what }), stage: { boom() {} },
      actors: { head: (_i: number, _f: boolean, out: THREE.Vector3) => out.set(0, 2, 0), hand: (_i: number, out: THREE.Vector3) => out.set(0, 1, 0) }, me: o.me ?? 1, clsOf: () => o.cls ?? 'mage', now: () => now,
    } as unknown as FxCtx;
    fx.soft = !!o.soft;
    fx.event(e as GameEvent, ctx);
    for (; now < sec; now += 1 / 60) fx.update(1 / 60, now, cam, 1);
    return log;
  };
  it('vòng và dải ngắm đang hồi: xám, không đỏ, cách sọc cam của vùng báo từ 30 ΔE ở cả ba kiểu nhìn', () => {
    const inks = (ok: boolean) => {
      const fx = new Fx(), own = fx as unknown as { over: { push(...a: number[]): void }; rib: { add(...a: number[]): void } }, out: number[] = [];
      vi.spyOn(own.over, 'push').mockImplementation((...a) => void out.push(a[5])); vi.spyOn(own.rib, 'add').mockImplementation((...a) => void out.push(a[1]));
      for (const line of [undefined, { yaw: 0, l: 8, w: 1 }]) { fx.aim({ x: 0, z: 0, r: 3, ok, line }); fx.update(1 / 60, 1, new THREE.PerspectiveCamera(), 1); }
      return [...new Set(out)];
    };
    // Viénot 1999, tính trên màu tuyến tính
    const SEE = { thường: [1, 0, 0, 0, 1, 0, 0, 0, 1], 'mù đỏ': [0.11238, 0.88762, 0, 0.11238, 0.88762, 0, 0.00401, -0.00401, 1], 'mù lục': [0.29275, 0.70725, 0, 0.29275, 0.70725, 0, -0.02234, 0.02234, 1] };
    const lab = (c: THREE.Color, m: number[]) => {
      const [r, g, b] = [0, 3, 6].map((i) => Math.min(1, Math.max(0, m[i] * c.r + m[i + 1] * c.g + m[i + 2] * c.b))), f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
      const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
      return new THREE.Vector3(116 * y - 16, 500 * (x - y), 200 * (y - z));
    };
    const stripe = new THREE.Color(1, 0.2, 0.02), wait = inks(false), ready = inks(true);
    expect([wait.length, ready.length]).toEqual([1, 1]); expect(wait).not.toEqual(ready);
    const c = new THREE.Color(wait[0]);
    expect(c.r).toBeLessThanOrEqual(Math.min(c.g, c.b));
    for (const [eye, m] of Object.entries(SEE)) expect(lab(c, m).distanceTo(lab(stripe, m)), eye).toBeGreaterThanOrEqual(30);
  });
  it('bóng và viền của tướng vẽ bằng lưới nhẹ, lượt vẽ hình vẫn đủ tam giác', async () => {
    vi.stubGlobal('fetch', async (r: Request | string) => new Response(readFileSync(new URL(`../../../packages/assets/public${new URL(typeof r === 'string' ? r : r.url, 'http://x').pathname}`, import.meta.url))));
    vi.stubGlobal('self', globalThis); vi.stubGlobal('ProgressEvent', class {}); vi.stubGlobal('Request', class { url: string; constructor(u: string) { this.url = u; } });
    try {
      await loadRigs([HEROES.warrior]);
      const a = new Actor(HEROES.warrior, true), g = a.mesh.geometry, drawn = (o: THREE.BufferGeometry) => Math.min(o.drawRange.count, o.index!.count - o.drawRange.start) / 3, full = drawn(g);
      const hook = [null, null, null, null, g, null, null] as unknown as Parameters<THREE.Mesh['onBeforeShadow']>;
      a.mesh.onBeforeShadow(...hook); const shadow = drawn(g); a.mesh.onAfterShadow(...hook);
      expect(full).toBeGreaterThan(11_000); expect(drawn(g)).toBe(full);
      // bóng và hai lớp hiện xuyên lửa của bốn người
      expect(shadow).toBeGreaterThan(1000); expect(4 * (shadow + a.veiled()!.reduce((n, m) => n + drawn(m.geometry), 0))).toBeLessThan(45_000);
    } finally { vi.unstubAllGlobals(); }
  });
  it('một vụ nổ bán kính 3 m không quá 30 nghìn tam giác', () => {
    const fx = new Fx(), blast = (fx as unknown as { blast: { mesh: THREE.Object3D; burst(x: number, z: number, r: number): void; update(dt: number): void } }).blast;
    let most = 0;
    blast.burst(0, 0, 3);
    for (let i = 0; i < 60; i++) { let n = 0; blast.update(1 / 60); blast.mesh.traverse((o) => { const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry; n += (g.attributes.position.count / 3) * g.instanceCount; }); most = Math.max(most, n); }
    expect(most).toBeGreaterThan(5000); expect(most).toBeLessThan(30_000);
  });
  it('mọi lớp lửa, khói, băng, tia đều biết chỗ đang báo đòn để nhường', () => {
    const fx = new Fx(), own = fx as unknown as Record<string, { mesh?: THREE.Object3D; root?: THREE.Object3D }>, blind: string[] = [];
    for (const k of ['under', 'over', 'parts', 'rib', 'slash', 'blast', 'chariots']) (own[k].mesh ?? own[k].root)!.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined, s = { uniforms: { ...m?.uniforms }, vertexShader: '', fragmentShader: '' };
      if (m && !m.uniforms) m.onBeforeCompile(s as never, null as never);
      if (m && !('uTeleN' in s.uniforms)) blind.push(k);
    });
    expect(blind).toEqual([]);
  });
  it('cú nổ tới sau thì tiếng, rung và chớp ra cùng một khung', () => {
    const skill = { k: 'skill', id: 1, n: 0, q: 0, x: 0, z: 0, ax: 0, az: 5 } as const, boss = { k: 'boss', id: 9, n: 1 } as const;
    const cases: [Partial<GameEvent> & { k: string }, string, string, number][] = [
      [{ ...skill, s: 'q', el: 'fire' }, 'castM', 'burstFire', 0.55], [{ ...skill, s: 'q', el: 'ice' }, 'castM', 'burstIce', 0.55], [{ ...skill, s: 'q', el: 'shock' }, 'castM', 'burstShock', 0.55],
      [{ ...boss, what: 'join' }, 'castL', 'bossCrash', 0.55], [{ ...boss, what: 'dead' }, 'bossDead', 'bossBlast', 1.6],
    ];
    for (const [e, moment, sound, when] of cases) {
      const log = play(e, 2), a = log.filter((l) => l.what === moment), b = log.filter((l) => l.what === sound);
      expect([a.length, b.length], sound).toEqual([1, 1]);
      expect(a[0].at, sound).toBe(b[0].at); expect(Math.abs(a[0].at - when), sound).toBeLessThan(0.034);
    }
  });
  it('xe rồng xuất phát và sét Zeus giáng: tiếng và khoảnh khắc ra đúng khung có `teleEnd`', () => {
    for (const [shape, el, moment, sound] of [[{ k: 'line', l: 14, w: 3.5 }, 'fire', 'ride', 'chariot'], [{ k: 'circle', r: 4 }, 'shock', 'zeus', 'thunder']] as const) {
      const log: string[] = [], fx = new Fx();
      const ctx = { juice: { fire: (what: string) => log.push(what) }, play: (what: string) => log.push(what), stage: { boom() {} }, now: () => 0 } as unknown as FxCtx;
      fx.event({ k: 'tele', tid: 7, kind: 'ally', shape, x: 0, z: 0, yaw: 0, t0: 0, t1: 1, el }, ctx);
      expect(log, sound).toEqual([]);
      fx.event({ k: 'teleEnd', tid: 7, hit: true }, ctx);
      expect(log, sound).toEqual([moment, sound]);
    }
  });
  it('bị đánh: chỉ mình thấy rung; chung một màn hình thì ghế nào trúng cũng rung, nhẹ hơn', () => {
    const hurt = (id: number, o: { me: number; soft?: boolean }) => play({ k: 'hurt', id, dmg: 20, x: 0, z: 0, fx: 0, fz: 3 }, 0, o).filter((l) => l.what === 'hurt').map((l) => l.k);
    expect([hurt(1, { me: 1 }), hurt(2, { me: 1 }), hurt(2, { me: 0, soft: true })]).toEqual([[1], [], [0.5]]);
  });
  it('bị đánh dồn: quái to chớp tối đa 2 lần một giây, quái thường tối đa 3', () => {
    const flashes = (scale: number) => {
      const fs = new Map<number, unknown>(), actors = Object.assign(Object.create(Actors.prototype) as object, { fs, ps: new Map(), snapF: new Map() }) as unknown as Actors, a = { def: { scale }, flash: 0, flashWait: 0, st: 0, busy: 1, x: 0, z: 0, kx: 0, kz: 0 };
      fs.set(1, a);
      let n = 0;
      // một giây, 8 đòn cách nhau 0,125 s
      for (let i = 0; i < 8; i++) {
        actors.event({ k: 'hit', id: 1, dmg: 12, by: 2, x: 1, z: 1 } as Parameters<Actors['event']>[0]);
        if (a.flash > 0) n++;
        expect(Math.hypot(a.kx, a.kz)).toBeGreaterThan(0);
        a.flash = 0; a.flashWait -= 0.125;
      }
      return n;
    };
    expect([flashes(2.5), flashes(1)]).toEqual([2, 3]);
  });
  it('trúng đòn liên tiếp thì giật lại sau chừng 0,1 s, không ngắt dáng ra đòn hay choáng', () => {
    const played = (name: string, busy: number) => {
      const fs = new Map<number, unknown>(), up = { name, n: 0, play(c: string) { this.name = c; this.n++; } };
      const actors = Object.assign(Object.create(Actors.prototype) as object, { fs, ps: new Map(), snapF: new Map() }) as unknown as Actors;
      fs.set(1, { def: { scale: 1 }, up, flash: 0, flashWait: 0, st: 0, busy, x: 0, z: 0, kx: 0, kz: 0 });
      actors.event({ k: 'hit', id: 1, dmg: 12, by: 2, x: 1, z: 1 } as Parameters<Actors['event']>[0]);
      return up.n;
    };
    // vừa bắt đầu giật, đã giật 0,1 s, đang vung đòn, đang choáng, đứng yên
    expect([played('Hit_A', 0.28), played('Hit_A', 0.2), played('2H_Melee_Attack_Chop', 0.2), played('Hit_B', 0.1), played('Idle', 0)]).toEqual([0, 1, 0, 0, 1]);
  });
  it('tia sét giữ hình theo hạt giống, không đổi mỗi khung', () => {
    const shape = (seed: number) => { const r = Object.assign(Object.create(Ribbons.prototype) as object, { path: new Float32Array(64 * 3) }) as unknown as Ribbons; r.zigzag(0, 0, 0, 5, 0, 0, 1, seed); return Array.from(r.path); };
    expect(shape(7)).toEqual(shape(7));
    expect(shape(8)).not.toEqual(shape(7));
  });
  it('đòn bị khiên chặn thì thân không chớp, vẫn giật lùi', () => {
    const fs = new Map<number, unknown>(), a = { def: { scale: 1 }, flash: 0, flashWait: 0, st: 0, busy: 1, x: 0, z: 0, kx: 0, kz: 0 };
    fs.set(1, a);
    const actors = Object.assign(Object.create(Actors.prototype) as object, { fs, ps: new Map(), snapF: new Map() }) as unknown as Actors;
    actors.event({ k: 'hit', id: 1, dmg: 0, by: 2, x: 1, z: 1, blocked: true } as Parameters<Actors['event']>[0]);
    expect(a.flash).toBe(0);
    expect(Math.hypot(a.kx, a.kz)).toBeGreaterThan(0);
  });
  it('vệt đâm và vệt quét của giáo đúng bằng vùng trúng mà server dùng', () => {
    const drawn = (n: number) => {
      let got: unknown = null;
      const slash = {
        play: (_x: number, _y: number, _z: number, _yaw: number, o: { r: number; arc: number }) => { got = { k: 'cone', r: o.r, a: o.arc }; },
        thrust: (_x: number, _y: number, _z: number, _yaw: number, o: { l: number; w: number }) => { got = { k: 'line', l: o.l, w: o.w }; },
      };
      const fx = Object.assign(Object.create(Fx.prototype) as object, { soft: true, v: new THREE.Vector3(), slash, after: () => {} });
      (fx as unknown as { skill(e: unknown, c: unknown): void }).skill({ k: 'skill', id: 1, s: 'a', n, q: 0, x: 0, z: 0, ax: 0, az: 1 }, { clsOf: () => 'warrior', actors: { hand: () => new THREE.Vector3() } });
      return got;
    };
    for (const n of [0, 1, 2]) expect(drawn(n)).toEqual(cleave(n));
  });
  it('vệt chùy của Heracles đúng bằng vùng trúng của cả hai nhịp', () => {
    for (const n of [0, 1]) {
      let got: unknown = null;
      const slash = { play: (_x: number, _y: number, _z: number, _yaw: number, o: { r: number; arc: number }) => { got ??= { k: 'cone', r: o.r, a: o.arc }; } };
      const fx = Object.assign(Object.create(Fx.prototype) as object, { soft: true, v: new THREE.Vector3(), slash, after: () => {} });
      (fx as unknown as { skill(e: unknown, c: unknown): void }).skill({ k: 'skill', id: 1, s: 'a', n, q: 0, x: 0, z: 0, ax: 0, az: 1 }, { clsOf: () => 'heracles', actors: { hand: () => new THREE.Vector3() } });
      expect(got).toEqual(cleave(n, 'heracles'));
    }
  });
  it('vòng báo bị huỷ thì phần đầy đứng lại và mờ dần, vòng nổ thật thì đầy lên', () => {
    const run = (hit: boolean) => {
      const t = new Teles(), c = () => (t.mesh.geometry.getAttribute('iC').array as Float32Array);
      t.add({ k: 'tele', tid: 1, kind: 'danger', shape: { k: 'circle', r: 2 }, x: 0, z: 0, yaw: 0, t0: 0, t1: 1 } as Parameters<Teles['add']>[0]);
      t.update(0.5, 0.5, () => {}); t.end(1, hit); t.update(0.1, 0.6, () => {});
      const fill = c()[2], alpha = c()[3];
      t.update(0.1, 0.7, () => {});
      return { fill, alpha, later: c()[3] };
    };
    const off = run(false), boom = run(true);
    expect(off.fill).toBeCloseTo(0.5);
    expect(off.later).toBeLessThan(off.alpha);
    expect(off.later).toBeGreaterThan(0);
    expect(boom.fill).toBe(1);
  });
});
