import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Mixer } from '../src/audio/mixer.ts';
import { createJuice, RECOIL, type JuiceOptions, type Moment } from '../src/juice.ts';
import { Spring } from '../src/math.ts';
import { Flare } from '../src/render/flare.ts';
import { Shaker } from '../src/render/shake.ts';

function camera(): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 100);
  c.position.set(0, 10, 10); c.lookAt(0, 0, 0); c.updateMatrixWorld();
  return c;
}
/** Tâm hình dời bao nhiêu (phần của chiều cao) và phóng mấy lần ở khung này. */
function look(s: Shaker, cam: THREE.PerspectiveCamera) {
  const all = () => [...cam.projectionMatrix.elements, ...cam.projectionMatrixInverse.elements], before = all();
  const moved = s.push(cam), p = new THREE.Vector3(0, 0, -5).applyMatrix4(cam.projectionMatrix), x = (p.x * cam.aspect) / 2, y = p.y / 2, zoom = cam.projectionMatrix.elements[5] / before[5];
  expect(p.applyMatrix4(cam.projectionMatrixInverse).distanceTo(new THREE.Vector3(0, 0, -5))).toBeLessThan(1e-4);
  if (moved) s.pop(cam);
  expect(all()).toEqual(before); // luật chơi không bao giờ thấy camera lệch
  return { moved, x, y, zoom };
}

describe('lò xo', () => {
  const at = (fps: number, sec: number) => { const s = new Spring(4.5, 0.35); s.x = 0.02; s.v = -0.3; for (let i = 0; i < Math.round(fps * sec); i++) s.step(1 / fps); return s; };
  it('30 và 120 khung/giây đi cùng một đường', () => {
    expect(at(120, 0.1).x).toBeCloseTo(at(30, 0.1).x, 10); expect(at(120, 0.1).v).toBeCloseTo(at(30, 0.1).v, 8);
  });
  it('nảy qua bên kia rồi về đứng yên hẳn', () => {
    const s = new Spring(4.5, 0.35); s.x = 0.02; let low = 0;
    for (let i = 0; i < 120; i++) { s.step(1 / 60); low = Math.min(low, s.x); }
    expect(low).toBeLessThan(-0.002); expect(s.still).toBe(true);
  });
});

describe('camera phản ứng', () => {
  it('đang yên thì không đụng tới camera', () => { expect(look(new Shaker(), camera())).toMatchObject({ moved: false, x: 0, y: 0, zoom: 1 }); });
  it('rung: khung đầu ở đúng đỉnh, hết giờ thì yên', () => {
    const s = new Shaker(), cam = camera(); s.shake(0.01, 0.3);
    const a = look(s, cam);
    expect(Math.abs(a.x)).toBeCloseTo(0.01, 6); expect(Math.abs(a.y)).toBeCloseTo(0.01, 6);
    for (let i = 0; i < 19; i++) s.step(1 / 60);
    expect(look(s, cam).moved).toBe(false);
  });
  it('cú to tới giữa lúc rung nhẹ vẫn bắt đầu ở đỉnh', () => {
    for (let wait = 1; wait < 12; wait++) {
      const s = new Shaker(), cam = camera(); s.shake(0.003, 0.4);
      for (let i = 0; i < wait; i++) s.step(1 / 60);
      s.shake(0.02, 0.4);
      expect(Math.abs(look(s, cam).x)).toBeGreaterThan(0.0199);
    }
  });
  it('dồn dập mấy cũng không quá 3% màn hình', () => {
    const s = new Shaker(), cam = camera();
    for (let i = 0; i < 40; i++) { s.shake(0.02, 0.5); s.kick(0.02, 0.02); }
    const a = look(s, cam);
    expect(Math.abs(a.x)).toBeLessThanOrEqual(0.0301); expect(Math.abs(a.y)).toBeLessThanOrEqual(0.0301);
  });
  it('đẩy camera sang phải thì hình trôi sang trái; bật góc nhìn dương thì hình lùi ra', () => {
    const s = new Shaker(), cam = camera(); s.kick(0.01, 0); s.punch(0.03);
    const a = look(s, cam);
    expect(a.x).toBeCloseTo(-0.01, 6); expect(a.y).toBeCloseTo(0, 6); expect(a.zoom).toBeCloseTo(1 / 1.03, 6);
  });
});

describe('ánh chớp', () => {
  const hit = (f: Flare, power = 100) => { f.burst({ x: 0, y: 0, z: 0, color: 0xffffff, power, r: 5, sec: 0.15 }); return Math.max(...f.lights.filter((l) => l.t === 0).map((l) => l.power)); };
  it('cú thứ tư trong một giây dịu hẳn, qua một giây thì đủ sáng lại', () => {
    const f = new Flare(), got: number[] = [];
    for (let i = 0; i < 4; i++) { got.push(hit(f)); f.step(0.2); }
    expect(got).toEqual([100, 100, 100, 30]);
    f.step(1); expect(hit(f)).toBe(100);
  });
  it('nổ cùng lúc tính là một; chớp nhỏ không bao giờ bị tính', () => {
    const f = new Flare();
    for (let i = 0; i < 6; i++) expect(hit(f)).toBe(100);
    for (let i = 0; i < 20; i++) { f.step(0.12); expect(hit(f, 12)).toBe(12); }
  });
  it('hết giờ thì tắt hẳn, không còn gì để vẽ', () => {
    const f = new Flare(); hit(f); f.wave({ x: 0, y: 0, z: 0, r: 4, sec: 0.3, k: 0.01 });
    f.step(0.2); expect([f.lit, f.waving, f.on]).toEqual([false, true, true]);
    f.step(0.2); expect(f.on).toBe(false);
  });
});

describe('một khoảnh khắc, mọi lớp', () => {
  const boom: Moment = { shake: [0.02, 0.4], kick: 0.01, punch: 0.03, flash: { color: 0xff8800, power: 50, r: 9, sec: 0.3, up: 1 }, wave: [4, 0.4, 0.01], duck: [0.4, 0.5], range: 10 };
  function make(o: Partial<JuiceOptions<'boom'>> = {}) {
    const shaker = { shake: vi.fn(), kick: vi.fn(), punch: vi.fn() }, flare = { burst: vi.fn(), wave: vi.fn() }, duck = vi.fn();
    const juice = createJuice<'boom'>({ pipe: { shaker, flare } as never, camera: camera(), moments: { boom }, ear: () => ({ x: 5, z: 0 }), amount: () => 1, calm: () => false, duck, ...o });
    return { juice, shaker, flare, duck };
  }
  it('gần thì mạnh, ngoài tầm thì camera và nhạc im mà chớp vẫn thấy', () => {
    const a = make(); a.juice.fire('boom', { at: { x: 0, z: 0 } });
    expect(a.shaker.shake).toHaveBeenCalledWith(0.01, 0.4); expect(a.duck.mock.calls[0][0]).toBeCloseTo(0.7);
    const b = make({ ear: () => ({ x: 50, z: 0 }) }); b.juice.fire('boom', { at: { x: 0, z: 0 } });
    expect(b.shaker.shake).toHaveBeenCalledWith(0, 0.4); expect(b.shaker.kick).not.toHaveBeenCalled(); expect(b.duck).not.toHaveBeenCalled();
    expect(b.flare.burst).toHaveBeenCalledWith({ x: 0, y: 1, z: 0, color: 0xff8800, power: 50, r: 9, sec: 0.3 });
  });
  it('nổ bên trái thì đẩy camera sang phải; có hướng lực thì theo hướng đó', () => {
    const a = make(); a.juice.fire('boom', { at: { x: 0, z: 0 } });
    expect(a.shaker.kick.mock.calls[0][0]).toBeCloseTo(0.005); expect(a.shaker.kick.mock.calls[0][1]).toBeCloseTo(0);
    const b = make(); b.juice.fire('boom', { at: { x: 0, z: 0 }, dir: { x: 0, z: -1 } });
    expect(b.shaker.kick.mock.calls[0][0]).toBeCloseTo(0); expect(b.shaker.kick.mock.calls[0][1]).toBeGreaterThan(0.002);
  });
  it('lực hất lên thì luôn đẩy camera lên, dù đang nhìn ngang hay chúi xuống', () => {
    for (const down of [0, 0.35, 0.6]) {
      const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 100); cam.rotation.set(-down, 0, 0); cam.updateMatrixWorld();
      const { juice, shaker } = make({ camera: cam }); juice.fire('boom', { dir: RECOIL });
      expect(shaker.kick.mock.calls[0][0]).toBeCloseTo(0); expect(shaker.kick.mock.calls[0][1]).toBeCloseTo(0.01 * Math.cos(down));
    }
  });
  it('người chơi tắt rung: camera và méo hình tắt, chớp giữ nguyên', () => {
    const { juice, shaker, flare } = make({ amount: () => 0 }); juice.fire('boom', { at: { x: 0, z: 0 } });
    expect(shaker.shake).toHaveBeenCalledWith(0, 0.4); expect(shaker.kick).not.toHaveBeenCalled();
    expect(flare.wave.mock.calls[0][0].k).toBe(0); expect(flare.burst.mock.calls[0][0].power).toBe(50);
  });
  it('giảm chuyển động: rung còn 30%, chớp dịu, không bật góc nhìn, không méo hình', () => {
    const { juice, shaker, flare } = make({ calm: () => true }); juice.fire('boom', { at: { x: 0, z: 0 } });
    expect(shaker.shake.mock.calls[0][0]).toBeCloseTo(0.003); expect(shaker.punch).not.toHaveBeenCalled(); expect(flare.wave).not.toHaveBeenCalled();
    expect(flare.burst.mock.calls[0][0].power).toBe(20);
  });
  it('một bảng dùng cho nhiều cỡ: đổi độ mạnh, tầm, màu lúc gọi', () => {
    const { juice, flare } = make(); juice.fire('boom', { at: { x: 0, z: 0 }, k: 0.5, r: 2, color: 0x88ccff });
    expect(flare.burst.mock.calls[0][0]).toMatchObject({ power: 25, r: 6, color: 0x88ccff }); expect(flare.wave.mock.calls[0][0]).toMatchObject({ r: 2, k: 0.005 });
  });
});

describe('nhạc lùi', () => {
  function make() {
    const made: { gain: { setTargetAtTime: ReturnType<typeof vi.fn> } }[] = [];
    const param = () => ({ value: 0, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() }), node = (o = {}) => ({ connect: (n: unknown) => n, ...o });
    const c = { currentTime: 0, destination: {}, createGain: () => { const n = node({ gain: param() }) as never; made.push(n); return n; }, createBiquadFilter: () => node({ frequency: param() }),
      createDynamicsCompressor: () => node({ threshold: param(), ratio: param(), attack: param(), release: param() }), createWaveShaper: () => node() };
    return { mixer: new Mixer(c as never), c, dip: made[3].gain.setTargetAtTime };
  }
  it('cú nhỏ tới giữa cú lớn không kéo nhạc lên', () => {
    const { mixer, c, dip } = make(); mixer.duck(0.3, 1);
    expect(dip.mock.calls).toEqual([[0.3, 0, 0.02], [1, 1, 0.35]]);
    c.currentTime = 0.5; mixer.duck(0.6, 0.2); expect(dip).toHaveBeenCalledTimes(2);
  });
  it('cú lớn hơn kéo xuống thêm mà không nhả sớm hơn cú trước', () => {
    const { mixer, c, dip } = make(); mixer.duck(0.6, 1); c.currentTime = 0.5; mixer.duck(0.2, 0.1);
    expect(dip.mock.calls.slice(2)).toEqual([[0.2, 0.5, 0.02], [1, 1, 0.35]]);
  });
});
