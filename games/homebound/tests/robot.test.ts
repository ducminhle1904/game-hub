import { rng } from '@hub/core/math.ts';
import { describe, expect, it } from 'vitest';
import type { FoeBody, FoesApi, Host } from '../server/parts.ts';
import { Player } from '../server/player.ts';
import { Robot } from '../server/robot.ts';
import { CORE, DOWN, DT, GUN } from '../shared/config.ts';
import { buildMap } from '../shared/map.ts';
import type { MapData } from '../shared/map.ts';
import { buildShip, POD } from '../shared/ship.ts';
import { BTN } from '../shared/types.ts';
import type { Input, ShipState, SnapLoad } from '../shared/types.ts';
import { newMove, step, World } from '../shared/world.ts';

function team(map: MapData = { ...buildMap(1), height: () => 0, solids: [] }) {
  const owner = new Player(1, 'chủ', 0, false), bot = new Player(2, 'Mít', 3, true), world = new World(map);
  owner.m = newMove({ x: 40, z: 0 }); bot.m = newMove({ x: 40, z: -4 });
  const host = { world, now: 1, rand: rng(1), players: () => [owner, bot], ev: () => {}, carrying: () => false, hurt: () => {} } satisfies Host;
  const view = { foe: [] as FoeBody[], load: [] as SnapLoad[], shipState: null as ShipState | null, stage: 0, seat: [] as number[] };
  const foes = { get list() { return view.foe; }, past: (f: FoeBody) => f, size: () => ({ r: 0.55, h: 1.1 }) } as unknown as FoesApi;
  const robot = new Robot(host, { foes: () => (view.shipState ? null : foes), loads: () => view.load, ship: () => view.shipState, launch: () => view.stage, seats: () => view.seat });
  const sent: Input[] = [];
  /** chạy sec giây; chủ đi theo (mx, mz) */
  const run = (sec: number, mx = 0, mz = 0, each?: (i: Input) => void) => {
    for (let n = Math.round(sec * 60); n > 0; n--) {
      host.now += DT;
      step(world, owner.m, { q: 0, b: 0, mx, mz, yaw: 0, pit: 0, v: 0 }, { mode: 'free', px: 0, pz: 0 });
      const i = robot.think(bot);
      sent.push(i);
      bot.lastQ = i.q; bot.held = i.b;
      step(world, bot.m, i, { mode: bot.down ? 'down' : 'free', px: 0, pz: 0 });
      each?.(i);
    }
  };
  const gap = () => Math.hypot(owner.m.x - bot.m.x, owner.m.z - bot.m.z);
  return { owner, bot, host, view, run, gap, sent };
}
const taps = (sent: Input[]) => sent.filter((i, k) => i.b & BTN.USE && !((sent[k - 1]?.b ?? 0) & BTN.USE)).length;
const load = (o: Partial<SnapLoad>): SnapLoad => ({ k: 0, x: 40, y: 0, z: 1, vx: 0, vz: 0, a: 0, b: 0, strain: 0, docked: 0, ...o });

describe('robot', () => {
  it('đi theo cách 2 tới 3 m, cùng nhịp, không cản đường', () => {
    const t = team();
    t.run(6, 1, 0);
    expect(t.gap()).toBeLessThan(3.5);
    t.run(2);
    expect(t.gap()).toBeGreaterThan(1.4);
    expect(t.gap()).toBeLessThan(3);
    t.bot.m.x = t.owner.m.x; t.bot.m.z = t.owner.m.z + 1;
    t.run(1);
    expect(t.gap()).toBeGreaterThan(1.4);
  });
  it('bắn thưa bằng nửa người, không bắn khi đang khiêng', () => {
    const t = team();
    t.view.foe = [{ id: 1, k: 0, x: 40, y: 0, z: 8, yaw: 0, st: 0, hp: 60, max: 60, raid: false }];
    t.run(4);
    const shots = t.sent.filter((i) => i.b & BTN.FIRE).length;
    expect(shots).toBeGreaterThanOrEqual(9);
    expect(shots).toBeLessThanOrEqual(4 / (GUN.every * 2) + 1);
  });
  it('chủ kéo đồ nặng thì tới đỡ đầu kia và giữ đúng khoảng cách', () => {
    const t = team();
    t.view.load = [load({ a: 1 })];
    for (let k = 0; k < 300 && !taps(t.sent); k++) t.run(DT);
    expect(Math.hypot(t.bot.m.x - 40, t.bot.m.z - 1)).toBeLessThan(CORE.grab);
    t.view.load = [load({ a: 1, b: 2 })];
    t.run(3, 0, CORE.duo);
    expect(t.gap()).toBeGreaterThan(CORE.near);
    expect(t.gap()).toBeLessThan(CORE.far);
    t.view.load = [load({ b: 2 })];
    const before = taps(t.sent);
    t.run(0.2);
    expect(taps(t.sent)).toBeGreaterThan(before);
  });
  it('chủ gục thì tới cứu', () => {
    const t = team();
    t.owner.wake = 99;
    t.run(3);
    expect(t.gap()).toBeLessThanOrEqual(DOWN.range);
    expect(t.bot.held & BTN.USE).toBeTruthy();
  });
  it('tự lên tàu, không giành việc khi máy chưa sẵn sàng', () => {
    const t = team();
    const pad = t.host.world.map.pad;
    t.owner.m = newMove(pad); t.bot.m = newMove({ x: pad.x + 8, z: pad.z });
    t.run(1);
    expect(taps(t.sent)).toBe(0);
    t.view.stage = 2;
    t.run(3);
    expect(taps(t.sent)).toBeGreaterThan(0);
  });
  it('xa quá 25 m thì dịch về sau lưng chủ, chỉ khi khuất', () => {
    const t = team();
    t.bot.m = newMove({ x: 40, z: 40 });
    t.run(DT);
    expect(t.gap()).toBeGreaterThan(25);
    t.bot.m = newMove({ x: 40, z: -40 });
    t.run(DT);
    expect(t.gap()).toBeLessThan(3);
    expect(t.bot.m.z).toBeLessThan(t.owner.m.z);
  });
  const inShip = (x: number, z: number) => {
    const t = team(buildShip(1));
    t.view.shipState = { until: 999, fires: [], leaks: [], crates: [] };
    t.owner.m = newMove({ x: 0, z: -15 }); t.bot.m = newMove({ x, z });
    return t;
  };
  it('trong tàu: đi qua cửa tới dập lửa gần nhất', () => {
    const t = inShip(0, -5), map = buildShip(1);
    t.view.shipState!.fires = [{ i: 8, hp: 1 }];
    let near = 9;
    t.run(5, 0, 0, (i) => { if (i.b & BTN.USE) near = Math.min(near, Math.hypot(t.bot.m.x - map.fires[8].x, t.bot.m.z - map.fires[8].z)); });
    expect(near).toBeLessThan(2);
    expect(near).toBeGreaterThan(1.2);
  });
  it('trong tàu: nhặt thùng rồi ôm về khoang, chừa thùng chủ đang đứng cạnh', () => {
    const t = inShip(0, -2);
    t.view.shipState!.crates = [{ x: 1, z: -15, k: 0, by: 0 }, { x: 4, z: -4, k: 1, by: 0 }];
    for (let k = 0; k < 400 && !taps(t.sent); k++) t.run(DT);
    expect(Math.hypot(t.bot.m.x - 4, t.bot.m.z + 4)).toBeLessThan(1.6);
    t.view.shipState!.crates[1].by = 2;
    t.run(8);
    expect(Math.hypot(t.bot.m.x - POD.x, t.bot.m.z - POD.z)).toBeLessThan(POD.r);
  });
});
