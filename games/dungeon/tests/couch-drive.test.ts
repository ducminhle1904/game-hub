import { describe, expect, it } from 'vitest';
import { PadView, type Packet } from '@hub/core/pad/wire.ts';
import { BTN, PF } from '../shared/types.ts';
import type { ClassId, SnapEnemy, SnapPlayer } from '../shared/types.ts';
import { camDir, Drive, PAD, type DriveCtx, type DriveOut } from '../client/src/couch/drive.ts';
import { BASE, fit, FAR, GroupCam, leash, NEAR, room, ZOOM } from '../client/src/couch/view.ts';
import { phone } from './couch-phone.ts';

const player = (id: number, x: number, z: number, o: Partial<SnapPlayer> = {}): SnapPlayer => ({ id, cls: 'warrior', x, y: 0, z, yaw: 0, hp: 100, mhp: 100, sh: 0, st: 0, ...o });
const foe = (id: number, x: number, z: number): SnapEnemy => [id, 0, x, z, 0, 1000, 0, 0, 0];
const ctx = (cls: ClassId = 'warrior', o: Partial<DriveCtx> = {}): DriveCtx => ({ self: player(1, 0, 0, { cls }), players: [], foes: [], world: { los: () => true }, camYaw: 0, ...o });
const setup = () => { const view = new PadView(), p = phone((b) => view.feed(b as unknown as Packet)); p.send(); return { view, p, d: new Drive() }; };

describe('tay cầm thành Input', () => {
  it('cần đi theo góc camera, giữ độ lớn analog', () => {
    const { view, p, d } = setup();
    p.stick(0, 0.5);
    const { i } = d.step(view, ctx('warrior', { camYaw: Math.PI / 2 }));
    expect([i.mx, i.mz + 0]).toEqual([-0.5, 0]);
    expect(camDir(0, 1, 0)).toEqual({ x: 0, z: -1 });
  });
  it('hai cú bấm trong một khung thành hai lần cạnh lên; cú bấm ngắn hơn một tick vẫn ăn', () => {
    const { view, p, d } = setup();
    p.tap(PAD.dash); p.tap(PAD.dash);
    expect([0, 1, 2, 3].map(() => d.step(view, ctx()).i.b & BTN.DASH)).toEqual([BTN.DASH, 0, BTN.DASH, 0]);
  });
  it('chạm không kéo thì tự ngắm con gần, giữ mục tiêu khi hai con ngang nhau', () => {
    const { view, p, d } = setup();
    p.press(PAD.main);
    expect(d.step(view, ctx('mage', { foes: [foe(5, 0, 6), foe(6, 0, 12)] })).i).toMatchObject({ ax: 0, az: 6, b: BTN.A, yaw: 0 });
    expect(d.step(view, ctx('mage', { foes: [foe(5, 0, 6), foe(6, 0, 5.5)] })).i.az).toBe(6);
    expect(d.step(view, ctx('mage', { foes: [foe(5, 0, 6), foe(6, 0, 1)] })).i.az).toBe(1);
  });
  it('bị tường che thì không chọn; không có quái thì ngắm theo hướng mặt', () => {
    const { view, p, d } = setup();
    p.press(PAD.main);
    expect(d.step(view, ctx('mage', { foes: [foe(5, 3, 0)], world: { los: () => false } })).i).toMatchObject({ ax: 0, az: 16 });
  });
  it('đứng sát quả cầu thì Đánh trúng cầu dù có quái ở xa hơn; quái áp sát, cầu đang lăn hay quay lưng lại thì đánh quái', () => {
    const { view, p, d } = setup(), ball = { id: 7, kind: 'ball', x: 0, z: 1.5, r: 0, st: 0, v: 0, room: 0 } as const, far = [foe(5, 2.5, 1.5)];
    p.press(PAD.main);
    expect(d.step(view, ctx('warrior', { objs: [ball], foes: far })).i).toMatchObject({ ax: 0, az: 1.5 });
    expect(d.step(view, ctx('mage', { objs: [ball], foes: far })).i).toMatchObject({ ax: 0, az: 1.5 });
    expect(d.step(view, ctx('warrior', { objs: [ball], foes: [foe(5, 1, 0)] })).i).toMatchObject({ ax: 1, az: 0 });
    expect(d.step(view, ctx('warrior', { objs: [ball], foes: far, rolling: 7 })).i).toMatchObject({ ax: 2.5, az: 1.5 });
    expect(d.step(view, ctx('warrior', { self: player(1, 0, 0, { yaw: Math.PI }), objs: [ball], foes: far })).i).toMatchObject({ ax: 2.5, az: 1.5 });
  });
  it('không có quái trong tầm thì tự ngắm cây ở gần và báo để nút đổi nhãn; có quái thì đánh quái', () => {
    const { view, p, d } = setup(), tree = { id: 1, kind: 'tree', x: 2, z: 0, r: 0, st: 0, v: 0, room: 0 } as const;
    // thân cây tự chắn đường nhìn tới gốc của nó
    const world = { los: (_: unknown, b: { x: number; z: number }) => Math.hypot(b.x - 2, b.z) > 0.5 };
    p.press(PAD.main);
    expect(d.step(view, ctx('warrior', { objs: [tree], world })).i).toMatchObject({ ax: 2, az: 0 });
    expect(d.chop).toBe(true);
    expect(d.step(view, ctx('warrior', { objs: [tree], world, foes: [foe(5, 0, 2)] })).i).toMatchObject({ ax: 0, az: 2 });
    expect(d.chop).toBe(false);
    d.step(view, ctx('warrior', { objs: [{ ...tree, st: 3 }], world }));
    expect(d.chop).toBe(false);
  });
  it('chiêu đặt vùng ra lúc nhả, kéo dài bao nhiêu xa bấy nhiêu; kéo về giữa thì huỷ', () => {
    const { view, p, d } = setup();
    p.press(PAD.q); p.drag(0.5, 0);
    let o = d.step(view, ctx('mage'));
    expect(o.i.b).toBe(0);
    expect(o.ring).toMatchObject({ r: 3, slot: 'q' });
    expect(o.ring!.x).toBeCloseTo(6.5, 0);
    p.release(PAD.q);
    o = d.step(view, ctx('mage'));
    expect([o.i.b, o.ring]).toEqual([BTN.Q, null]);
    expect(o.i.ax).toBeCloseTo(6.5, 0);
    expect(o.i.yaw).toBeCloseTo(Math.PI / 2, 2);
    p.press(PAD.q); p.drag(1, 0); d.step(view, ctx('mage'));
    p.drag(0, 0); d.step(view, ctx('mage'));
    p.release(PAD.q);
    expect(d.step(view, ctx('mage')).i.b).toBe(0);
  });
  it('chiêu quanh người ra ngay lúc nhấn', () => {
    const { view, p, d } = setup();
    p.press(PAD.r);
    expect(d.step(view, ctx('warrior')).i.b).toBe(BTN.R);
  });
  it('bấm chiêu khi sắp hồi xong thì ra đúng một lần lúc hồi xong, theo chỗ quái đứng khi đó; bấm sớm quá thì bỏ', () => {
    for (const [cls, k, bit] of [['warrior', PAD.r, BTN.R], ['mage', PAD.q, BTN.Q]] as const) for (const [early, times] of [[6, 1], [18, 0]]) {
      const { view, p, d } = setup(), out: DriveOut['i'][] = [];
      p.tap(k);
      for (let n = 0; n < 40; n++) out.push(d.step(view, ctx(cls, { foes: [foe(5, 0, n < early ? 6 : 9)], ready: () => n >= early })).i);
      const cast = out.filter((i) => i.b & bit);
      expect([cls, early, cast.length]).toEqual([cls, early, times]);
      if (times) expect(out.indexOf(cast[0])).toBe(early);
      if (times && cls === 'mage') expect(cast[0].az).toBeGreaterThanOrEqual(9);
    }
  });
  it('trị liệu: B vào đồng đội yếu nhất trong tầm, Q đặt vào người yếu nhất kể cả mình', () => {
    const { view, p, d } = setup();
    const self = player(1, 0, 0, { cls: 'healer', hp: 10, mhp: 95 }), players = [self, player(2, 3, 0, { hp: 90 }), player(3, -4, 0, { hp: 30 }), player(4, 40, 0, { hp: 1 }), player(5, 1, 0, { hp: 1, st: PF.DOWN })];
    p.press(PAD.b);
    expect(d.step(view, { ...ctx('healer'), self, players }).i).toMatchObject({ ax: -4, az: 0 });
    p.release(PAD.b); d.step(view, { ...ctx('healer'), self, players });
    p.tap(PAD.q);
    expect(d.step(view, { ...ctx('healer'), self, players }).i).toMatchObject({ ax: 0, az: 0, b: BTN.Q });
  });
});

describe('camera nhóm', () => {
  const at = (x: number, z: number, id = 1) => ({ id, x, z });
  it('một người hay đứng sát thì lại gần, có quái thì giữ mức thường, dãn thì xa tối đa', () => {
    expect(fit([at(0, 0)], 0, 16 / 9)).toEqual({ x: 0, z: 0, dist: NEAR });
    expect(fit([at(0, 0)], 0, 16 / 9, { foes: [{ x: 1, z: 1 }] }).dist).toBe(BASE);
    const far = fit([at(-100, 0), at(100, 4)], 0, 16 / 9);
    expect([far.x, far.z, far.dist]).toEqual([0, 2, FAR]);
    expect(fit([at(0, 0)], 0, 16 / 9, { zoom: ZOOM[2] }).dist).toBeGreaterThan(NEAR);
  });
  it('quái gần kéo khung về phía trận đánh, quái xa thì bỏ; phòng vừa khung thì nghiêng về tâm phòng', () => {
    const team = [at(0, 0), at(2, 0, 2)];
    expect(fit(team, 0, 16 / 9, { foes: [{ x: 8, z: 0 }] }).x).toBeGreaterThan(2);
    expect(fit(team, 0, 16 / 9, { foes: [{ x: 40, z: 0 }] }).x).toBe(1);
    expect(fit(team, 0, 16 / 9, { room: { x0: -2, z0: -6, x1: 10, z1: 6 } }).x).toBeCloseTo(2.8);
  });
  it('dãn hết cỡ dây ở phòng có quái: chân không chui xuống dải thẻ máu, đầu không chạm dòng mục tiêu', () => {
    const yaw = Math.PI / 4, aspect = 16 / 9, tan = Math.tan((14 * Math.PI) / 180), cp = Math.cos(0.9), sp = Math.sin(0.9);
    /** độ cao trên màn hình -1..1, chiếu phối cảnh thật như IsoRig (tâm nhìn cao 0,8 m) */
    const y = (p: { x: number; z: number }, h: number, v: { x: number; z: number; dist: number }) => {
      const f = -(p.x - v.x) * Math.sin(yaw) - (p.z - v.z) * Math.cos(yaw), up = h - 0.8;
      return (f * sp + up * cp) / (v.dist + f * cp - up * sp) / tan;
    };
    const half = room(aspect).f, foes = Array.from({ length: 12 }, (_, i) => ({ x: i % 4, z: i / 4 }));
    for (const box of [null, { x0: -9, z0: -9, x1: 9, z1: 9 }, { x0: -2, z0: -2, x1: 16, z1: 16 }]) {
      const team = [half, -half].map((f, i) => at(-f * Math.sin(yaw), -f * Math.cos(yaw), i + 1)), v = fit(team, yaw, aspect, { foes, room: box });
      expect(y(team[1], 0, v)).toBeGreaterThan(-0.74);
      expect(y(team[0], 2, v)).toBeLessThan(0.8);
    }
  });
  it('dây mềm: chậm dần trong 3 m cuối, hết cỡ thì thôi, kéo vào thì được', () => {
    const max = room(16 / 9).r * 2, others = [{ x: 0, z: 0 }];
    expect(leash({ x: max, z: 0 }, others, { x: 1, z: 0.5 }, 0, 16 / 9)).toEqual({ x: 0, z: 0.5 });
    expect(leash({ x: max - 1.5, z: 0 }, others, { x: 1, z: 0 }, 0, 16 / 9).x).toBeCloseTo(0.5);
    expect(leash({ x: max, z: 0 }, others, { x: -1, z: 0 }, 0, 16 / 9).x).toBe(-1);
    expect(leash({ x: 3, z: 0 }, others, { x: 1, z: 0 }, 0, 16 / 9).x).toBe(1);
  });
  it('đi qua đi lại trong vùng chết thì khung đứng yên; người rời thì trôi dần; đi xa thì nhìn trước', () => {
    const c = new GroupCam();
    c.update([at(0, 0), at(2, 0, 2)], 1 / 60, 0, 16 / 9);
    const x = c.x;
    for (let i = 0; i < 120; i++) c.update([at(Math.sin(i / 20) * 0.3, 0), at(2, 0, 2)], 1 / 60, 0, 16 / 9);
    expect(c.x).toBe(x);
    c.update([at(12, 0, 2)], 1 / 60, 0, 16 / 9);
    expect(c.x - x).toBeLessThan(1);
    for (let i = 0; i < 300; i++) c.update([at(12 + i * 0.05, 0, 2)], 1 / 60, 0, 16 / 9);
    expect(c.x).toBeGreaterThan(12 + 299 * 0.05);
  });
});
