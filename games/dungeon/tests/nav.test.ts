import { describe, expect, it } from 'vitest';
import { rng } from '@hub/core/math.ts';
import { CHAPTER_IDS, lastFloor } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { World } from '../shared/world.ts';
import type { Box, FloorData, FloorRoom, ObjDef } from '../shared/types.ts';
import { Nav } from '../server/nav.ts';
import type { Sim } from '../server/sim.ts';
import { fakeFloor } from './fixture.ts';

/** phần của Sim mà lưới tìm đường đọc */
const simOf = (floor: FloorData) => ({ now: 0, floor, world: new World(floor) });
const navOf = (s: ReturnType<typeof simOf>) => new Nav(s as unknown as Sim);
const go = (n: Nav, x = 0, z = 0) => n.dir(x, z, x + 1, z, { x: 0, z: 0 });
/** ô đứng được, điểm đứng và các hướng nối của cả lưới */
const grid = (n: Nav) => {
  const { open, edge, px, pz } = n as unknown as { open: Uint8Array; edge: Uint8Array; px: Float64Array; pz: Float64Array };
  return Array.from(open, (o, c) => (o ? `${edge[c]} ${px[c]} ${pz[c]}` : ''));
};

describe('dựng lại lưới quanh món vừa đổi', () => {
  for (const ch of CHAPTER_IDS) for (let n = 1; n <= lastFloor(ch); n++) it(`chương ${ch} tầng ${n}: 40 lần đổi, trùng từng ô với dựng cả lưới`, () => {
    const floor = buildFloor(n, 7, 2, ch), rand = rng(n * 10 + ch), pick = <T>(a: T[]): T => a[Math.floor(rand() * a.length)];
    // cây giả: một hộp gắn với món, ngã xuống thì đổi cả chỗ, cỡ lẫn hướng
    const rooms = floor.rooms.filter((r) => r.kind === 'fight' || r.kind === 'boss');
    const trees = rooms.flatMap((r) => Array.from({ length: 4 }, (): ObjDef => ({ id: 0, kind: 'statue', x: r.x0 + rand() * (r.x1 - r.x0), z: r.z0 + rand() * (r.z1 - r.z0), r: 0, st: 0, v: 0, room: r.id })));
    for (const t of trees) { t.id = floor.objs.length; floor.objs.push(t); floor.solids.push({ x: t.x, z: t.z, hx: 0.5, hz: 0.5, r: 0, obj: t.id }); }
    const s = simOf(floor), nav = navOf(s), ids = [...new Set(s.world.solids.filter((o) => o.obj >= 0 && floor.objs[o.obj].kind !== 'pylon').map((o) => o.obj))];
    go(nav);
    let changed = 0, last = grid(nav);
    for (let i = 0; i < 40; i++) {
      const o = floor.objs[i % 2 ? pick(trees).id : pick(ids)];
      if (trees.includes(o)) {
        const q = s.world.solids.find((b) => b.obj === o.id)!, a = Math.floor(rand() * 24) * Math.PI / 12, down = rand() < 0.8;
        s.world['lift'](q);
        Object.assign(q, down ? { x: o.x + Math.sin(a) * 4, z: o.z + Math.cos(a) * 4, hx: 0.5, hz: 3.7, c: Math.cos(a), s: Math.sin(a) } : { x: o.x, z: o.z, hx: 0.5, hz: 0.5, c: 1, s: 0 });
        s.world['place'](q);
      } else {
        if (rand() < 0.5) { o.x += rand() * 3 - 1.5; o.z += rand() * 3 - 1.5; }
        o.st = Math.floor(rand() * 3);
        s.world.setObj([o.id, o.st, o.v, o.x, o.z]);
      }
      s.now += 1;
      go(nav);
      const full = navOf(s);
      go(full);
      const now = grid(nav);
      expect(now, `lần ${i}, ${o.kind} ${o.id}`).toEqual(grid(full));
      if (now.join() !== last.join()) changed++;
      last = now;
    }
    expect(changed).toBeGreaterThan(20);
  }, 30000);

  it('song sắt đóng lại thì đường vòng qua chỗ khác', () => {
    const floor = fakeFloor(1, 1, 1, [{ kind: 'grate', x: 0, z: 0, st: 0 }]);
    floor.solids = [{ x: 0, z: 0, hx: 2, hz: 0.3, r: 0, low: true, obj: 0 }, { x: -10, z: 0, hx: 8, hz: 0.3, r: 0 }, { x: 6, z: 0, hx: 4, hz: 0.3, r: 0 }];
    const s = simOf(floor), nav = navOf(s), dir = () => nav.dir(0, 3, 0, -3, { x: 0, z: 0 });
    expect(dir().z).toBeLessThan(-0.9);
    s.world.setObj([0, 1, 0, 0, 0]);
    s.now = 1;
    // hai đầu vách ở x = -18 và x = 10: gần hơn là bên phải
    expect(dir().x).toBeGreaterThan(0.5);
  });
});

describe('kiểm lối trước khi cây nằm xuống', () => {
  // phòng 20x12 m, tường dày 1 m, cửa vào ở tường dưới, cửa ra ở tường trên, lối qua cửa rộng 4 m
  const room: FloorRoom = { id: 0, kind: 'fight', name: 'Phòng thử', x0: -10, z0: -6, x1: 10, z1: 6, doors: [0, 1] };
  const setup = (extra: Box[] = []) => {
    const floor = fakeFloor(1, 1, 1, [{ kind: 'door', x: 0, z: 6.5, st: 1 }, { kind: 'door', x: 0, z: -6.5, st: 1 }, { kind: 'statue', x: -4, z: 0 }]);
    floor.rooms = [room];
    floor.solids = [
      ...[-6.5, 6.5].flatMap((z) => [-6.5, 6.5].map((x) => ({ x, z, hx: 4.5, hz: 0.5, r: 0 }))),
      ...[-10.5, 10.5].map((x) => ({ x, z: 0, hx: 0.5, hz: 7, r: 0 })),
      ...[6.5, -6.5].map((z, obj) => ({ x: 0, z, hx: 2, hz: 0.45, r: 0, obj })),
      { x: -4, z: 0, hx: 0.5, hz: 0.5, r: 0, obj: 2 }, ...extra,
    ];
    const s = simOf(floor), nav = navOf(s);
    go(nav);
    return { s, nav };
  };
  const log = (x: number, z: number, r: number, hz = 4): Box => ({ x, z, hx: 0.5, hz, r });

  it('thân nằm giữa phòng, hai đầu còn lối: đạt', () => {
    expect(setup().nav.probe(room, [log(0, 0, 90)])).toEqual({ ok: true, linked: true, sealed: 0, mouths: true });
  });
  it('thân chắn ngang cả phòng: hai cửa không tới được nhau', () => {
    const r = setup().nav.probe(room, [log(-5, 0, 90, 5), log(5, 0, 90, 5)]);
    expect([r.ok, r.linked, r.mouths]).toEqual([false, false, true]);
  });
  it('thân nằm ngay trước cửa: hai cửa vẫn tới được nhau nhưng không đạt', () => {
    const r = setup().nav.probe(room, [log(3, 5, 90, 2)]);
    expect([r.ok, r.linked, r.mouths]).toEqual([false, true, false]);
    // lùi ra khỏi lối qua cửa thì đạt
    expect(setup().nav.probe(room, [log(4, 5.4, 90, 2)]).mouths).toBe(true);
  });
  it('thân cắt chéo một góc: có ô bị cắt rời', () => {
    const r = setup().nav.probe(room, [log(7.5, 3.5, -45)]);
    expect([r.ok, r.linked, r.mouths]).toEqual([false, true, true]);
    expect(r.sealed).toBeGreaterThan(3);
  });
  it('góc vốn đã kín thì không tính cho thân mới', () => {
    expect(setup([log(7.5, 3.5, -45)]).nav.probe(room, [log(0, 0, 90)])).toEqual({ ok: true, linked: true, sealed: 0, mouths: true });
  });
  it('cất hộp của cây đang đứng rồi mới thử, thử xong va chạm và lưới y như cũ', () => {
    const { s, nav } = setup(), before = grid(nav), at = () => [s.world.free(-4, 0, 0.45), s.world.free(0, 0, 0.45), s.world.solids.length];
    const was = at();
    // gốc ở (-4, 0): thân nằm về phía +x, chỗ gốc cũ trống lại
    expect(nav.probe(room, [log(1, 0, 90)], 2).ok).toBe(true);
    expect(grid(nav)).toEqual(before);
    expect(at()).toEqual(was);
    expect(was.slice(0, 2)).toEqual([false, true]);
  });
});
