// Tầng giả nhỏ, quái giả đứng yên và vài hàm điều khiển phòng cho test.
import { Nav } from '../server/nav.ts';
import { CLASSES, DT, ENEMIES } from '../shared/config.ts';
import { BTN } from '../shared/types.ts';
import type { ClassId, EnemyKind, FloorData, GameEvent, Input, ObjDef, ServerMsg } from '../shared/types.ts';
import { newMove } from '../shared/world.ts';
import { Player } from '../server/player.ts';
import { Room } from '../server/room.ts';
import type { Foe, Part, Sim } from '../server/sim.ts';

export type ObjSpec = Partial<ObjDef> & { kind: ObjDef['kind']; x: number; z: number };

export function fakeFloor(n: number, seed: number, size: number, objs: ObjSpec[] = []): FloorData {
  return {
    n, seed, size, name: 'Tầng thử', ch: 1, look: 'crypt', floor: [], props: [], lights: [], solids: [],
    rooms: [{ id: 0, kind: 'fight', name: 'Phòng thử', x0: -20, z0: -20, x1: 20, z1: 20, doors: [] }],
    pockets: {},
    objs: objs.map((o, id) => ({ r: 0, st: 0, v: 0, room: 0, ...o, id })),
    spawn: [{ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 1, z: -1 }, { x: -1, z: -1 }],
    bounds: { x0: -30, z0: -30, x1: 30, z1: 30 },
  };
}

export interface FakePart extends Part { used: number[]; struck_: number[]; resets: number }
export const makeFoe = (s: Sim, id: number, kind: EnemyKind, x: number, z: number, room: number): Foe => {
  const d = ENEMIES[kind];
  const f: Foe = {
    id, kind, x, z, yaw: Math.PI, vx: 0, vz: 0, kx: 0, kz: 0, hp: d.hp, mhp: d.hp, r: d.r, room, act: 0, dead: false,
    wet: 0, oiled: 0, burn: 0, frozen: 0, mark: 0, chill: 0, stun: 0, groggy: 0, spawn: 0, wetBy: 0, oiledBy: 0, frozenBy: 0, markBy: 0, burnBy: 0,
    stagger: 0, immune: false, block: false, taunt: 0, tauntUntil: 0, hist: [], ai: {},
  };
  s.foes.set(id, f);
  return f;
};

export function setup(classes: ClassId[] = ['warrior'], o: { objs?: ObjSpec[]; level?: 0 | 1 | 2; code?: string; walls?: FloorData['solids'] } = {}) {
  const clock = { now: 0 };
  const part: FakePart = {
    used: [], struck_: [], resets: 0,
    tick() {},
    use(_p, obj) { this.used.push(obj.id); return true; },
    struck(obj) { this.struck_.push(obj.id); },
    reset() { this.resets++; },
  };
  let nextFoe = 1000;
  const room = new Room(o.code ?? 'TEST', (n, seed, size) => ({ ...fakeFloor(n, seed, size, o.objs), solids: o.walls ?? [] }), clock, { level: o.level ?? 1 }, {
    seed: () => 42,
    parts: (s) => ({ brains: new Map(), nav: new Nav(s), spawn: (kind, x, z, r) => makeFoe(s, nextFoe++, kind, x, z, r), list: [part] }),
  });
  const g = room.game;
  const msgs = new Map<number, ServerMsg[]>();
  const add = (cls?: ClassId, id = room.players.size + 1) => {
    const got: ServerMsg[] = [];
    msgs.set(id, got);
    const p = new Player(id, `P${id}`, 0, false, (s) => got.push(JSON.parse(s)));
    room.join(p);
    if (cls) room.handle(p, { t: 'cls', c: cls });
    return p;
  };
  const players = classes.map((c) => add(c));
  room.handle(players[0], { t: 'start' });

  const q = new Map<number, number>();
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { clock.now += DT; room.tick(); } };
  /** gửi một input rồi chạy một tick */
  const send = (p: Player, b = 0, aim = { x: p.m.x, z: p.m.z + 3 }, extra: Partial<Input> = {}) => {
    const n = (q.get(p.id) ?? 0) + 1;
    q.set(p.id, n);
    room.handle(p, { t: 'in', i: [{ q: n, mx: 0, mz: 0, yaw: p.m.yaw, b, ax: aim.x, az: aim.z, ...extra }] });
  };
  const press = (p: Player, b: number, aim?: { x: number; z: number }) => { send(p, b, aim); tick(); send(p, 0, aim); tick(); };
  /** giữ nút trong một khoảng giây */
  const hold = (p: Player, b: number, sec: number, aim?: { x: number; z: number }) => { for (let t = 0; t < sec; t += DT) { send(p, b, aim); tick(); } };
  const run = (sec: number) => tick(Math.ceil(sec / DT));
  const place = (p: Player, x: number, z: number, yaw = 0) => { p.m = newMove({ x, z }, yaw); };
  const foe = (kind: EnemyKind, x: number, z: number) => g.spawn(kind, x, z, 0);
  const events = (p: Player = players[0]): GameEvent[] => (msgs.get(p.id) ?? []).flatMap((m) => (m.t === 's' ? m.ev ?? [] : []));
  const cd = (cls: ClassId, s: 'a' | 'b' | 'q' | 'r') => CLASSES[cls].skills[s].cd;
  return { room, g, clock, players, add, msgs, part, tick, send, press, hold, run, place, foe, events, cd, BTN };
}
