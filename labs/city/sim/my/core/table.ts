// Nén trạng thái: mảng vật cùng khuôn thành từng cột số, ghi hiệu với hàng trước bằng varint, rồi gzip. Tự suy khuôn nên thêm trường không phải sửa ở đây.
// Số lẻ phải là bội của 1/1024 (xem `canon` trong frame.ts), nên đọc lại đúng từng bit.
type Obj = Record<string, unknown>;
class Out {
  b = new Uint8Array(1 << 20); n = 0;
  byte(x: number): void { if (this.n === this.b.length) { const c = new Uint8Array(this.n * 2); c.set(this.b); this.b = c; } this.b[this.n++] = x; }
  /** số nguyên có dấu, tới 2^53 */
  int(x: number): void { let v = x < 0 ? -x * 2 - 1 : x * 2; while (v > 127) { this.byte((v % 128) | 128); v = Math.floor(v / 128); } this.byte(v); }
  text(s: string): void { const u = new TextEncoder().encode(s); this.int(u.length); for (const c of u) this.byte(c); }
}
class In {
  n = 0; constructor(b: Uint8Array) { this.b = b; } b: Uint8Array;
  int(): number { let v = 0, k = 1; for (;;) { const c = this.b[this.n++]; v += (c & 127) * k; if (c < 128) break; k *= 128; } return v % 2 ? -(v + 1) / 2 : v / 2; }
  text(): string { const l = this.int(), s = new TextDecoder().decode(this.b.subarray(this.n, this.n + l)); this.n += l; return s; }
}
const K = { int: 0, frac: 1, text: 2, bool: 3, list: 4, obj: 5, map: 6, dict: 7, json: 8, none: 9 } as const;
const kindOf = (c: unknown[]): number => {
  const v = c.filter((x) => x !== null && x !== undefined); if (!v.length) return K.none;
  if (v.every((x) => typeof x === 'number')) return v.every((x) => Number.isInteger(x)) ? K.int : v.every((x) => Number.isInteger((x as number) * 1024)) ? K.frac : K.json;
  if (v.every((x) => typeof x === 'string')) return K.text; if (v.every((x) => typeof x === 'boolean')) return K.bool;
  if (v.every((x) => Array.isArray(x))) return K.list; if (v.every((x) => x instanceof Map)) return K.map;
  if (v.every((x) => typeof x === 'object' && !Array.isArray(x) && !(x instanceof Map))) { const s = Object.keys(v[0] as Obj).join(); return s && v.every((x) => Object.keys(x as Obj).join() === s) ? K.obj : K.dict; }
  return K.json;
};
const put = (o: Out, c: unknown[]): void => {
  const k = kindOf(c), holes = k !== K.none && c.some((x) => x === null || x === undefined); o.byte(k); o.byte(holes ? 1 : 0); if (k === K.none) { for (const x of c) o.byte(x === null ? 0 : 1); return; }
  if (holes) for (const x of c) o.byte(x === null ? 0 : x === undefined ? 1 : 2);
  const v = holes ? c.filter((x) => x !== null && x !== undefined) : c; let last = 0;
  if (k === K.int || k === K.frac) { const m = k === K.frac ? 1024 : 1; for (const x of v as number[]) { o.int(x * m - last); last = x * m; } } else if (k === K.bool) for (const x of v) o.byte(x ? 1 : 0);
  else if (k === K.text) { const d = new Map<string, number>(); for (const x of v as string[]) if (!d.has(x)) d.set(x, d.size); o.int(d.size); for (const s of d.keys()) o.text(s); for (const x of v as string[]) o.int(d.get(x)!); } else if (k === K.list) { for (const x of v as unknown[][]) o.int(x.length); put(o, (v as unknown[][]).flat(1)); } else if (k === K.map) { for (const x of v as Map<number, unknown>[]) o.int(x.size); put(o, (v as Map<number, unknown>[]).flatMap((x) => [...x.keys()])); put(o, (v as Map<number, unknown>[]).flatMap((x) => [...x.values()])); } else if (k === K.dict) { for (const x of v as Obj[]) o.int(Object.keys(x).length); put(o, (v as Obj[]).flatMap((x) => Object.keys(x))); put(o, (v as Obj[]).flatMap((x) => Object.values(x))); } else if (k === K.obj) { const keys = Object.keys(v[0] as Obj); o.int(keys.length); for (const q of keys) { o.text(q); put(o, (v as Obj[]).map((x) => x[q])); } } else for (const x of v) o.text(JSON.stringify(x));
};
const get = (i: In, n: number): unknown[] => {
  const k = i.b[i.n++], holes = i.b[i.n++]; if (k === K.none) return Array.from({ length: n }, () => (i.b[i.n++] ? undefined : null));
  const mark = holes ? Array.from({ length: n }, () => i.b[i.n++]) : null, m = mark ? mark.filter((x) => x === 2).length : n, v: unknown[] = []; let last = 0;
  const cut = (L: number[], a: unknown[]) => { let p = 0; return L.map((l) => a.slice(p, (p += l))); }, lens = () => Array.from({ length: m }, () => i.int()), sum = (L: number[]) => L.reduce((a, b) => a + b, 0);
  if (k === K.int || k === K.frac) for (let j = 0; j < m; j++) { last += i.int(); v.push(k === K.frac ? last / 1024 : last); } else if (k === K.bool) for (let j = 0; j < m; j++) v.push(i.b[i.n++] === 1);
  else if (k === K.text) { const d = Array.from({ length: i.int() }, () => i.text()); for (let j = 0; j < m; j++) v.push(d[i.int()]); } else if (k === K.list) { const L = lens(); v.push(...cut(L, get(i, sum(L)))); } else if (k === K.map) { const L = lens(), t = sum(L), a = cut(L, get(i, t)), b = cut(L, get(i, t)); a.forEach((x, j) => v.push(new Map(x.map((y, z) => [y, b[j][z]])))); } else if (k === K.dict) { const L = lens(), t = sum(L), a = cut(L, get(i, t)), b = cut(L, get(i, t)); a.forEach((x, j) => v.push(Object.fromEntries(x.map((y, z) => [y, b[j][z]])))); } else if (k === K.obj) { const q = i.int(), rows: Obj[] = Array.from({ length: m }, () => ({})); for (let j = 0; j < q; j++) { const key = i.text(), c = get(i, m); c.forEach((x, z) => { rows[z][key] = x; }); } for (const r of rows) v.push(r); } else for (let j = 0; j < m; j++) v.push(JSON.parse(i.text()));
  if (!mark) return v; let p = 0; return mark.map((x) => (x === 2 ? v[p++] : x ? undefined : null));
};
export const encode = (x: Obj): Uint8Array => { const o = new Out(); put(o, [x]); return o.b.slice(0, o.n); };
export const decode = (b: Uint8Array): Obj => get(new In(b), 1)[0] as Obj;
