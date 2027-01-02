// Bóng nắng hai tầng, mắt quen sáng tối, trời pha hai vùng, hoa văn chấm đổi ô, bản đồ bóng đèn vẽ luân phiên.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FAR_SUN, FarSun, riders, snapTo } from '../src/render/cascade.ts';
import { SkyBlend, mixSky, type SkyLight, type SkyProbe } from '../src/render/env.ts';
import { inView } from '../src/render/grass.ts';
import { dueNow } from '../src/render/lampmap.ts';
import { eyeWant, pace, type Eye } from '../src/render/post.ts';
import { patchSun } from '../src/render/shadow.ts';
import { siftAt } from '../src/render/temporal.ts';

describe('bóng nắng hai tầng', () => {
  const sun = new THREE.Vector3(0.4, 0.8, 0.3).normalize();
  it('tâm bản đồ nhảy theo ô bóng: đi chưa tới một ô thì đứng yên, không thì mép bóng bò', () => {
    const a = snapTo(new THREE.Vector3(10, 0, 5), sun, 0.5, new THREE.Vector3()), b = snapTo(new THREE.Vector3(10.01, 0, 5), sun, 0.5, new THREE.Vector3());
    expect(a.clone().sub(b).projectOnPlane(sun).length()).toBeLessThan(1e-9); expect(a.distanceTo(new THREE.Vector3(10, 0, 5))).toBeLessThan(0.5);
  });
  it('nắng đứng bóng vẫn ra số', () => { expect(snapTo(new THREE.Vector3(3, 1, 2), new THREE.Vector3(0, 1, 0), 0.5, new THREE.Vector3()).toArray().every(Number.isFinite)).toBe(true); });
  const ready: number[] = [];
  const fake = () => ({ shadowMap: { enabled: true, autoUpdate: true, needsUpdate: false, render() {} }, initRenderTarget: (t: THREE.WebGLRenderTarget) => { ready.push(t.width); } }) as unknown as THREE.WebGLRenderer;
  const make = (every = 4) => { const r = fake(), scene = new THREE.Scene(), light = new THREE.DirectionalLight(); light.castShadow = true; light.position.set(4, 8, 3); scene.add(light, light.target); const f = new FarSun(r, scene, { light, ext: 60, every }); f.resize(256); return { r, scene, light, f }; };
  it('tầng xa chỉ vẽ lại theo nhịp; nắng xoay hay người đi xa thì vẽ ngay', () => {
    const { light, f } = make(4); const drew = () => f.due().length;
    expect([1, 2, 3, 4, 5].map(drew)).toEqual([1, 0, 0, 0, 1]); light.target.position.x = 30; light.position.x = 34; expect(drew()).toBe(1); expect(drew()).toBe(0); light.position.y = 2; expect(drew()).toBe(1); f.dispose();
  });
  it('đèn tắt hay mức không có tầng xa thì shader không đọc bản đồ cũ', () => { const { light, f } = make(); f.due(); expect(FAR_SUN.on.x).toBe(1); light.intensity = 0; expect(f.due()).toEqual([]); expect(FAR_SUN.on.x).toBe(0); light.intensity = 1; f.due(); f.resize(0); expect(FAR_SUN.on.x).toBe(0); f.dispose(); });
  it('tắt tầng xa vẫn để lại một bản đồ đã dựng: chỗ đọc bóng mà trống thì GPU bỏ cả lệnh vẽ', () => { const { f } = make(); ready.length = 0; f.resize(0); expect(ready).toEqual([1]); f.dispose(); });
  it('bỏ đi thì không còn vẽ ké', () => { const { r, f } = make(); expect(riders(r).size).toBe(1); f.dispose(); expect(riders(r).size).toBe(0); });
  it('trang không khai thì vật liệu không tốn thêm một chỗ đọc ảnh nào', () => {
    const near = { ...THREE.ShaderChunk } as never, far = { ...THREE.ShaderChunk } as never; expect(patchSun(near)).toBe(true); expect(patchSun(far, true)).toBe(true);
    expect((near as Record<string, string>).lights_pars_begin).not.toContain('tFarSun'); expect((far as Record<string, string>).lights_pars_begin).toContain('tFarSun'); expect((far as Record<string, string>).lights_fragment_begin).toContain('farSun( sunIn');
  });
});

describe('mắt quen sáng tối', () => {
  const e: Eye = { key: 0.3, amount: 0.3, min: 0.86, max: 1.16, brighten: 1.6, darken: 0.7 };
  it('sáng vừa mắt thì giữ nguyên, tối thì nâng, chói thì hạ, không vượt biên', () => { expect(eyeWant(e, 0.3)).toBeCloseTo(1); expect(eyeWant(e, 0.2)).toBeGreaterThan(1); expect(eyeWant(e, 0.45)).toBeLessThan(1); expect(eyeWant(e, 0)).toBe(1.16); expect(eyeWant(e, 50)).toBe(0.86); });
  it('một giây ở 30 hay 144 khung/giây đi được cùng một quãng', () => { const left = (fps: number) => { let k = 1; for (let i = 0; i < fps; i++) k *= 1 - pace(1 / fps, 0.7); return k; }; expect(left(30)).toBeCloseTo(left(144), 6); });
});

describe('trời pha hai vùng', () => {
  const day: SkyLight = { sky: 0x0000ff, horizon: 0xffffff, ground: 0x00ff00, sunColor: 0xffffff, sunDir: [0, 1, 0] }, cave: SkyLight = { sky: 0x000000, horizon: 0x000000, ground: 0x000000, sunColor: 0x000000, sunDir: [1, 0, 0] };
  it('hai đầu ra đúng hai trời; hướng nắng luôn dài 1, kể cả khi hai hướng ngược nhau', () => {
    expect(new THREE.Color(mixSky(day, cave, 0).sky).getHex()).toBe(0x0000ff); expect(new THREE.Color(mixSky(day, cave, 1).sky).getHex()).toBe(0);
    for (const b of [cave, { ...cave, sunDir: [0, -1, 0] as const }]) expect(Math.hypot(...mixSky(day, b, 0.5).sunDir)).toBeCloseTo(1);
  });
  const spy = () => { let n = 0; const tex = new THREE.Texture(); return { probe: { update: () => { n++; return tex; }, texture: tex, dispose() {} } as SkyProbe, get n() { return n; } }; };
  it('bước vào phòng thì chuyển dần rồi tới hẳn, và đứng yên thì không dựng lại', () => {
    const s = spy(), b = new SkyBlend(s.probe, 0.5); b.update(day, cave, 0, 1 / 60); b.update(day, cave, 1, 1 / 60); expect(b.k).toBeGreaterThan(0); expect(b.k).toBeLessThan(0.2);
    for (let i = 0; i < 240; i++) b.update(day, cave, 1, 1 / 60); expect(b.k).toBe(1); const n = s.n; expect(n).toBeLessThan(30); for (let i = 0; i < 60; i++) b.update(day, cave, 1, 1 / 60); expect(s.n).toBe(n);
  });
  it('sang cảnh khác thì nhảy thẳng, mất context thì dựng lại', () => { const s = spy(), b = new SkyBlend(s.probe); b.update(day, cave, 0, 0); b.update(day, cave, 1, 0, 'map 2', true); expect(b.k).toBe(1); const n = s.n; b.reset(); b.update(day, cave, 1, 0, 'map 2'); expect(s.n).toBe(n + 1); });
});

it('hoa văn chấm: 16 khung đi đủ 16 ô, khung nào cũng đổi ô', () => { const v = new THREE.Vector2(), seen = Array.from({ length: 16 }, (_, i) => siftAt(i, v).toArray().join()); expect(new Set(seen).size).toBe(16); expect(siftAt(16, v).toArray().join()).toBe(seen[0]); });
it('bản đồ bóng đèn: mỗi khung một ngọn xoay vòng, ngọn vừa đổi thì vẽ ngay', () => {
  const s = [{ on: true, stale: false }, { on: false, stale: true }, { on: true, stale: false }];
  expect([0, 1, 2].map((t) => dueNow(s, t))).toEqual([[0], [2], [0]]); s[2].stale = true; expect(dueNow(s, 0)).toEqual([0, 2]); expect(dueNow([], 3)).toEqual([]);
});
it('khóm cỏ sát mép khung còn giữ, ra hẳn ngoài thì bỏ', () => { const p = [new THREE.Vector4(1, 0, 0, 0)]; expect(inView(p, 0.1, 0, 0, 0.5)).toBe(true); expect(inView(p, -0.4, 0, 0, 0.5)).toBe(true); expect(inView(p, -0.6, 0, 0, 0.5)).toBe(false); });
