// Ba câu đố: phiến đá, gương, nhìn hộ. Luôn giải được một mình; kẹt lâu thì gợi ý rồi làm dễ.
import { CLASSES, PUZZLE, SCALE } from '../shared/config.ts';
import { trace } from '../shared/beam.ts';
import type { FloorData, FloorRoom, ObjDef, Puzzle } from '../shared/types.ts';
import { inside } from './encounters.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

type Of<K extends Puzzle['kind']> = Extract<Puzzle, { kind: K }>;
const PRESS = 0.9, ALTAR = 1.8;

/** Hướng pháp tuyến đúng của từng gương (gương hai mặt nên lệch 4 nấc cũng được). */
export function mirrorSolution(floor: FloorData, z: Of<'mirrors'>): number[] {
  const at = (id: number) => floor.objs[id];
  const path = [at(z.src), ...z.mirrors.map(at), at(z.crystal)];
  return z.mirrors.map((_, i) => {
    const a = path[i], p = path[i + 1], b = path[i + 2];
    const l = Math.hypot(p.x - a.x, p.z - a.z), m = Math.hypot(b.x - p.x, b.z - p.z);
    return (Math.round(Math.atan2((p.x - a.x) / l - (b.x - p.x) / m, (p.z - a.z) / l - (b.z - p.z) / m) / (Math.PI / 4)) + 8) % 8;
  });
}

/** Một đường ô liền cạnh từ hàng lối vào tới hàng cuối. */
export function seerPath(z: Of<'seer'>, rand: () => number): number[] {
  const safe: number[] = [];
  let col = Math.floor(rand() * z.nx);
  for (let k = 0; k < z.nz; k++) {
    const row = z.dir === 1 ? k : z.nz - 1 - k;
    safe.push(row * z.nx + col);
    // hàng chẵn mới rẽ ngang, để đường không dính thành mảng
    if (k % 2 || k === z.nz - 1) continue;
    const to = Math.floor(rand() * z.nx);
    while (col !== to) { col += Math.sign(to - col); safe.push(row * z.nx + col); }
  }
  return safe;
}

export class Puzzles implements Part {
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0;
  private safe: number[] = [];
  private back = new Map<number, { x: number; z: number }>();
  private sent = new Map<number, string>();
  private s: Sim;
  constructor(s: Sim) { this.s = s; }

  start(r: FloorRoom): void {
    this.room = r; this.since = this.s.now; this.hint = 0; this.back.clear(); this.sent.clear();
    const z = r.puzzle;
    if (z?.kind !== 'seer') return;
    this.safe = seerPath(z, () => this.s.rand());
    // cửa đóng lúc có người đã đứng giữa lưới thì đưa về đầu lối vào
    for (const p of this.s.all()) if (p.m.z > z.z0 - 0.5 && p.m.z < z.z0 + z.nz * z.size + 0.5) {
      p.m.z = z.dir === 1 ? z.z0 - 1 : z.z0 + z.nz * z.size + 1;
      p.m.vx = p.m.vz = p.m.kx = p.m.kz = p.m.dash = 0;
    }
  }
  private stop(): void {
    const r = this.room!;
    for (const p of this.s.all()) if (this.sent.get(p.id)) this.s.seer(p, r.id, null);
    this.sent.clear(); this.room = null;
  }
  private solve(): void {
    const r = this.room!;
    this.stop();
    this.s.clear(r, 'solved');
  }
  /** id phiến → giờ hết lún */ private lingering = new Map<number, number>();
  private pressed(o: ObjDef): boolean {
    const s = this.s;
    const on = s.alive().filter((p) => Math.hypot(p.m.x - o.x, p.m.z - o.z) <= PRESS);
    // Orpheus vừa bước khỏi thì phiến vẫn lún thêm một lúc
    for (const p of on) { const t = CLASSES[p.cls].linger; if (t) this.lingering.set(o.id, s.now + t); }
    if (on.length || (this.lingering.get(o.id) ?? 0) > s.now) return true;
    return s.floor.objs.some((d) => {
      if (d.kind !== 'crate' && d.kind !== 'barrel' && d.kind !== 'oil') return false;
      const c = s.obj(d.id);
      return c.st === 0 && Math.hypot(c.x - o.x, c.z - o.z) <= PRESS;
    });
  }
  private set(o: ObjDef, st: number): void { if (o.st !== st) this.s.setObj(o, st); }

  tick(): void {
    const r = this.room, s = this.s;
    if (!r?.puzzle || s.active !== r) return;
    const t = s.now - this.since;
    if (this.hint < 2 && t >= PUZZLE.hint[this.hint]) {
      this.hint++;
      s.ev({ k: 'room', id: r.id, what: 'hint', n: this.hint });
      if (this.hint === 2 && r.puzzle.kind === 'mirrors') {
        // để lại đúng một gương cho người chơi xoay
        const z = r.puzzle, sol = mirrorSolution(s.floor, z);
        z.mirrors.forEach((id, i) => { if (i) s.setObj(s.obj(id), 0, sol[i]); });
      }
    }
    const z = r.puzzle;
    if (z.kind === 'plates') {
      const gone = Math.max(0, s.size - s.all().filter((p) => !p.awaySince).length);
      let on = 0;
      for (const id of z.plates) { const o = s.obj(id), v = this.pressed(o); this.set(o, v ? 1 : 0); if (v) on++; }
      if (on >= Math.max(1, z.plates.length - gone - (this.hint >= 2 ? 1 : 0))) this.solve();
    } else if (z.kind === 'mirrors') {
      let power = true;
      if (z.plate !== null) { const o = s.obj(z.plate), v = this.pressed(o); this.set(o, v ? 1 : 0); power = v || this.hint >= 2; }
      this.set(s.obj(z.src), power ? 1 : 0);
      const c = s.obj(z.crystal);
      if (power && trace(s.world, s.obj(z.src), z.mirrors.map((id) => s.obj(id)), c).lit) { this.set(c, 1); this.solve(); }
    } else if (z.kind === 'seer') this.seer(r, z, t);
  }

  private seer(r: FloorRoom, z: Of<'seer'>, t: number): void {
    const s = this.s, altar = s.obj(z.altar), up = s.alive(), size = z.size;
    for (const p of up) {
      // đang bay thì không chạm sàn; đang lướt thì Perseus không bị chông đâm
      if (p.skyUntil > s.now || (CLASSES[p.cls].slip && p.m.dash > 0)) continue;
      const iz = Math.floor((p.m.z - z.z0) / size);
      if (iz < 0 || iz >= z.nz || !inside(r, p.m, -0.5)) {
        // chỗ lùi về phải cách mép lưới một quãng, không thì bước ngang là dính chông
        const bz = iz < 0 ? Math.min(p.m.z, z.z0 - 0.8) : iz >= z.nz ? Math.max(p.m.z, z.z0 + z.nz * size + 0.8) : p.m.z;
        this.back.set(p.id, { x: p.m.x, z: bz });
        continue;
      }
      // hai mép sát tường tính vào cột ngoài cùng, không thì đi men là qua
      const ix = Math.min(z.nx - 1, Math.max(0, Math.floor((p.m.x - z.x0) / size))), i = iz * z.nx + ix;
      if (this.safe.includes(i)) { this.back.set(p.id, { x: z.x0 + (ix + 0.5) * size, z: z.z0 + (iz + 0.5) * size }); continue; }
      s.ev({ k: 'spike', i });
      // chia lại hệ số theo số người: chông không đau thêm khi đông
      if (!p.blocking) s.hurtPlayer(p, PUZZLE.seer.dmg / SCALE.dmg[s.size - 1], { pure: true });
      const to = this.back.get(p.id) ?? { x: p.m.x, z: z.dir === 1 ? z.z0 - 1 : z.z0 + z.nz * size + 1 };
      p.m.x = to.x; p.m.z = to.z; p.m.vx = p.m.vz = p.m.kx = p.m.kz = p.m.dash = 0;
    }
    const at = up.filter((p) => Math.hypot(p.m.x - altar.x, p.m.z - altar.z) <= ALTAR);
    this.set(altar, at.length ? 1 : 0);
    const solo = s.all().filter((p) => !p.awaySince).length <= 1;
    const all = this.hint >= 2 || (solo && t % PUZZLE.seer.every < PUZZLE.seer.flash);
    const near = new Set<number>();
    for (const p of up) if (CLASSES[p.cls].glimpse) for (const i of this.safe) {
      const x = z.x0 + ((i % z.nx) + 0.5) * size, zz = z.z0 + (Math.floor(i / z.nx) + 0.5) * size;
      if (Math.hypot(x - p.m.x, zz - p.m.z) <= PUZZLE.seer.healerR) near.add(i);
    }
    for (const p of s.all()) {
      const list = all || at.includes(p) ? this.safe : near.size ? this.safe.filter((i) => near.has(i)) : null;
      const key = list ? list.join() : '';
      if (key === (this.sent.get(p.id) ?? '')) continue;
      this.sent.set(p.id, key);
      s.seer(p, r.id, list, !all && at.includes(p));
    }
  }

  use(p: Player, o: ObjDef): boolean {
    const z = this.room?.puzzle;
    if (!z || this.s.active !== this.room) return false;
    if (z.kind === 'mirrors' && z.mirrors.includes(o.id)) { this.s.setObj(o, o.st, (o.v + 1) % 8); return true; }
    if (z.kind === 'seer' && o.id === z.lever && p.life === 'up') { this.pull(o); return true; }
    return false;
  }
  struck(o: ObjDef, by: Player | null): void {
    const z = this.room?.puzzle;
    // tên của Odysseus xoay gương một nấc
    if (z?.kind === 'mirrors' && this.s.active === this.room && by && CLASSES[by.cls].turnMirror && z.mirrors.includes(o.id)) this.s.setObj(o, o.st, (o.v + 1) % 8);
    if (z?.kind === 'seer' && this.s.active === this.room && o.id === z.lever && by && CLASSES[by.cls].pull) this.pull(o);
  }
  private pull(o: ObjDef): void { this.s.setObj(o, 1); this.solve(); }

  reset(r: FloorRoom): void { this.lingering.clear(); if (this.room === r) this.stop(); }
}
