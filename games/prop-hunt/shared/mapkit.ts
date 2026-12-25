// Bộ dựng map: hàm trợ giúp để map viết ngắn, tất định theo seed.
import type { Block, Env, Interactable, LightDef, MapData, Mover, Placed, V3, Zone, ZoneKind } from './types.ts';
import { FRAGILE, canBeProp, isOccluder, shapesOf, sizeOf } from './catalog.ts';
import { MOVE } from './config.ts';

export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
type PutOpt = Partial<Pick<Placed, 'y' | 's' | 'solid' | 'prop' | 'fragile' | 'explosive' | 'tint' | 'occlude'>>;
export interface Rect { x0: number; z0: number; x1: number; z1: number }

export class MapKit {
  readonly rnd: () => number;
  readonly data: MapData;
  constructor(id: string, name: string, desc: string, seed: number, size: { w: number; d: number }, env: Env, gravity = MOVE.gravity) {
    this.rnd = rng(seed);
    this.data = {
      id, name, desc, seed, gravity, env, bounds: { x0: -size.w / 2, z0: -size.d / 2, x1: size.w / 2, z1: size.d / 2 },
      placed: [], blocks: [], solids: [], interact: [], lights: [], zones: [], movers: [], hunterSpawns: [], propSpawns: [], pickups: [],
    };
  }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.rnd() * l.length)]; }
  range(a: number, b: number): number { return a + this.rnd() * (b - a); }
  chance(p: number): boolean { return this.rnd() < p; }

  /** Đặt model tại (x,z), quay r độ. Mặc định: chắn đường nếu có hình va chạm, là prop nếu catalog cho phép. */
  put(m: string, x: number, z: number, r = 0, o: PutOpt = {}): Placed {
    const s = o.s ?? 1;
    const prop = o.prop ?? (canBeProp(m) && s === 1);
    const p: Placed = { m, x, y: o.y ?? 0, z, r, s, solid: o.solid ?? shapesOf(m).length > 0, prop, occlude: o.occlude ?? (isOccluder(m) || sizeOf(m)[1] * s >= 2.3) };
    if (o.fragile ?? (prop && FRAGILE.test(m))) p.fragile = true;
    if (o.explosive) p.explosive = true;
    if (o.tint !== undefined) p.tint = o.tint;
    this.data.placed.push(p);
    return p;
  }
  /** Đặt đồ lên mặt trên của món khác, lệch (dx,dz) theo hướng quay của món đó. */
  on(base: Placed, m: string, dx = 0, dz = 0, r = 0, o: PutOpt = {}): Placed {
    const a = (base.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const sh = shapesOf(base.m);
    const top = (sh.length ? Math.max(...sh.map((b) => b.y1)) : sizeOf(base.m)[1]) * base.s;
    return this.put(m, base.x + dx * c + dz * s, base.z - dx * s + dz * c, base.r + r, { y: base.y + top, ...o });
  }
  /** Lát gạch kín hình chữ nhật, MẶT TRÊN gạch nằm ở y = top (mặc định 0). m có thể là danh sách để trộn ngẫu nhiên. */
  floor(m: string | string[], a: Rect, o: { top?: number; thick?: number; spin?: boolean; tint?: number } = {}): void {
    const list = Array.isArray(m) ? m : [m];
    const [w, , d] = sizeOf(list[0]).map((v) => Math.max(1, Math.round(v))) as [number, number, number];
    for (let x = a.x0 + w / 2; x < a.x1; x += w) for (let z = a.z0 + d / 2; z < a.z1; z += d) {
      const id = this.pick(list);
      const th = o.thick ?? (/weeds|decorated|rock|broken/.test(id) ? 0.1 : sizeOf(id)[1]);
      this.put(id, x, z, o.spin ? Math.floor(this.rnd() * 4) * 90 : 0, { y: (o.top ?? 0) - th, solid: false, prop: false, tint: o.tint, occlude: false });
    }
  }
  /** Dãy tường từ (x0,z0) tới (x1,z1) (song song trục), mỗi tấm dài bằng bề rộng model. m là danh sách theo thứ tự, hoặc một model lặp lại. */
  wall(m: string | string[], x0: number, z0: number, x1: number, z1: number, o: PutOpt & { flip?: boolean } = {}): Placed[] {
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    const r = (Math.atan2(-uz, ux) * 180) / Math.PI + (o.flip ? 180 : 0);
    const out: Placed[] = [];
    let at = 0, i = 0;
    while (at < len - 0.1) {
      const id = Array.isArray(m) ? m[i % m.length] : m;
      const w = Math.round(sizeOf(id)[0] * 2) / 2;
      out.push(this.put(id, x0 + ux * (at + w / 2), z0 + uz * (at + w / 2), r, { prop: false, ...o }));
      at += w; i++;
    }
    return out;
  }
  /** Rải ngẫu nhiên n món từ list vào vùng, không đè lên đồ/tường/điểm sinh đã có. Trả về các món đã đặt. */
  scatter(list: string[], n: number, a: Rect, o: PutOpt & { gap?: number; snap?: boolean } = {}): Placed[] {
    const out: Placed[] = [];
    for (let i = 0; i < n; i++) {
      const m = this.pick(list);
      const [w, , d] = sizeOf(m), rad = (Math.max(w, d) / 2) * (o.s ?? 1) + (o.gap ?? 0.35);
      for (let k = 0; k < 24; k++) {
        const x = this.range(a.x0 + rad, a.x1 - rad), z = this.range(a.z0 + rad, a.z1 - rad);
        if (!this.clear(x, z, rad)) continue;
        out.push(this.put(m, x, z, o.snap ? Math.floor(this.rnd() * 4) * 90 : this.range(0, 360), o));
        break;
      }
    }
    return out;
  }
  /** Vòng tròn bán kính rad tại (x,z) có trống không (xét mọi thứ dưới 2.4m). */
  clear(x: number, z: number, rad: number): boolean {
    const hit = (ox: number, oz: number, hx: number, hz: number, deg: number) => {
      const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), rx = x - ox, rz = z - oz;
      const dx = Math.max(0, Math.abs(rx * c - rz * s) - hx), dz = Math.max(0, Math.abs(rx * s + rz * c) - hz);
      return dx * dx + dz * dz < rad * rad;
    };
    const D = this.data;
    for (const p of D.placed) { if (!p.solid || p.y > 2.4) continue; const [w, , d] = sizeOf(p.m); const t = /tree/.test(p.m) ? 0.3 : 1; if (hit(p.x, p.z, (w / 2) * p.s * t, (d / 2) * p.s * t, p.r)) return false; }
    for (const b of D.blocks) if (b.solid && b.y < 2.4 && hit(b.x, b.z, b.w / 2, b.d / 2, b.r)) return false;
    for (const b of D.solids) if (b.y0 < 2.4 && hit(b.x, b.z, b.hx, b.hz, b.r)) return false;
    for (const t of D.interact) if (t.m || t.kind === 'teleport') { const [w, , d] = t.m ? sizeOf(t.m) : [2, 0, 2]; if (hit(t.x, t.z, w / 2 + 0.6, d / 2 + 0.6, t.r)) return false; }
    for (const t of D.interact) if (t.kind === 'door' && hit(t.x, t.z, 0.8, 1.7, t.r)) return false; // chừa lối trước và sau cửa
    for (const z2 of D.zones) if ((z2.kind === 'pad' || z2.kind === 'hurt' || z2.kind === 'water') && hit(z2.x, z2.z, z2.hx, z2.hz, 0)) return false;
    for (const s of [...D.hunterSpawns, ...D.propSpawns, ...D.pickups]) if (Math.hypot(s.x - x, s.z - z) < rad + 0.7) return false;
    return true;
  }
  block(b: Partial<Block> & Pick<Block, 'x' | 'z' | 'w' | 'h' | 'd' | 'color'>): Block {
    const v: Block = { shape: 'box', y: 0, r: 0, solid: true, ...b };
    this.data.blocks.push(v);
    return v;
  }
  /** Khối chặn vô hình. */
  solid(x: number, z: number, w: number, d: number, y0 = 0, y1 = 8, r = 0): void { this.data.solids.push({ x, z, hx: w / 2, hz: d / 2, y0, y1, r }); }
  light(x: number, y: number, z: number, color: number, power = 8, range = 9, o: Partial<LightDef> = {}): void { this.data.lights.push({ x, y, z, color, power, range, ...o }); }
  zone(kind: ZoneKind, x: number, z: number, w: number, d: number, power = 1, o: Partial<Zone> = {}): void { this.data.zones.push({ kind, x, z, hx: w / 2, hz: d / 2, y0: 0, y1: 1.2, power, ...o }); }
  /** Bệ nhún: vẽ khối + vùng hất. power 14 ≈ cao 4m. */
  pad(x: number, z: number, power = 14, color = 0x5cf2c0, y = 0): void {
    this.block({ shape: 'cyl', x, z, y, w: 1.8, h: 0.18, d: 1.8, color, mat: 'glow', solid: false });
    this.zone('pad', x, z, 1.5, 1.5, power, { y0: y, y1: y + 0.6 });
  }
  mover(m: Partial<Mover> & Pick<Mover, 'm' | 'path'>): void { this.data.movers.push({ s: 1, y: 0, loop: true, speed: 6, knock: 13, dmg: 10, rot: 0, ...m }); }
  use(i: Partial<Interactable> & Pick<Interactable, 'kind' | 'x' | 'z' | 'label'>): number {
    const id = this.data.interact.length;
    this.data.interact.push({ id, y: 0, r: 0, s: 1, reach: 2.8, cooldown: i.kind === 'teleport' ? 3 : 0.6, init: 0, autoOff: 0, ...i });
    return id;
  }
  door(m: string, x: number, z: number, r = 0, o: Partial<Interactable> = {}): number { return this.use({ kind: 'door', m, x, z, r, label: 'Mở / đóng cửa', motion: 'swing', sound: 'door', ...o }); }
  /** Cặp cổng dịch chuyển hai chiều. */
  portal(a: V3, b: V3, label: string, m?: string, ra = 0, rb = 0): void {
    this.use({ kind: 'teleport', ...a, to: b, label, m, r: ra, sound: 'warp' });
    this.use({ kind: 'teleport', ...b, to: a, label, m, r: rb, sound: 'warp' });
  }
  hunterSpawn(...p: [number, number][]): void { for (const [x, z] of p) this.data.hunterSpawns.push({ x, y: 0, z }); }
  propSpawn(...p: [number, number][]): void { for (const [x, z] of p) this.data.propSpawns.push({ x, y: 0, z }); }
  pickup(...p: [number, number, number?][]): void { for (const [x, z, y] of p) this.data.pickups.push({ x, y: y ?? 0, z }); }
  build(): MapData {
    // Cổng có cần gạt thì chỉ mở bằng cần gạt
    for (const l of this.data.interact) for (const t of l.targets ?? []) this.data.interact[t].locked = true;
    return this.data;
  }
}
