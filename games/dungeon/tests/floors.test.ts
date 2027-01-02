import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import kit from '@hub/assets/kaykit.json' with { type: 'json' };
import { CHAPTERS, CHAPTER_IDS, lastFloor } from '../shared/chapters.ts';
import { buildFloor } from '../shared/floors/index.ts';
import { trace } from '../shared/beam.ts';
import { USE_RANGE } from '../shared/config.ts';
import { World } from '../shared/world.ts';
import type { FloorData, FloorRoom, V2 } from '../shared/types.ts';

const STEP = 0.5, R = 0.6;
/** Loang từ chỗ xuất hiện khi mọi cửa mở, tường nứt đã vỡ, đồ khiêng được dọn đi, cầu của Dựng Lối đã gác, cây câu đố và cây chắn phòng giấu đã đổ. */
function flood(f: FloorData, from: V2 = f.spawn[0]): [number, number][] {
  const w = new World(f);
  for (const o of f.objs) {
    if (o.kind === 'door' || o.kind === 'grate') w.setObj([o.id, 0, 0, o.x, o.z]);
    if (o.kind === 'crack') w.setObj([o.id, 1, 0, o.x, o.z]);
    if (o.kind === 'notch') w.setObj([o.id, 1, 0, o.x, o.z]);
    if (o.kind === 'thorn' || f.fell?.hide.includes(o.id) || f.fell?.soft.includes(o.id)) w.setObj([o.id, 2, 0, o.x, o.z]);
    if (o.kind === 'crate' || o.kind === 'oil' || o.kind === 'barrel') w.setObj([o.id, 2, 0, o.x, o.z]);
  }
  const seen = new Set<string>(), out: [number, number][] = [];
  const todo: [number, number][] = [[Math.round(from.x / STEP), Math.round(from.z / STEP)]];
  seen.add(todo[0].join());
  while (todo.length) {
    const [i, j] = todo.pop()!;
    out.push([i * STEP, j * STEP]);
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const k = `${a},${b}`;
      if (seen.has(k) || !w.free(a * STEP, b * STEP, R)) continue;
      seen.add(k); todo.push([a, b]);
    }
  }
  return out;
}

const seedWith = (n: number, kind: string) => { let s = 1; while (!buildFloor(n, s, 2).rooms.some((r) => r.puzzle?.kind === kind)) s++; return s; };

describe('cụm phòng tách riêng', () => {
  const gap = (a: FloorRoom, b: FloorRoom) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1));
  it('đúng tầng, xa đường chính ít nhất 12 m, không nối cửa, tới được mọi chỗ; 200 hạt', () => {
    for (let n = 1; n <= lastFloor(1); n++) for (let seed = 1; seed <= 200; seed++) {
      const f = buildFloor(n, seed, 1 + (seed % 4)), tag = `tầng ${n} hạt ${seed}`, { cell, crypt } = f.pockets;
      expect(!!cell, tag).toBe(true);
      expect(!!crypt, tag).toBe(f.rooms.some((r) => r.boss === 'king'));
      const apart = f.rooms.filter((r) => r.realm), main = f.rooms.filter((r) => !r.realm);
      for (const a of apart) {
        for (const b of main) expect(gap(a, b), `${tag} ${a.name} / ${b.name}`).toBeGreaterThanOrEqual(12);
        for (const b of apart) if (b.realm !== a.realm) expect(gap(a, b), `${tag} ${a.name} / ${b.name}`).toBeGreaterThanOrEqual(12);
        for (const id of a.doors) expect(main.some((r) => r.doors.includes(id)), tag).toBe(false);
      }
      const inRoom = (p: V2, id: number) => { const r = f.rooms[id]; return p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1; };
      const w = new World(f);
      if (cell) {
        expect(inRoom(cell.at, cell.room) && inRoom(cell.mazeAt, cell.maze), tag).toBe(true);
        expect(f.rooms[cell.room].realm === cell.realm && f.rooms[cell.maze].realm === cell.realm, tag).toBe(true);
        expect(cell.gates.length).toBe(3);
        const reach = flood(f, cell.at);
        for (const p of [cell.mazeAt, ...cell.gates.map((i) => f.objs[i]), ...f.rooms[cell.room].spots!]) expect(reach.some(([x, z]) => Math.hypot(x - p.x, z - p.z) <= USE_RANGE), tag).toBe(true);
        expect(w.free(cell.at.x, cell.at.z, R) && w.free(cell.mazeAt.x, cell.mazeAt.z, R), tag).toBe(true);
      }
      if (crypt) {
        expect(inRoom(crypt.at, crypt.room) && w.free(crypt.at.x, crypt.at.z, R), tag).toBe(true);
        const reach = flood(f, crypt.at);
        expect(crypt.candles.length).toBe(3);
        for (const p of [...crypt.candles.map((i) => f.objs[i]), ...f.rooms[crypt.room].spots!]) expect(reach.some(([x, z]) => Math.hypot(x - p.x, z - p.z) <= USE_RANGE), tag).toBe(true);
      }
    }
  });
  it('vực tối và hai cõi ra khoảng một nửa số hạt', () => {
    for (const [n, kind] of [[1, 'realms'], [2, 'veil']] as const) {
      let hit = 0;
      for (let seed = 1; seed <= 200; seed++) if (buildFloor(n, seed, 2).rooms.some((r) => r.puzzle?.kind === kind)) hit++;
      expect(hit).toBeGreaterThan(70);
      expect(hit).toBeLessThan(130);
    }
  });
  it('lật trục: bản cõi âm trùng bản chung, điểm trong pockets nằm đúng phòng ở mọi kiểu lật', () => {
    const flips = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const f = buildFloor(1, seed, 2), r = f.rooms.find((x) => x.puzzle?.kind === 'realms'), z = r?.puzzle;
      if (z?.kind !== 'realms') continue;
      const t = f.rooms[z.twin];
      flips.add(`${Math.sign(z.dz)},${Math.sign(f.rooms[f.pockets.cell!.room].x0)},${Math.sign(f.spawn[2].z - f.spawn[0].z)}`);
      expect([t.x0 - r!.x0, t.z0 - r!.z0]).toEqual([z.dx, z.dz]);
      for (const [a, b] of [[z.steps[0].grate, z.steps[1].grate], [z.ends[0], z.ends[1]], [z.glass[0], z.glass[1]]].slice(1)) {
        expect(f.objs[b].x - f.objs[a].x).toBeCloseTo(z.dx);
        expect(f.objs[b].z - f.objs[a].z).toBeCloseTo(z.dz);
      }
    }
    expect(flips.size).toBeGreaterThanOrEqual(2);
  });
});

/** mọi tầng của mọi chương */
const ALL = CHAPTER_IDS.flatMap((ch) => Array.from({ length: lastFloor(ch) }, (_, i) => [ch, i + 1] as const));

describe('dựng tầng', () => {
  // chín tầng đã mở phải y nguyên từng số: phần dựng chung gọi thêm một lần rand() là mọi tầng đổi
  it.each([[1, 1, '60f7663e1561433e'], [1, 2, '5c6ff9d1634e4d66'], [1, 3, '477cf75246e40a83'], [2, 1, '54afbc156ad6443a'], [2, 2, '2edcff4ca29451e0'], [2, 3, '331b210477d9259c'],
    [3, 1, '406662920b4f9e87'], [3, 2, '4ab3a69d631301ba'], [3, 3, 'c0a66a30e0311c40']] as const)('chương %i tầng %i: mã băm 200 hạt, 4 cỡ nhóm không đổi', (ch, n, want) => {
    const h = createHash('sha256');
    for (let seed = 1; seed <= 200; seed++) for (const size of [1, 2, 3, 4]) h.update(JSON.stringify(buildFloor(n, seed, size, ch)));
    expect(h.digest('hex').slice(0, 16)).toBe(want);
  }, 30_000);
  for (const [ch, n] of ALL) for (const size of [1, 2, 3, 4]) {
    it(`chương ${ch}, tầng ${n}, ${size} người, 30 seed`, () => {
      for (let seed = 1; seed <= 30; seed++) {
        const f = buildFloor(n, seed, size, ch), tag = `seed ${seed}`;
        expect(JSON.stringify(buildFloor(n, seed, size, ch)), tag).toBe(JSON.stringify(f));
        expect([f.ch, f.n, f.look], tag).toEqual([ch, n, CHAPTERS[ch].floors[n - 1].look]);
        for (const p of [...f.floor, ...f.props]) expect(kit, p.m).toHaveProperty([p.m]);
        for (const p of f.spawn) expect(new World(f).free(p.x, p.z, R), `${tag} spawn`).toBe(true);
        // phòng tách riêng loang từ chỗ tới của nó
        const { cell, crypt } = f.pockets, twin = f.rooms.find((r) => r.kind === 'twin');
        const reach = [f.spawn[0], cell?.at, crypt?.at, twin && { x: (twin.x0 + twin.x1) / 2, z: (twin.z0 + twin.z1) / 2 }].flatMap((p) => (p ? flood(f, p) : []));
        for (const r of f.rooms) expect(reach.some(([x, z]) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1), `${tag} phòng ${r.name}`).toBe(true);
        for (const o of f.objs) expect(reach.some(([x, z]) => Math.hypot(x - o.x, z - o.z) <= USE_RANGE), `${tag} ${o.kind} ${o.id}`).toBe(true);
        // không món nào nằm trong tường hay đồ tĩnh
        for (const o of f.objs) {
          if (o.kind === 'door' || o.kind === 'crack') continue;
          const statics = new World({ ...f, solids: f.solids.filter((s) => s.obj === undefined), objs: [] });
          expect(statics.free(o.x, o.z, 0.3), `${tag} ${o.kind} ${o.id} trong tường`).toBe(true);
        }
        for (const s of f.rooms.flatMap((r) => r.spots ?? [])) expect(new World(f).free(s.x, s.z, 0.6), `${tag} spot`).toBe(true);
        for (const r of f.rooms) {
          const p = r.puzzle;
          if (p?.kind !== 'mirrors') continue;
          const w = new World(f), src = f.objs[p.src], crystal = f.objs[p.crystal], mirrors = p.mirrors.map((i) => ({ ...f.objs[i] }));
          expect(mirrors.length).toBe(Math.max(2, size));
          expect(trace(w, src, mirrors, crystal).lit, `${tag} chưa giải`).toBe(false);
          let solved = false;
          for (let c = 0; c < 8 ** mirrors.length && !solved; c++) {
            mirrors.forEach((m, i) => { m.v = (c >> (i * 3)) & 7; });
            solved = trace(w, src, mirrors, crystal).lit;
          }
          expect(solved, `${tag} có nghiệm`).toBe(true);
        }
      }
    });
  }
  it('có ít nhất 3 kiểu bố cục mỗi tầng, đủ loại phòng và câu đố theo số người', () => {
    for (const [ch, n] of ALL) {
      const shapes = new Set(Array.from({ length: 30 }, (_, s) => buildFloor(n, s + 1, 2, ch).rooms.map((r) => `${r.x0},${r.z0}`).join()));
      expect(shapes.size).toBeGreaterThanOrEqual(3);
    }
    for (const size of [1, 2, 4]) {
      const f = buildFloor(1, seedWith(1, 'plates'), size), p = f.rooms.find((r) => r.puzzle)!.puzzle!;
      expect(p.kind === 'plates' && p.plates.length).toBe(Math.max(2, size));
      expect(f.objs.filter((o) => o.kind === 'crate' && f.rooms[o.room].puzzle).length).toBeGreaterThanOrEqual(2);
      const m = buildFloor(2, 3, size).rooms.find((r) => r.puzzle?.kind === 'mirrors')!.puzzle!;
      expect(m.kind === 'mirrors' && m.plate === null).toBe(size === 1);
    }
  });
});
