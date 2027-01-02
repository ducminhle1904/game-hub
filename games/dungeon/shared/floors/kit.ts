// Bộ dựng tầng: phòng là hình chữ nhật trên lưới ô 4 m, tường và sàn tự sinh quanh ô, cuối cùng mới lật/xoay theo seed.
import raw from '@hub/assets/kaykit.json' with { type: 'json' };
import { BAMBOO, CELL } from '../config.ts';
import { rng } from '@hub/core/math.ts';
import type { BallDef, SmokeDef, BambooDef, BambooRow, Box, Brook, EnemyKind, FellDef, Groove, FloorData, FloorRoom, KieuDef, Light, ObjDef, ObjKind, Placed, Puzzle, PuzzleKind, RoomKind, V2, Pockets, Wild } from '../types.ts';

export const SIZES = raw as unknown as Record<string, { s: [number, number, number]; t: number }>;
const DEG = 180 / Math.PI;
export const TORCH = 0xff8a36, CANDLE = 0xffb865, FIRE = 0xff7a28;

export interface Room extends FloorRoom { cx: number; cz: number; w: number; d: number; /** số ô cắt ở mỗi góc */ cut: number; /** câu đố sẽ bày trong phòng */ make?: PuzzleKind; /** bộ dựng tự bày đồ phòng đánh */ own?: boolean; /** vỏ rừng: số ô mép bị gặm cho phòng khỏi vuông */ rough?: number; /** mặt bè: không có đất, tầng tự bày */ deck?: boolean; /** trại, lối ra có rương; phòng đánh `false` = không rương */ gift?: boolean; /** vỏ rừng: chỗ đặt tảng đá che đạn của phòng tự bày */ rocks?: V2[]; /** vỏ rừng: mép phẳng, không bụi hay đá lồi ra (sân cầu) */ bare?: boolean }
/** stone: tường, trụ, gạch của hầm · forest: hàng cây, bụi, đất; hộp va chạm giữ vai trò cũ */
export type Shell = 'stone' | 'forest';
/** Một đoạn tường nhìn từ trong phòng: (x,z) giữa mặt tường, (nx,nz) pháp tuyến quay vào phòng. */
export interface Slot { x: number; z: number; nx: number; nz: number; /** đã bày đồ */ used?: boolean }
export interface PropOpts { y?: number; s?: number; solid?: boolean; wall?: boolean }

export class Kit {
  readonly rand: () => number;
  readonly floor: Placed[] = [];
  readonly props: Placed[] = [];
  readonly solids: Box[] = [];
  readonly lights: Light[] = [];
  readonly rooms: Room[] = [];
  readonly objs: ObjDef[] = [];
  readonly pockets: Pockets = {};
  /** rãnh nước của tầng */ readonly grooves: Groove[] = [];
  /** chỉ có ở vỏ rừng */ wild: Wild | null = null;
  /** tầng sẽ bị lật theo trục nào ở `finish`: muốn đặt vật ở phía xa camera thì phải biết trước */ sx = 1; sz = 1;
  /** luật cây đổ của tầng */ fell: FellDef | null = null;
  /** luật tre của tầng 3 chương 3 */ bamboo?: BambooDef;
  /** luật quả cầu của tầng 1 chương 4 */ ball?: BallDef;
  /** luật kiệu của tầng 2 chương 4 */ kieu?: KieuDef;
  /** luật khói của tầng 3 chương 4 */ smoke?: SmokeDef;
  private cells = new Map<string, number>();
  private opened = new Set<string>();
  private doorAt = new Map<string, number>();
  private noFloor = new Set<string>();
  private corridors = 0;
  constructor(seed: number) { this.rand = rng(seed); }

  pick<T>(a: readonly T[]): T { return a[Math.floor(this.rand() * a.length)]; }
  range(a: number, b: number): number { return a + (b - a) * this.rand(); }

  room(kind: RoomKind, name: string, cx: number, cz: number, w: number, d: number, cut = 0, extra: { puzzle?: PuzzleKind; boss?: EnemyKind } = {}): Room {
    const id = this.rooms.length;
    const r: Room = { id, kind, name, cx, cz, w, d, cut, x0: cx * CELL + 0.5, z0: cz * CELL + 0.5, x1: (cx + w) * CELL - 0.5, z1: (cz + d) * CELL - 0.5, doors: [] };
    if (extra.puzzle) r.make = extra.puzzle;
    if (extra.boss) r.boss = extra.boss;
    this.rooms.push(r);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (!this.outside(r, i, j)) this.cells.set(`${cx + i},${cz + j}`, id);
    return r;
  }
  /** Ô nằm hẳn ngoài đường chéo cắt góc. */
  private outside(r: Room, i: number, j: number): boolean { return Math.min(i, r.w - 1 - i) + Math.min(j, r.d - 1 - j) < r.cut - 1; }
  /** Ô bị đường chéo đi qua. */
  private diagonal(r: Room, i: number, j: number): boolean { return r.cut > 0 && Math.min(i, r.w - 1 - i) + Math.min(j, r.d - 1 - j) === r.cut - 1; }
  corridor(cx: number, cz: number, w: number, d: number): void {
    const id = 100 + this.corridors++;
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) this.cells.set(`${cx + i},${cz + j}`, id);
  }

  /** Lối mòn gấp khúc rộng một ô: ô đầu và ô cuối nằm trong hai phòng nó nối, các ô giữa là lối; doors = đầu nào có cửa khoá được. */
  trail(cells: readonly (readonly [number, number])[], doors: [boolean, boolean]): void {
    const id = 100 + this.corridors++, n = cells.length;
    for (const c of cells.slice(1, -1)) this.cells.set(c.join(), id);
    this.open(cells[0], cells[1], doors[0]); this.open(cells[n - 2], cells[n - 1], doors[1]);
  }

  private edge(ax: number, az: number, bx: number, bz: number): { key: string; x: number; z: number; r: number } {
    return ax === bx
      ? { key: `h${ax},${Math.max(az, bz)}`, x: (ax + 0.5) * CELL, z: Math.max(az, bz) * CELL, r: 0 }
      : { key: `v${Math.max(ax, bx)},${az}`, x: Math.max(ax, bx) * CELL, z: (az + 0.5) * CELL, r: 90 };
  }
  /** Thông hai ô kề nhau; door = có cửa song sắt khoá được. Trả id cửa (-1 nếu không). */
  open(a: readonly [number, number], b: readonly [number, number], door = false): number {
    const e = this.edge(a[0], a[1], b[0], b[1]);
    this.opened.add(e.key);
    if (!door) return -1;
    const rooms = [this.cells.get(a.join()), this.cells.get(b.join())].filter((i): i is number => i !== undefined && i < 100);
    const id = this.obj('door', e.x, e.z, e.r, rooms[0] ?? 0);
    for (const i of rooms) this.rooms[i].doors.push(id);
    this.doorAt.set(e.key, id);
    return id;
  }
  /** Tường nứt giữa hai ô, phá được. */
  crack(a: readonly [number, number], b: readonly [number, number], room: number): void {
    const e = this.edge(a[0], a[1], b[0], b[1]);
    this.opened.add(e.key);
    this.obj('crack', e.x, e.z, e.r, room);
  }
  /** Cây to và bụi rậm bít kín lối giữa hai ô, đốn là thông. */
  thicket(a: readonly [number, number], b: readonly [number, number], room: number): void {
    const e = this.edge(a[0], a[1], b[0], b[1]);
    this.opened.add(e.key);
    this.fell!.hide.push(this.obj('tree', e.x, e.z, e.r, room));
    Object.assign(this.solids[this.solids.length - 1], { hx: 2, hz: 0.6 });
  }
  /** Không lát sàn ô này (chỗ đặt cầu thang). */
  hole(cx: number, cz: number): void { this.noFloor.add(`${cx},${cz}`); }

  obj(kind: ObjKind, x: number, z: number, r: number, room: number, st = 0, v = 0): number {
    const id = this.objs.length;
    this.objs.push({ id, kind, x, z, r, st, v, room });
    const box = (hx: number, hz: number, low: boolean) => this.solids.push({ x, z, hx, hz, r, low, obj: id });
    switch (kind) {
      case 'door': box(2, 0.45, false); break;
      case 'crack': box(2, 0.6, false); break;
      case 'mirror': box(0.45, 0.45, true); break;
      case 'beam': case 'crystal': box(0.5, 0.5, true); break;
      case 'brazier': box(0.6, 0.6, true); break;
      case 'chest': box(0.85, 0.65, true); break;
      case 'altar': box(0.8, 0.55, true); break;
      case 'lever': box(0.35, 0.35, true); break;
      case 'camp': box(0.8, 0.8, true); break;
      // vòm rễ của rừng rộng và mỏng hơn hầm thang
      case 'stairs': if (this.wild) box(2.1, 0.75, true); else box(1.3, 1.3, true); break;
      case 'grate': box(2, 0.3, true); break;
      case 'candle': box(0.4, 0.4, true); break;
      case 'pylon': box(0.5, 0.5, true); break;
      case 'stalk': box(0.35, 0.35, true); break;
      case 'shrine': box(1.1, 0.95, true); break;
      case 'drum': box(0.85, 0.85, true); break;
      case 'censer': box(0.75, 0.75, true); break;
      case 'valve': box(0.4, 0.4, true); break;
      // World.setObj dời hộp theo món khi bị ném
      case 'crate': box(0.45, 0.45, true); break;
      case 'barrel': case 'oil': box(0.5, 0.5, true); break;
      case 'statue': box(0.6, 0.6, true); break;
      case 'tree': box(0.45, 0.45, false); break;
      // chỉ bàn thờ đặt đèn mới chặn chân, cột treo đi xuyên được
      case 'hook': if (v === 1) box(0.55, 0.55, true); break;
    }
    return id;
  }
  /** Một vách tre tâm (x,z), dài `len`, dọc trục x (r = 0) hay z (r = 90); `up` = mọc sẵn lúc đầu. */
  bambooWall(room: number, row: BambooRow, x: number, z: number, r: 0 | 90, len: number, up: boolean, w: number = BAMBOO.w): void {
    const obj = this.obj('bamboo', x, z, r, room, up ? 1 : 0, row);
    this.solids.push({ x, z, hx: len / 2, hz: BAMBOO.thick / 2, r, low: true, obj });
    this.bamboo!.walls.push({ obj, room, row, x, z, r, len, w });
  }
  prop(m: string, x: number, z: number, r = 0, o: PropOpts = {}): void {
    const info = SIZES[m];
    if (!info) throw new Error(`Không có model ${m}`);
    const s = o.s ?? 1;
    const p: Placed = { m, x, z, r };
    if (o.y) p.y = o.y;
    if (s !== 1) p.s = s;
    if (o.wall) p.wall = true;
    this.props.push(p);
    if (o.solid) {
      const [w, h, d] = info.s;
      this.solids.push({ x, z, hx: (w * s) / 2 * 0.92, hz: (d * s) / 2 * 0.92, r, low: h * s < 1.2 });
    }
  }
  light(x: number, y: number, z: number, color: number, power: number, range: number, obj?: number): void {
    const l: Light = { x, y, z, color, power, range, flicker: true };
    if (obj !== undefined) l.obj = obj;
    this.lights.push(l);
  }
  brazier(x: number, z: number, room: number, lit: boolean): number {
    const id = this.obj('brazier', x, z, 0, room, lit ? 1 : 0);
    this.light(x, 1.9, z, FIRE, 9, 15, id);
    return id;
  }
  /** Cột đá to làm chỗ nấp giữa phòng. */
  pillar(x: number, z: number, decorated = false): void {
    this.prop(decorated ? 'dun/pillar_decorated' : 'dun/pillar', x, z, 0, { wall: true });
    this.solids.push({ x, z, hx: 0.75, hz: 0.75, r: 0 });
  }

  /** Sinh sàn, tường, cột góc. Trả các đoạn tường theo phòng để bày đồ. */
  shell(style: Shell = 'stone'): Slot[][] {
    const wild: Wild | null = style === 'forest' ? (this.wild = { cells: [], clumps: [], posts: [], gates: [], sets: [] }) : null;
    if (wild) for (const r of this.rooms) if (r.rough) this.gnaw(r, r.rough);
    const slots: Slot[][] = this.rooms.map(() => []);
    const done = new Set<string>();
    /** hướng tường đi qua mỗi đỉnh lưới: bit 1 = dọc x, bit 2 = dọc z */
    const joints = new Map<string, number>();
    const joint = (vx: number, vz: number, bit: number) => { const k = `${vx},${vz}`; joints.set(k, (joints.get(k) ?? 0) | bit); };
    const region = (cx: number, cz: number) => this.cells.get(`${cx},${cz}`);
    const diag = (cx: number, cz: number) => { const id = region(cx, cz); if (id === undefined || id >= 100) return null; const r = this.rooms[id]; return this.diagonal(r, cx - r.cx, cz - r.cz) ? r : null; };
    for (const [key, id] of this.cells) {
      const [cx, cz] = key.split(',').map(Number);
      const cut = diag(cx, cz);
      if (wild && id < 100 && this.rooms[id].deck) { /* mặt bè: client vẽ */ } else if (wild) this.ground(wild, cx, cz, cut); else this.tile(cx, cz, cut);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const other = region(cx + dx, cz + dz);
        const e = this.edge(cx, cz, cx + dx, cz + dz);
        // mép ngoài của ô bị cắt chéo đã có tường chéo thay
        if (cut && other === undefined && this.diagonalEdge(cut, cx, cz, dx, dz)) continue;
        if (other === id) continue;
        if (id < 100 && !this.opened.has(e.key)) slots[id].push({ x: e.x - dx * 0.5, z: e.z - dz * 0.5, nx: -dx, nz: -dz });
        if (done.has(e.key)) continue;
        done.add(e.key);
        const along = e.r === 0 ? 1 : 2;
        const ends: [number, number][] = e.r === 0 ? [[cx, e.z / CELL], [cx + 1, e.z / CELL]] : [[e.x / CELL, cz], [e.x / CELL, cz + 1]];
        if (this.opened.has(e.key)) {
          // hai trụ đá làm khung cửa
          for (const [vx, vz] of ends) joint(vx, vz, 4);
          if (wild && (id === 0 || other === 0)) wild.gates.push({ x: e.x, z: e.z, r: e.r });
          continue;
        }
        for (const [vx, vz] of ends) joint(vx, vz, along);
        if (!wild) {
          const plain = this.rand();
          const m = plain < 0.07 ? 'dun/wall_archedwindow_gated' : plain < 0.11 ? 'dun/wall_broken' : plain < 0.16 ? 'dun/wall_window_closed' : 'dun/wall';
          this.prop(m, e.x, e.z, e.r, { wall: true });
        }
        this.solids.push({ x: e.x, z: e.z, hx: 2, hz: 0.5, r: e.r });
      }
    }
    for (const r of this.rooms) if (r.cut) this.diagonals(r, slots[r.id]);
    for (const [k, bits] of joints) {
      if (!(bits & 4) && (bits & 3) !== 3) continue;
      const [vx, vz] = k.split(',').map(Number);
      if (!wild) this.prop('dun/pillar', vx * CELL, vz * CELL, 0, { wall: true, s: 0.98 });
      else if (bits & 4) wild.posts.push({ x: vx * CELL, z: vz * CELL });
      this.solids.push({ x: vx * CELL, z: vz * CELL, hx: 0.7, hz: 0.7, r: 0 });
    }
    if (wild) for (const r of this.rooms) this.fill(r);
    return slots;
  }
  /** Gặm `n` ô ở mép phòng, chừa ô cạnh lối thông và giữ phòng liền một mảnh, không chỗ nào hẹp hơn hai ô. */
  private gnaw(r: Room, n: number): void {
    const key = (x: number, z: number) => `${x},${z}`, mine = (x: number, z: number) => this.cells.get(key(x, z)) === r.id;
    const rim: [number, number][] = [];
    for (let i = 0; i < r.w; i++) for (let j = 0; j < r.d; j++) if ((i % (r.w - 1) === 0 || j % (r.d - 1) === 0) && mine(r.cx + i, r.cz + j) && !this.diagonal(r, i, j)) rim.push([r.cx + i, r.cz + j]);
    const doors = [...this.opened].map((k) => { const [x, z] = k.slice(1).split(',').map(Number); return k[0] === 'h' ? [x + 0.5, z] : [x, z + 0.5]; });
    for (; n > 0 && rim.length; n--) {
      const [x, z] = rim.splice(Math.floor(this.rand() * rim.length), 1)[0];
      if (doors.some(([dx, dz]) => Math.hypot(dx - x - 0.5, dz - z - 0.5) < 1.9)) { n++; continue; }
      this.cells.delete(key(x, z));
      // mỗi ô còn lại phải nằm trong một khối 2x2 ô của phòng, và mọi ô còn đi tới được nhau
      const left: [number, number][] = [];
      for (let i = r.cx; i < r.cx + r.w; i++) for (let j = r.cz; j < r.cz + r.d; j++) if (mine(i, j)) left.push([i, j]);
      const seen = new Set([key(...left[0])]), todo = [left[0]];
      for (const [i, j] of todo) for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (mine(a, b) && !seen.has(key(a, b))) { seen.add(key(a, b)); todo.push([a, b]); }
      const ok = seen.size === left.length && left.every(([i, j]) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => mine(i + a, j + b) && mine(i + a + 1, j + b) && mine(i + a, j + b + 1) && mine(i + a + 1, j + b + 1)));
      if (!ok) { this.cells.set(key(x, z), r.id); n++; }
    }
  }
  /** Ô đất: ô bị cắt chéo chỉ lấy các phần tư nằm trong phòng. */
  private ground(wild: Wild, cx: number, cz: number, cut: Room | null): void {
    const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL;
    if (!cut) { wild.cells.push({ x, z, h: CELL / 2 }); return; }
    for (const ox of [-1, 1]) for (const oz of [-1, 1]) {
      const dx = Math.min(x + ox - cut.cx * CELL, (cut.cx + cut.w) * CELL - x - ox), dz = Math.min(z + oz - cut.cz * CELL, (cut.cz + cut.d) * CELL - z - oz);
      if (dx + dz > cut.cut * CELL - 0.01) wild.cells.push({ x: x + ox, z: z + oz, h: CELL / 4 });
    }
  }
  /** Phần khung chữ nhật của phòng nằm ngoài tường phải là hộp đặc: luật coi chỗ sau tường là trống, quái hiện ra ở đó thì phòng không bao giờ sạch. */
  private fill(r: Room): void {
    for (let i = 0; i < r.w; i++) for (let j = 0; j < r.d; j++) {
      const x = r.cx + i, z = r.cz + j;
      if (this.cells.get(`${x},${z}`) === undefined) this.solids.push({ x: (x + 0.5) * CELL, z: (z + 0.5) * CELL, hx: CELL / 2, hz: CELL / 2, r: 0 });
      if (!this.diagonal(r, i, j)) continue;
      // bậc thang 1 m phủ nửa ô ngoài đường chéo
      const sx = i < r.w / 2 ? 1 : -1, sz = j < r.d / 2 ? 1 : -1, vx = (sx > 0 ? x : x + 1) * CELL, vz = (sz > 0 ? z : z + 1) * CELL;
      for (let t = 0; t < CELL - 1; t++) { const d = CELL - 1 - t; this.solids.push({ x: vx + sx * (t + 0.5), z: vz + (sz * d) / 2, hx: 0.5, hz: d / 2, r: 0 }); }
    }
  }
  private diagonalEdge(r: Room, cx: number, cz: number, dx: number, dz: number): boolean {
    const i = cx - r.cx, j = cz - r.cz;
    return this.diagonal(r, i, j) && ((dx < 0 && i < r.w / 2) || (dx > 0 && i > r.w / 2) || (dz < 0 && j < r.d / 2) || (dz > 0 && j > r.d / 2));
  }
  private diagonals(r: Room, slots: Slot[]): void {
    const L = r.cut * CELL, n = Math.round((L * Math.SQRT2) / 4), s = (L * Math.SQRT2) / n / 4;
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const vx = (sx > 0 ? r.cx : r.cx + r.w) * CELL, vz = (sz > 0 ? r.cz : r.cz + r.d) * CELL;
      const yaw = sx * sz > 0 ? 45 : -45, nx = sx * Math.SQRT1_2, nz = sz * Math.SQRT1_2;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = vx + sx * L * (1 - t), z = vz + sz * L * t;
        if (!this.wild) this.prop('dun/wall', x, z, yaw, { wall: true, s });
        this.solids.push({ x, z, hx: 2 * s, hz: 0.5, r: yaw });
        slots.push({ x: x + nx * 0.5, z: z + nz * 0.5, nx, nz });
      }
      for (const [x, z] of [[vx + sx * L, vz], [vx, vz + sz * L]]) {
        if (!this.wild) this.prop('dun/pillar', x, z, 0, { wall: true });
        this.solids.push({ x, z, hx: 0.7, hz: 0.7, r: 0 });
      }
    }
  }
  private tile(cx: number, cz: number, cut: Room | null): void {
    if (this.noFloor.has(`${cx},${cz}`)) return;
    const x = (cx + 0.5) * CELL, z = (cz + 0.5) * CELL, q = () => Math.floor(this.rand() * 4) * 90;
    const k = this.rand();
    if (cut || k < 0.3) {
      // ô ghép bốn viên nhỏ cho đỡ lặp
      const L = (cut?.cut ?? 0) * CELL;
      for (const ox of [-1, 1]) for (const oz of [-1, 1]) {
        const px = x + ox, pz = z + oz;
        if (cut) {
          const dx = Math.min(px - cut.cx * CELL, (cut.cx + cut.w) * CELL - px), dz = Math.min(pz - cut.cz * CELL, (cut.cz + cut.d) * CELL - pz);
          if (dx + dz < L - 0.01) continue;
        }
        const t = this.rand();
        const m = t < 0.08 ? 'dun/floor_tile_small_broken_A' : t < 0.15 ? 'dun/floor_tile_small_broken_B' : t < 0.18 ? 'dun/floor_tile_small_weeds_A' : 'dun/floor_tile_small';
        this.floor.push({ m, x: px, y: -0.15, z: pz, r: q() });
      }
      return;
    }
    this.floor.push({ m: k < 0.34 ? 'dun/floor_tile_large_rocks' : 'dun/floor_tile_large', x, y: -0.15, z, r: q() });
  }

  /** Lật tầng theo (sx, sz) rồi đóng gói. */
  finish(n: number, seed: number, size: number, name: string, sx: number, sz: number, spawn: V2[]): Omit<FloorData, 'ch' | 'look'> {
    const round = (v: number) => Math.round(v * 1000) / 1000 || 0;
    const pos = <T extends { x: number; z: number }>(p: T): T => ({ ...p, x: round(p.x * sx), z: round(p.z * sz) });
    const turn = (deg: number) => { const a = deg / DEG; return round(Math.atan2(sx * Math.sin(a), sz * Math.cos(a)) * DEG); };
    const dir = (v: number) => ((Math.round(turn(v * 45) / 45) % 8) + 8) % 8;
    const angled = <T extends { x: number; z: number; r: number }>(p: T): T => ({ ...pos(p), r: turn(p.r) });
    const rooms: FloorRoom[] = this.rooms.map(({ cx: _a, cz: _b, w: _c, d: _d, cut: _e, make: _f, own: _g, rough: _h, deck: _i, gift: _j, rocks: _k, bare: _l, ...r }) => {
      const out: FloorRoom = { ...r, x0: Math.min(r.x0 * sx, r.x1 * sx), x1: Math.max(r.x0 * sx, r.x1 * sx), z0: Math.min(r.z0 * sz, r.z1 * sz), z1: Math.max(r.z0 * sz, r.z1 * sz) };
      if (r.spots) out.spots = r.spots.map(pos);
      if (r.sleep) out.sleep = { groups: r.sleep.groups.map(pos), patrols: r.sleep.patrols.map((q) => ({ ...q, points: q.points.map(pos) })) };
      const p = r.puzzle;
      if (p?.kind === 'ford') out.puzzle = { ...p, links: p.links.map((l) => ({ ...l, v: ((Math.round(turn(l.v * 15) / 15) % 24) + 24) % 24 })) };
      if (p?.kind === 'lure') out.puzzle = { ...p, walk: p.walk.map(pos) };
      if (p?.kind === 'guide') out.puzzle = { ...p, x0: round(p.x0 * sx), z0: round(p.z0 * sz), sx: (p.sx * sx) as 1 | -1, sz: (p.sz * sz) as 1 | -1 };
      if (p?.kind === 'realms') out.puzzle = { ...p, dx: round(p.dx * sx), dz: round(p.dz * sz) };
      if (p?.kind === 'seer' || p?.kind === 'veil') {
        const xa = p.x0 * sx, xb = (p.x0 + p.nx * p.size) * sx, za = p.z0 * sz, zb = (p.z0 + p.nz * p.size) * sz;
        out.puzzle = { ...p, x0: Math.min(xa, xb), z0: Math.min(za, zb), dir: (p.dir * sz) as 1 | -1 } satisfies Puzzle;
      }
      return out;
    });
    const { cell, crypt } = this.pockets, pockets: Pockets = {};
    if (cell) pockets.cell = { ...cell, at: pos(cell.at), mazeAt: pos(cell.mazeAt) };
    if (crypt) pockets.crypt = { ...crypt, at: pos(crypt.at) };
    const objs = this.objs.map((o) => ({ ...angled(o), v: o.kind === 'mirror' || o.kind === 'beam' ? dir(o.v) : o.v }));
    const floor = this.floor.map(angled), props = this.props.map(angled);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of floor) { x0 = Math.min(x0, p.x - 2); x1 = Math.max(x1, p.x + 2); z0 = Math.min(z0, p.z - 2); z1 = Math.max(z1, p.z + 2); }
    for (const c of this.wild?.cells ?? []) { x0 = Math.min(x0, c.x * sx - c.h); x1 = Math.max(x1, c.x * sx + c.h); z0 = Math.min(z0, c.z * sz - c.h); z1 = Math.max(z1, c.z * sz + c.h); }
    for (const r of this.rooms) if (r.deck) { const o = rooms[r.id]; x0 = Math.min(x0, o.x0); x1 = Math.max(x1, o.x1); z0 = Math.min(z0, o.z0); z1 = Math.max(z1, o.z1); }
    const w = this.wild, wild = w && { cells: w.cells.map(pos), clumps: w.clumps.map(angled), posts: w.posts.map(pos), gates: w.gates.map(angled), sets: w.sets.map(angled) };
    const flip = <T extends Brook>(g: T): T => ({ ...g, x0: round(Math.min(g.x0 * sx, g.x1 * sx)), x1: round(Math.max(g.x0 * sx, g.x1 * sx)), z0: round(Math.min(g.z0 * sz, g.z1 * sz)), z1: round(Math.max(g.z0 * sz, g.z1 * sz)) });
    const fell = this.fell && { ...this.fell, brook: this.fell.brook.map(flip), ...(this.fell.dummy && { dummy: pos(this.fell.dummy) }) };
    const tide = this.grooves.length ? { grooves: this.grooves.map((g) => ({ ...g, x0: round(Math.min(g.x0 * sx, g.x1 * sx)), x1: round(Math.max(g.x0 * sx, g.x1 * sx)), z0: round(Math.min(g.z0 * sz, g.z1 * sz)), z1: round(Math.max(g.z0 * sz, g.z1 * sz)) })) } : undefined;
    const b = this.bamboo, bamboo: BambooDef | undefined = b && {
      // lật trục không đổi trục dọc của vách nên r giữ nguyên
      rooms: b.rooms, walls: b.walls.map(pos), ...(b.dummy && { dummy: pos(b.dummy) }), ...(b.hall && { hall: angled(b.hall) }),
      ...(b.treant && { treant: { drum: b.treant.drum, trees: b.treant.trees, brink: b.treant.brink, edge: b.treant.edge.map(pos) } }),
    };
    const q = this.ball, ball: BallDef | undefined = q && {
      rooms: q.rooms, gate: q.gate, row: q.row.map(pos), decor: q.decor.map(angled), white: q.white.map(pos), scene: { room: q.scene.room, kieu: angled(q.scene.kieu), path: q.scene.path.map(pos) },
    };
    const road = this.kieu, kieu: KieuDef | undefined = road && { ...road, start: { ...road.start, dummy: pos(road.start.dummy) }, legs: road.legs.map((l) => ({ ...l, routes: l.routes.map((r) => r.map(pos)) })), decor: road.decor.map(angled) };
    const h = this.smoke, smoke: SmokeDef | undefined = h && {
      rooms: h.rooms, gate: h.gate, row: h.row.map(pos), decor: h.decor.map(angled), hall: { room: h.hall.room, ball: pos(h.hall.ball), route: h.hall.route.map(pos), perches: h.hall.perches.map(pos) },
    };
    return {
      ...(tide && { tide }), ...(fell && { fell }), ...(wild && { wild }), ...(bamboo && { bamboo }), ...(ball && { ball }), ...(kieu && { kieu }), ...(smoke && { smoke }),
      n, seed, size, name, floor, props, solids: this.solids.map(angled), lights: this.lights.map(pos), rooms, objs,
      spawn: spawn.map(pos), pockets, bounds: { x0: x0 - 1, z0: z0 - 1, x1: x1 + 1, z1: z1 + 1 },
    };
  }
}
