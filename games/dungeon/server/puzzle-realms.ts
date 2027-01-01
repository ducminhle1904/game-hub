// Hai cõi: nhóm tách đôi ở hai bản của cùng một phòng, đè phiến bên này thì song sắt bên kia mở.
import { CLASSES, MOVE, PUZZLE } from '../shared/config.ts';
import type { FloorRoom, ObjDef, Puzzle, V2 } from '../shared/types.ts';
import type { Player } from './player.ts';
import type { Part, Sim } from './sim.ts';

const PRESS = 0.9;
/** qua gương rồi phải chờ chừng này giây mới qua lại được: mạng trễ hay bấm hai lần không làm nhảy cõi liên tục */
const CROSS_CD = 0.6;
type Realms = Extract<Puzzle, { kind: 'realms' }>;

export class RealmsPuzzle implements Part {
  /** id phiến → giờ hết lún */ private lingering = new Map<number, number>();
  private room: FloorRoom | null = null;
  private since = 0; private hint = 0;
  /** gương đã mở thì mở tới hết */ private open = false;
  private ready = new Map<number, number>();
  private s: Sim;
  constructor(s: Sim) { this.s = s; }

  private get z(): Realms { return this.room!.puzzle as Realms; }
  private get twin(): number { return this.s.realmOf(this.z.twin); }

  /** Đưa một người sang cõi `realm`, đúng chỗ tương ứng ở bản bên đó. */
  private cross(p: Player, realm: number): void {
    if (p.realm === realm) return;
    const { dx, dz } = this.z, k = realm ? 1 : -1, r = this.room!;
    let at: V2 = { x: p.m.x + k * dx, z: p.m.z + k * dz };
    if (!this.s.world.free(at.x, at.z, MOVE.radius)) at = { x: (r.x0 + r.x1) / 2 + (realm ? dx : 0), z: (r.z0 + r.z1) / 2 + (realm ? dz : 0) };
    this.s.place(p, realm, at);
    this.s.ev({ k: 'cross', id: p.id, realm, x: at.x, z: at.z });
  }

  start(r: FloorRoom): void {
    this.room = r; this.since = this.s.now; this.hint = 0; this.open = false; this.ready.clear();
    const z = this.z;
    // phía lối vào: song đầu tiên nằm gần cửa hơn song thứ hai
    const e = Math.sign(this.s.obj(z.steps[1].grate).z - this.s.obj(z.steps[3].grate).z), cz = (r.z0 + r.z1) / 2;
    for (const p of this.s.all()) if ((p.m.z - cz) * e < 3.5) { p.m.z = cz + e * 5; p.m.vx = p.m.vz = p.m.kx = p.m.kz = p.m.dash = 0; }
    const up = this.s.alive();
    for (const p of up.slice(up.length - Math.floor(up.length / 2))) this.cross(p, this.twin);
  }

  private set(o: ObjDef, st: number): void { if (o.st !== st) this.s.setObj(o, st); }

  tick(): void {
    const r = this.room, s = this.s;
    if (!r) return;
    if (s.active !== r) return this.stop();
    const z = this.z, t = s.now - this.since, party = s.party(), here = party.filter((p) => !p.awaySince);
    if (this.hint < 2 && t >= PUZZLE.hint[this.hint]) {
      this.hint++;
      const e = { k: 'room', id: r.id, what: 'hint', n: this.hint } as const;
      s.ev(e); s.evRealm(this.twin, e);
      // lần một mở gương cho qua lại, lần hai mở hết song
      this.open = true;
      if (this.hint === 2) for (const a of z.steps) this.set(s.obj(a.grate), 0);
    }
    // một mình, có người vắng hay thành hồn ma, hoặc một cõi không còn ai: ai cũng qua lại được
    if (here.length <= 1 || party.some((p) => p.awaySince || p.life === 'ghost') || !s.all().length || !s.all(this.twin).length) this.open = true;
    for (const id of z.glass) this.set(s.obj(id), this.open ? 0 : 2);
    for (const a of z.steps) {
      const plate = s.obj(a.plate);
      const here = s.alive(s.realmOf(plate.room)).filter((p) => Math.hypot(p.m.x - plate.x, p.m.z - plate.z) <= PRESS);
      for (const p of here) { const t = CLASSES[p.cls].linger; if (t) this.lingering.set(plate.id, s.now + t); }
      const on = here.length > 0 || (this.lingering.get(plate.id) ?? 0) > s.now;
      this.set(plate, on ? 1 : 0);
      if (on) this.set(s.obj(a.grate), 0);
    }
  }

  use(p: Player, o: ObjDef): boolean {
    if (!this.room || this.s.active !== this.room || p.life !== 'up') return false;
    const z = this.z;
    if (z.glass.includes(o.id)) {
      if (o.st === 0 && this.s.now >= (this.ready.get(p.id) ?? 0)) {
        this.ready.set(p.id, this.s.now + CROSS_CD);
        this.cross(p, p.realm ? 0 : this.twin);
      }
      return true;
    }
    if (!z.ends.includes(o.id)) return false;
    this.pull(o);
    return true;
  }
  struck(o: ObjDef, by: Player | null): void {
    if (this.room && this.s.active === this.room && this.z.ends.includes(o.id) && by && CLASSES[by.cls].pull) this.pull(o);
  }
  private pull(o: ObjDef): void {
    this.set(o, 1);
    const z = this.z, r = this.room!;
    if (!z.ends.every((id) => this.s.obj(id).st === 1)) return;
    for (const a of z.steps) this.set(this.s.obj(a.grate), 0);
    // về cõi chung trước rồi mới xong phòng: clear chỉ dựng người ở cõi chung
    this.stop();
    this.s.clear(r, 'solved');
  }
  /** Xong hoặc huỷ: mọi người về cõi chung, gương tắt. */
  private stop(): void {
    for (const p of this.s.party()) this.cross(p, 0);
    for (const id of this.z.glass) this.set(this.s.obj(id), 2);
    this.room = null;
  }
  reset(r: FloorRoom): void {
    if (this.room !== r) return;
    const z = this.z;
    this.stop();
    for (const a of z.steps) { this.set(this.s.obj(a.grate), 1); this.set(this.s.obj(a.plate), 0); }
    for (const id of z.ends) this.set(this.s.obj(id), 0);
  }
}
