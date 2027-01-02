// Dịch GLSL của game sang WGSL, để cùng một shader chạy được trên cả WebGL2 lẫn WebGPU: viết hai bản thì sớm muộn hai bản cũng lệch nhau.
// Thuần, không đụng GPU nên test được. Chỉ hiểu phần GLSL mà repo này dùng; gặp thứ lạ thì ném lỗi kèm tên, trang nhận ở `gpu.broken` rồi tải lại bằng WebGL2.
// Cách dịch: bỏ `#include`, `#define`, `#if` như trình biên dịch thật, đọc thành cây, rồi viết ra WGSL có suy kiểu. Chỉ những hàm `main` chạm tới mới được viết ra.

export type Stage = 'vertex' | 'fragment';
export interface Wgsl {
  /** mã cấp module: biến, hàm. `⟦tên⟧` là chỗ điền uniform */ code: string;
  /** tên hàm phải gọi, theo thứ tự; có `SPLIT` thì hai hàm */ entry: string[];
  /** uniform có dùng tới: kiểu, và số phần tử khi là mảng */ uniforms: Map<string, { type: string; count: number }>;
  /** ảnh có dùng tới, các cách đọc nó */ textures: Map<string, { type: string; ops: Set<TexOp> }>;
  /** biến vào, ra (`attribute`, `varying`, `gl_...`) có dùng tới; trong WGSL tên là `g_<tên>` */ io: Map<string, string>;
  /** mọi `varying`, kể cả khi chưa dùng */ varyings: Map<string, string>;
  /** kiểu của biến khai ở tầng ngoài cùng của `main` khi có `SPLIT` */ locals: Map<string, string>;
}
export type TexOp = 'sample' | 'bias' | 'lod' | 'fetch' | 'size';
export interface TranslateOptions { stage: Stage; /** `#define` có sẵn */ defines?: Record<string, string | number>; /** `THREE.ShaderChunk` */ chunks?: Record<string, string> }
/** Câu lệnh `SPLIT_;` trong `main`: cắt thành hai hàm, biến của nửa trước còn dùng được ở nửa sau. */
export const SPLIT = 'SPLIT_';

// ── Tiền xử lý ──
type Macro = { args: string[] | null; body: string };
const LEX = /\s+|(0[xX][0-9a-fA-F]+[uU]?|(?:\d+\.\d*|\.\d+|\d+)(?:[eE][+-]?\d+)?(?:[uU]|lf|LF|[fF])?)|([A-Za-z_]\w*)|(<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*/%&|^]=|[-+*/%<>=!&|^~?:;,.(){}[\]])/y;
function lex(s: string): string[] {
  const out: string[] = []; LEX.lastIndex = 0;
  while (LEX.lastIndex < s.length) { const at = LEX.lastIndex, m = LEX.exec(s); if (!m) throw new Error(`GLSL: không đọc được "${s.slice(at, at + 24)}"`); const t = m[1] ?? m[2] ?? m[3]; if (t) out.push(t); }
  return out;
}
function expand(toks: string[], macros: Map<string, Macro>, busy: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i], m = busy.has(t) ? undefined : macros.get(t);
    if (!m) { out.push(t); continue; }
    const inner = new Set(busy).add(t);
    if (!m.args) { out.push(...expand(lex(m.body), macros, inner)); continue; }
    if (toks[i + 1] !== '(') { out.push(t); continue; }
    const args: string[][] = [[]]; let depth = 1; i += 2;
    for (; i < toks.length; i++) { const c = toks[i]; if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') { if (--depth === 0) break; } if (c === ',' && depth === 1) args.push([]); else args[args.length - 1].push(c); }
    const full = args.map((a) => expand(a, macros, busy));
    out.push(...expand(lex(m.body).flatMap((b) => { const k = m.args!.indexOf(b); return k < 0 ? [b] : full[k] ?? []; }), macros, inner));
  }
  return out;
}
/** Bỏ chú thích, chèn chunk, chạy `#if`; trả dãy từ. */
export function preprocess(src: string, o: Pick<TranslateOptions, 'defines' | 'chunks'> = {}): string[] {
  const macros = new Map<string, Macro>(Object.entries(o.defines ?? {}).map(([k, v]) => [k, { args: null, body: String(v) }])), out: string[] = [], on: { live: boolean; taken: boolean }[] = [];
  const clean = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '').replace(/\\\r?\n/g, ' '), live = () => on.every((c) => c.live);
  const test = (s: string): boolean => { const e = new Parser(expand(lex(s.replace(/defined\s*(?:\(\s*(\w+)\s*\)|(\w+))/g, (_, a, b) => (macros.has(a ?? b) ? '1' : '0'))), macros)).expr(); return fold(e) !== 0; };
  let held: string[] = []; const flush = () => { if (held.length) out.push(...expand(held, macros)); held = []; };
  const run = (text: string) => {
    for (const line of clean(text).split('\n')) {
      const d = /^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(line);
      if (!d) { if (live()) held.push(...lex(line)); continue; }
      const [, k, rest] = d, top = on[on.length - 1];
      if (k === 'ifdef' || k === 'ifndef' || k === 'if') { const ok = live() && (k === 'if' ? test(rest) : macros.has(rest.split(/\s/)[0]) === (k === 'ifdef')); on.push({ live: ok, taken: ok || !live() }); continue; }
      if (k === 'elif') { const was = top.taken; top.live = true; top.live = !was && live() && test(rest); top.taken = was || top.live; continue; }
      if (k === 'else') { top.live = !top.taken; top.taken = true; continue; }
      if (k === 'endif') { on.pop(); continue; }
      if (!live()) continue;
      if (k === 'include') { const n = rest.replace(/[<>"\s]/g, ''), c = o.chunks?.[n]; if (c === undefined) throw new Error(`GLSL: không có chunk ${n}`); run(c); continue; }
      if (k === 'define') { const m = /^(\w+)(?:\(([^)]*)\))?\s*([\s\S]*)$/.exec(rest)!; flush(); macros.set(m[1], { args: m[2] === undefined ? null : m[2].split(',').map((a) => a.trim()).filter(Boolean), body: m[3] }); continue; }
      if (k === 'undef') { flush(); macros.delete(rest); }
    }
  };
  run(src); flush();
  return out;
}

// ── Cây cú pháp ──
type Expr =
  | { k: 'num'; v: string } | { k: 'id'; v: string } | { k: 'un'; op: string; a: Expr } | { k: 'post'; op: string; a: Expr } | { k: 'bin'; op: string; a: Expr; b: Expr }
  | { k: 'set'; op: string; a: Expr; b: Expr } | { k: 'tern'; c: Expr; a: Expr; b: Expr } | { k: 'call'; f: string; args: Expr[] } | { k: 'dot'; a: Expr; f: string } | { k: 'at'; a: Expr; i: Expr } | { k: 'seq'; list: Expr[] };
type Stmt =
  | { k: 'block'; list: Stmt[] } | { k: 'var'; type: string; name: string; init: Expr | null } | { k: 'expr'; e: Expr } | { k: 'if'; c: Expr; a: Stmt; b: Stmt | null }
  | { k: 'loop'; init: Stmt[]; c: Expr | null; step: Expr | null; body: Stmt; late: boolean } | { k: 'ret'; e: Expr | null } | { k: 'jump'; v: 'break' | 'continue' | 'discard' };
interface Param { type: string; name: string; out: boolean }
interface Func { name: string; ret: string; params: Param[]; body: Stmt & { k: 'block' } }
interface Global { type: string; kind: 'uniform' | 'in' | 'out' | 'varying' | 'const' | 'var'; init: Expr | null }

const BASE = /^(void|float|int|uint|bool|[iub]?vec[234]|mat[234]|[iu]?sampler(2D|Cube|3D)|sampler2DShadow)$/, QUAL = new Set(['highp', 'mediump', 'lowp', 'flat', 'smooth', 'centroid', 'const', 'in', 'out', 'inout', 'uniform', 'varying', 'attribute', 'precise', 'invariant']);
const LEVEL: Record<string, number> = { '||': 1, '^^': 2, '&&': 3, '|': 4, '^': 5, '&': 6, '==': 7, '!=': 7, '<': 8, '>': 8, '<=': 8, '>=': 8, '<<': 9, '>>': 9, '+': 10, '-': 10, '*': 11, '/': 11, '%': 11 };
function fold(e: Expr, known: ReadonlyMap<string, number> = new Map()): number {
  const f = (x: Expr) => fold(x, known);
  switch (e.k) {
    case 'num': return Number(e.v.replace(/[uUfF]$/, '')); case 'id': return known.get(e.v) ?? 0;
    case 'un': return e.op === '!' ? +!f(e.a) : e.op === '-' ? -f(e.a) : f(e.a); case 'tern': return f(e.c) ? f(e.a) : f(e.b);
    case 'bin': { const a = f(e.a), b = f(e.b); switch (e.op) { case '||': return +(!!a || !!b); case '&&': return +(!!a && !!b); case '==': return +(a === b); case '!=': return +(a !== b); case '<': return +(a < b); case '>': return +(a > b); case '<=': return +(a <= b); case '>=': return +(a >= b); case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return Math.trunc(a / b); case '%': return a % b; case '<<': return a << b; case '>>': return a >> b; case '&': return a & b; case '|': return a | b; } }
  }
  throw new Error('GLSL: không phải hằng số');
}
class Parser {
  private t: string[]; private i = 0; readonly structs = new Map<string, Param[]>(); readonly known = new Map<string, number>();
  constructor(t: string[]) { this.t = t; }
  private get now(): string { return this.t[this.i] ?? ''; }
  private eat(s: string): boolean { if (this.now !== s) return false; this.i++; return true; }
  private need(s: string): void { if (!this.eat(s)) throw new Error(`GLSL: cần "${s}" mà gặp "${this.t.slice(this.i - 6, this.i + 4).join(' ')}"`); }
  private isType(s: string): boolean { return BASE.test(s) || this.structs.has(s); }
  private dims(): string { let s = ''; while (this.eat('[')) { if (this.eat(']')) { s += '[]'; continue; } s += `[${fold(this.expr(), this.known)}]`; this.need(']'); } return s; }
  private quals(): string[] { const q: string[] = []; for (;;) { if (this.eat('layout')) { this.need('('); while (!this.eat(')')) this.i++; } else if (QUAL.has(this.now)) q.push(this.t[this.i++]); else return q; } }
  expr(): Expr { const a = this.assign(); if (this.now !== ',') return a; const list = [a]; while (this.eat(',')) list.push(this.assign()); return { k: 'seq', list }; }
  assign(): Expr {
    const a = this.tern();
    if (/^([-+*/%&|^]|<<|>>)?=$/.test(this.now)) { const op = this.t[this.i++]; return { k: 'set', op: op.slice(0, -1), a, b: this.assign() }; }
    return a;
  }
  private tern(): Expr { const c = this.bin(1); if (!this.eat('?')) return c; const a = this.assign(); this.need(':'); return { k: 'tern', c, a, b: this.assign() }; }
  private bin(min: number): Expr { let a = this.unary(); for (let l = LEVEL[this.now]; l >= min; l = LEVEL[this.now]) { const op = this.t[this.i++]; a = { k: 'bin', op, a, b: this.bin(l + 1) }; } return a; }
  private unary(): Expr { if (/^([-+!~]|\+\+|--)$/.test(this.now)) { const op = this.t[this.i++]; return { k: 'un', op, a: this.unary() }; } return this.postfix(); }
  private postfix(): Expr {
    let a: Expr; const t = this.t[this.i++];
    if (t === '(') { a = this.expr(); this.need(')'); } else if (/^[\d.]/.test(t)) a = { k: 'num', v: t };
    else if (/^\w/.test(t)) { const f = this.isType(t) ? t + this.dims() : t; if (this.eat('(')) { const args: Expr[] = []; while (!this.eat(')')) { args.push(this.assign()); this.eat(','); } a = { k: 'call', f, args }; } else a = { k: 'id', v: f }; }
    else throw new Error(`GLSL: lạ "${this.t.slice(this.i - 5, this.i + 3).join(' ')}"`);
    for (;;) { if (this.eat('.')) a = { k: 'dot', a, f: this.t[this.i++] }; else if (this.eat('[')) { const i = this.expr(); this.need(']'); a = { k: 'at', a, i }; } else if (this.now === '++' || this.now === '--') a = { k: 'post', op: this.t[this.i++], a }; else return a; }
  }
  private decl(fixed: boolean): (Stmt & { k: 'var' })[] {
    const base = this.t[this.i++] + this.dims(), out: (Stmt & { k: 'var' })[] = [];
    do {
      const name = this.t[this.i++]; let type = base + this.dims(); const init = this.eat('=') ? this.assign() : null;
      if (type.endsWith('[]') && init?.k === 'call') type = `${type.slice(0, -2)}[${init.args.length}]`;
      if (fixed && init && (type === 'int' || type === 'uint')) { try { this.known.set(name, fold(init, this.known)); } catch { /* không tính được thì thôi: chỉ cần cho cỡ mảng */ } }
      out.push({ k: 'var', type, name, init });
    } while (this.eat(','));
    return out;
  }
  private block(): Stmt & { k: 'block' } { const list: Stmt[] = []; while (!this.eat('}')) list.push(...this.stmt()); return { k: 'block', list }; }
  private one(): Stmt { const s = this.stmt(); return s.length === 1 ? s[0] : { k: 'block', list: s }; }
  private stmt(): Stmt[] {
    if (this.eat(';')) return []; if (this.eat('{')) return [this.block()];
    if (this.eat('if')) { this.need('('); const c = this.expr(); this.need(')'); const a = this.one(); return [{ k: 'if', c, a, b: this.eat('else') ? this.one() : null }]; }
    if (this.eat('for')) { this.need('('); const init = this.stmt(), c = this.now === ';' ? null : this.expr(); this.need(';'); const step = this.now === ')' ? null : this.expr(); this.need(')'); return [{ k: 'loop', init, c, step, body: this.one(), late: false }]; }
    if (this.eat('while')) { this.need('('); const c = this.expr(); this.need(')'); return [{ k: 'loop', init: [], c, step: null, body: this.one(), late: false }]; }
    if (this.eat('do')) { const body = this.one(); this.need('while'); this.need('('); const c = this.expr(); this.need(')'); this.need(';'); return [{ k: 'loop', init: [], c, step: null, body, late: true }]; }
    if (this.eat('return')) { const e = this.now === ';' ? null : this.expr(); this.need(';'); return [{ k: 'ret', e }]; }
    for (const v of ['break', 'continue', 'discard'] as const) if (this.eat(v)) { this.need(';'); return [{ k: 'jump', v }]; }
    const q = this.quals();
    if (this.isType(this.now) && /^[A-Za-z_[]/.test(this.t[this.i + 1] ?? '')) { const d = this.decl(q.includes('const')); this.need(';'); return d; }
    const e = this.expr(); this.need(';');
    return e.k === 'seq' ? e.list.map((x) => ({ k: 'expr', e: x })) : [{ k: 'expr', e }];
  }
  file(): { globals: Map<string, Global>; funcs: Func[] } {
    const globals = new Map<string, Global>(), funcs: Func[] = [];
    while (this.i < this.t.length) {
      if (this.eat(';')) continue;
      if (this.eat('precision')) { while (!this.eat(';')) this.i++; continue; }
      if (this.eat('struct')) { const n = this.t[this.i++], f: Param[] = []; this.need('{'); while (!this.eat('}')) { this.quals(); for (const d of this.decl(false)) f.push({ type: d.type, name: d.name, out: false }); this.need(';'); } this.need(';'); this.structs.set(n, f); continue; }
      const q = this.quals(), from = this.i;
      if (!this.isType(this.now)) throw new Error(`GLSL: lạ ở tầng ngoài "${this.t.slice(this.i - 4, this.i + 5).join(' ')}"`);
      const ret = this.t[this.i++] + this.dims(), name = this.t[this.i++];
      if (this.eat('(')) {
        const params: Param[] = [];
        while (!this.eat(')')) { const p = this.quals(); if (this.now === 'void') { this.i++; continue; } const t = this.t[this.i++] + this.dims(), n = /^\w/.test(this.now) ? this.t[this.i++] : '_'; params.push({ type: t + this.dims(), name: n, out: p.includes('out') || p.includes('inout') }); this.eat(','); }
        if (this.eat(';')) continue; // khai trước
        this.need('{'); funcs.push({ name, ret, params, body: this.block() }); continue;
      }
      this.i = from;
      const kind = q.includes('uniform') ? 'uniform' : q.includes('varying') ? 'varying' : q.includes('attribute') || q.includes('in') ? 'in' : q.includes('out') ? 'out' : q.includes('const') ? 'const' : 'var';
      for (const d of this.decl(kind === 'const')) globals.set(d.name, { type: d.type, kind, init: d.init });
      this.need(';');
    }
    return { globals, funcs };
  }
}

// ── Viết ra WGSL ──
interface Val { s: string; t: string }
const size = (t: string): number => (/vec\d$/.test(t) ? Number(t.slice(-1)) : 1), scalar = (t: string): string => (t.startsWith('ivec') ? 'int' : t.startsWith('uvec') ? 'uint' : t.startsWith('bvec') ? 'bool' : t.startsWith('vec') || t.startsWith('mat') ? 'float' : t);
const vecOf = (s: string, n: number): string => (n === 1 ? s : `${{ float: '', int: 'i', uint: 'u', bool: 'b' }[s] ?? ''}vec${n}`);
const S: Record<string, string> = { float: 'f32', int: 'i32', uint: 'u32', bool: 'bool' };
export function wgslType(t: string): string {
  const a = /^(.*)\[(\d+)\]$/.exec(t); if (a) return `array<${wgslType(a[1])}, ${a[2]}>`;
  const m = /^mat(\d)$/.exec(t); if (m) return `mat${m[1]}x${m[1]}<f32>`;
  return S[t] ?? (/vec\d$/.test(t) ? `vec${size(t)}<${S[scalar(t)]}>` : `G_${t}`);
}
const SAME: Record<string, string> = { sin: 'sin', cos: 'cos', tan: 'tan', asin: 'asin', acos: 'acos', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', exp: 'exp', log: 'log', exp2: 'exp2', log2: 'log2', sqrt: 'sqrt', inversesqrt: 'inverseSqrt', abs: 'abs', sign: 'sign', floor: 'floor', ceil: 'ceil', fract: 'fract', round: 'round', trunc: 'trunc', normalize: 'normalize', radians: 'radians', degrees: 'degrees', dFdx: 'dpdx', fwidth: 'fwidth', transpose: 'transpose' };
const COMPARE: Record<string, string> = { lessThan: '<', lessThanEqual: '<=', greaterThan: '>', greaterThanEqual: '>=', equal: '==', notEqual: '!=' };
const BUILTIN: Record<string, string> = { gl_Position: 'vec4', gl_PointSize: 'float', gl_FragColor: 'vec4', gl_FragCoord: 'vec4', gl_FrontFacing: 'bool', gl_PointCoord: 'vec2', gl_DrawID: 'int', gl_VertexID: 'int', gl_InstanceID: 'int' };

export function translate(src: string, o: TranslateOptions): Wgsl {
  const p = new Parser(preprocess(src, o)), { globals, funcs } = p.file(), out: Wgsl = { code: '', entry: [], uniforms: new Map(), textures: new Map(), io: new Map(), varyings: new Map(), locals: new Map() };
  for (const [n, g] of globals) if (g.kind === 'varying' || (g.kind === 'out' && o.stage === 'vertex') || (g.kind === 'in' && o.stage === 'fragment')) out.varyings.set(n, g.type);
  const head: string[] = [], tail: string[] = [], done = new Map<string, string>(), usedG = new Set<string>(), usedS = new Set<string>(), help = new Set<string>(); let uid = 0;
  const helper = (id: string, code: string): string => { if (!help.has(id)) { help.add(id); head.push(code); } return id; };
  const struct = (t: string): void => { const b = t.replace(/\[.*$/, ''), f = p.structs.get(b); if (!f || usedS.has(b)) return; usedS.add(b); f.forEach((x) => struct(x.type)); head.push(`struct G_${b} { ${f.map((x) => `g_${x.name}: ${wgslType(x.type)}`).join(', ')} };`); };
  const num = (v: string): Val => { if (/^0x/i.test(v)) return { s: v, t: /u$/i.test(v) ? 'uint' : 'int' }; if (/[.eE]|f$/i.test(v)) { const n = v.replace(/(lf|[fF])$/i, ''); return { s: n.replace(/^\./, '0.').replace(/\.(?=$|e)/i, '.0'), t: 'float' }; } return /u$/i.test(v) ? { s: v.toLowerCase(), t: 'uint' } : { s: v, t: 'int' }; };
  const cast = (v: Val, t: string): string => (v.t === t ? v.s : size(t) > 1 && size(v.t) === 1 ? `${wgslType(t)}(${v.t === scalar(t) ? v.s : `${S[scalar(t)]}(${v.s})`})` : `${wgslType(t)}(${v.s})`);
  const swiz = (f: string): string | null => (/^([xyzw]{1,4}|[rgba]{1,4}|[stpq]{1,4})$/.test(f) ? [...f].map((c) => 'xyzw'['xyzwrgbastpq'.indexOf(c) % 4]).join('') : null);

  /** một hàm, hay `main`; `tex`: tham số ảnh của hàm đang trỏ tới ảnh nào */
  class Body {
    private scopes: Map<string, { s: string; t: string }>[] = [new Map()]; private pre: string[] = []; private post: string[] = []; private tex: Map<string, string>; private hoist: boolean; private ret: string; private lines: string[] = [];
    constructor(ret: string, tex: Map<string, string>, hoist = false) { this.ret = ret; this.tex = tex; this.hoist = hoist; }
    bind(name: string, t: string, s = `g_${name}`): void { this.scopes[this.scopes.length - 1].set(name, { s, t }); }
    private find(n: string): Val {
      for (let i = this.scopes.length - 1; i >= 0; i--) { const v = this.scopes[i].get(n); if (v) return v; }
      const g = globals.get(n);
      if (n === 'true' || n === 'false') return { s: n, t: 'bool' };
      if (!g) { const t = BUILTIN[n]; if (!t) throw new Error(`GLSL: không biết tên ${n}`); if (!out.io.has(n)) { out.io.set(n, t); head.push(`var<private> g_${n}: ${wgslType(t)};`); } return { s: `g_${n}`, t }; }
      if (g.kind === 'uniform') { struct(g.type); const a = /^(.*)\[(\d+)\]$/.exec(g.type); out.uniforms.set(n, { type: a ? a[1] : g.type, count: a ? Number(a[2]) : 0 }); return { s: `⟦${n}⟧`, t: g.type }; }
      if (!usedG.has(n)) {
        usedG.add(n); struct(g.type);
        if (g.kind === 'const') { const v = new Body('void', new Map()).value(g.init!); head.push(`const g_${n}: ${wgslType(g.type)} = ${v.s};`); }
        else { if (g.kind !== 'var') out.io.set(n, g.type); head.push(`var<private> g_${n}: ${wgslType(g.type)}${g.init ? ` = ${new Body('void', new Map()).value(g.init).s}` : ''};`); }
      }
      return { s: `g_${n}`, t: g.type };
    }
    private texture(e: Expr, op: TexOp): { n: string; t: string } {
      if (e.k !== 'id') throw new Error('GLSL: ảnh phải là một tên'); const n = this.tex.get(e.v) ?? e.v, g = globals.get(n); if (!g) throw new Error(`GLSL: không biết ảnh ${n}`);
      const had = out.textures.get(n) ?? { type: g.type, ops: new Set<TexOp>() }; had.ops.add(op); out.textures.set(n, had); return { n, t: g.type };
    }
    value(e: Expr): Val {
      switch (e.k) {
        case 'num': return num(e.v); case 'id': return this.find(e.v);
        case 'un': { const a = this.value(e.a); if (e.op === '++' || e.op === '--') throw new Error('GLSL: ++ nằm giữa biểu thức'); return e.op === '+' ? a : a.t.startsWith('mat') ? { s: `(${a.s} * -1.0)`, t: a.t } : { s: `(${e.op}${a.s})`, t: a.t }; }
        case 'bin': return this.binary(e.op, this.value(e.a), this.value(e.b));
        case 'tern': { const c = this.value(e.c), a = this.value(e.a), b = this.value(e.b); if (/\[|^mat/.test(a.t)) throw new Error('GLSL: ?: trên mảng hay ma trận'); return { s: `select(${b.s}, ${a.s}, ${c.s})`, t: a.t }; }
        case 'dot': { const a = this.value(e.a), f = p.structs.get(a.t)?.find((x) => x.name === e.f); if (f) return { s: `${a.s}.g_${e.f}`, t: f.type }; const w = size(a.t) > 1 ? swiz(e.f) : null; if (!w) throw new Error(`GLSL: ${a.t} không có .${e.f}`); return { s: `${a.s}.${w}`, t: vecOf(scalar(a.t), w.length) }; }
        case 'at': { const a = this.value(e.a), i = this.value(e.i), arr = /^(.*?)\[\d+\](.*)$/.exec(a.t); const el = arr ? arr[1] + arr[2] : '', pad = a.s.startsWith('⟦') && arr && !el.startsWith('mat') ? ['', '.x', '.xy', '.xyz', ''][size(el)] : ''; /* uniform xếp mỗi phần tử một vec4 */ return { s: `${a.s}[${i.s}]${pad}`, t: arr ? arr[1] + arr[2] : a.t.startsWith('mat') ? `vec${a.t.slice(3)}` : scalar(a.t) }; }
        case 'call': return this.call(e.f, e.args);
        default: throw new Error(`GLSL: gán nằm giữa biểu thức (${e.k})`);
      }
    }
    private binary(op: string, a: Val, b: Val): Val {
      const na = size(a.t), nb = size(b.t), ma = a.t.startsWith('mat'), mb = b.t.startsWith('mat');
      if (op === '^^') return { s: `(${a.s} != ${b.s})`, t: 'bool' };
      if (op === '&&' || op === '||' || (LEVEL[op] === 8)) return { s: `(${a.s} ${op} ${b.s})`, t: 'bool' };
      if (op === '==' || op === '!=') return { s: na > 1 ? `${op === '==' ? 'all' : 'any'}(${a.s} ${op} ${b.s})` : `(${a.s} ${op} ${b.s})`, t: 'bool' };
      if (op === '<<' || op === '>>') return { s: `(${a.s} ${op} ${cast(b, vecOf('uint', na))})`, t: a.t };
      if (ma || mb) { if (op === '/' && !mb) return { s: `(${a.s} * (1.0 / ${b.s}))`, t: a.t }; if (op !== '*' && !(ma && mb)) throw new Error(`GLSL: ${a.t} ${op} ${b.t}`); return { s: `(${a.s} ${op} ${b.s})`, t: ma && mb ? a.t : ma ? (nb > 1 ? b.t : a.t) : na > 1 ? a.t : b.t }; }
      const t = na >= nb ? a.t : b.t; // float với vec thì WGSL tự trải, số nguyên thì không chắc nên trải hẳn ra
      return scalar(t) === 'float' ? { s: `(${a.s} ${op} ${b.s})`, t } : { s: `(${cast(a, t)} ${op} ${cast(b, t)})`, t };
    }
    private call(f: string, raw: Expr[]): Val {
      // ảnh
      if (/^(texture2D|textureCube|texture)$/.test(f)) { const op: TexOp = o.stage === 'vertex' ? 'lod' : raw.length > 2 ? 'bias' : 'sample', x = this.texture(raw[0], op), u = this.value(raw[1]); return { s: `${op}_${x.n}(${u.s}${op === 'sample' ? '' : `, ${op === 'lod' ? '0.0' : this.value(raw[2]).s}`})`, t: texel(x.t) }; }
      if (/^(textureLod|texture2DLodEXT|textureCubeLodEXT)$/.test(f)) { const x = this.texture(raw[0], 'lod'); return { s: `lod_${x.n}(${this.value(raw[1]).s}, ${this.value(raw[2]).s})`, t: texel(x.t) }; }
      if (f === 'texelFetch') { const x = this.texture(raw[0], 'fetch'); return { s: `fetch_${x.n}(${this.value(raw[1]).s}, ${this.value(raw[2]).s})`, t: texel(x.t) }; }
      if (f === 'textureSize') { const x = this.texture(raw[0], 'size'); return { s: `size_${x.n}(${raw[1] ? this.value(raw[1]).s : '0'})`, t: 'ivec2' }; }
      const mine = funcs.filter((g) => g.name === f && g.params.length === raw.length);
      if (mine.length) return this.user(f, mine, raw);
      const v = raw.map((a) => this.value(a)), big = v.reduce((a, b) => (size(b.t) > size(a.t) ? b : a), v[0])?.t, n = size(big ?? 'float'), all = (t = big) => v.map((a) => cast(a, t)).join(', ');
      if (/\]$/.test(f)) { const t = f.replace('[]', `[${v.length}]`); return { s: `${wgslType(t)}(${v.map((a) => a.s).join(', ')})`, t }; }
      if (p.structs.has(f)) { struct(f); return { s: `G_${f}(${v.map((a) => a.s).join(', ')})`, t: f }; }
      if (BASE.test(f)) return this.make(f, v);
      if (SAME[f]) return { s: `${SAME[f]}(${v[0].s})`, t: v[0].t };
      if (COMPARE[f]) return { s: `(${v[0].s} ${COMPARE[f]} ${v[1].s})`, t: vecOf('bool', n) };
      const w = wgslType(big ?? 'float');
      switch (f) {
        case 'dFdy': return { s: `(-dpdy(${v[0].s}))`, t: big }; // trục đứng của WebGPU ngược với WebGL
        case 'atan': return v.length > 1 ? { s: `atan2(${all()})`, t: big } : { s: `atan(${v[0].s})`, t: big };
        case 'min': case 'max': case 'clamp': case 'pow': return { s: `${f}(${all()})`, t: big };
        case 'mix': return scalar(v[2].t) === 'bool' ? { s: `select(${v[0].s}, ${v[1].s}, ${v[2].s})`, t: v[0].t } : { s: `mix(${all()})`, t: big };
        case 'step': return { s: `step(${all()})`, t: big };
        // WGSL từ chối hai mốc viết ngược, mà cả repo dùng kiểu đó để đảo chiều
        case 'smoothstep': return { s: `${helper(`ramp${n}`, `fn ramp${n}(a: ${w}, b: ${w}, x: ${w}) -> ${w} { let t = clamp((x - a) / (b - a), ${w}(0.0), ${w}(1.0)); return t * t * (3.0 - 2.0 * t); }`)}(${all()})`, t: big };
        case 'mod': return { s: `${helper(`gmod${n}`, `fn gmod${n}(a: ${w}, b: ${w}) -> ${w} { return a - b * floor(a / b); }`)}(${all()})`, t: big };
        case 'dot': return { s: `dot(${v[0].s}, ${v[1].s})`, t: scalar(big) };
        case 'length': return { s: `length(${v[0].s})`, t: 'float' }; case 'distance': return { s: `distance(${v[0].s}, ${v[1].s})`, t: 'float' }; case 'determinant': return { s: `determinant(${v[0].s})`, t: 'float' };
        case 'cross': case 'reflect': return { s: `${f}(${v[0].s}, ${v[1].s})`, t: big }; case 'refract': return { s: `refract(${v.map((a) => a.s).join(', ')})`, t: v[0].t }; case 'faceforward': return { s: `faceForward(${v.map((a) => a.s).join(', ')})`, t: big };
        case 'any': case 'all': return { s: `${f}(${v[0].s})`, t: 'bool' }; case 'not': return { s: `(!${v[0].s})`, t: big };
        case 'isnan': return { s: `(${v[0].s} != ${v[0].s})`, t: vecOf('bool', n) }; case 'isinf': return { s: `(abs(${v[0].s}) > ${cast({ s: '3.4e38', t: 'float' }, big)})`, t: vecOf('bool', n) };
        case 'matrixCompMult': throw new Error('GLSL: matrixCompMult chưa hỗ trợ');
      }
      throw new Error(`GLSL: không biết hàm ${f}(${v.map((a) => a.t).join(', ')})`);
    }
    private make(t: string, v: Val[]): Val {
      const W = wgslType(t);
      if (t.startsWith('mat')) {
        const d = Number(t.slice(3)), [a] = v;
        if (v.length === 1 && a.t.startsWith('mat')) { if (a.t === t) return a; const from = Number(a.t.slice(3)); if (from < d) throw new Error(`GLSL: ${t}(${a.t})`); const f = helper(`cut${from}${d}`, `fn cut${from}${d}(m: ${wgslType(a.t)}) -> ${W} { return ${W}(${Array.from({ length: d }, (_, i) => `m[${i}].${'xyz'.slice(0, d)}`).join(', ')}); }`); return { s: `${f}(${a.s})`, t }; }
        if (v.length === 1 && size(a.t) === 1) return { s: `${W}(${Array.from({ length: d * d }, (_, i) => (i % (d + 1) ? '0.0' : cast(a, 'float'))).join(', ')})`, t };
        if (v.every((x) => size(x.t) === d) || v.every((x) => size(x.t) === 1)) return { s: `${W}(${v.map((x) => cast(x, vecOf('float', size(x.t)))).join(', ')})`, t };
        if (t === 'mat2' && v.length === 1) return { s: `${W}(${a.s}.xy, ${a.s}.zw)`, t };
        throw new Error(`GLSL: ${t}(${v.map((x) => x.t).join(', ')})`);
      }
      const n = size(t), k = scalar(t);
      if (n === 1) { const a = size(v[0].t) > 1 ? { s: `${v[0].s}.x`, t: scalar(v[0].t) } : v[0]; return { s: a.t === t ? a.s : `${W}(${a.s})`, t }; }
      if (v.length === 1) { const a = v[0], m = size(a.t); return m === 1 ? { s: cast(a, t), t } : { s: cast({ s: m > n ? `${a.s}.${'xyzw'.slice(0, n)}` : a.s, t: vecOf(scalar(a.t), n) }, t), t }; }
      let left = n; const bits: string[] = [];
      for (const a of v) { if (left <= 0) break; const m = Math.min(size(a.t), left); bits.push(cast({ s: m < size(a.t) ? (m === 1 ? `${a.s}.x` : `${a.s}.${'xyzw'.slice(0, m)}`) : a.s, t: vecOf(scalar(a.t), m) }, vecOf(k, m))); left -= m; }
      return { s: `${W}(${bits.join(', ')})`, t };
    }
    private user(f: string, mine: Func[], raw: Expr[]): Val {
      const isTex = (t: string) => t.includes('sampler'), maybe = mine.length === 1 ? null : raw.map((a) => { if (a.k === 'id' && (this.tex.has(a.v) || (globals.get(a.v) && isTex(globals.get(a.v)!.type)))) return globals.get(this.tex.get(a.v) ?? a.v)!.type; return this.value(a).t; });
      const g = maybe ? mine.find((x) => x.params.every((q, i) => q.type === maybe[i])) : mine[0];
      if (!g) throw new Error(`GLSL: không có ${f}(${maybe!.join(', ')})`);
      const tex = new Map<string, string>(), args: string[] = [];
      g.params.forEach((q, i) => {
        const a = raw[i];
        if (isTex(q.type)) { if (a.k !== 'id') throw new Error('GLSL: ảnh phải là một tên'); tex.set(q.name, this.tex.get(a.v) ?? a.v); return; }
        const v = this.value(a);
        if (!q.out) { args.push(v.s); return; }
        const t = `tmp${uid++}`; this.pre.push(`var ${t}: ${wgslType(q.type)} = ${v.s};`); args.push(`&${t}`); this.post.push(...this.store(a, { s: t, t: q.type }));
      });
      return { s: `${func(g, tex)}(${args.join(', ')})`, t: g.ret };
    }
    /** gán, kể cả vào `a.xz`: WGSL không cho gán nhiều phần cùng lúc */
    private store(a: Expr, v: Val): string[] {
      if (a.k === 'dot' && !p.structs.has(this.value(a.a).t)) { const base = this.value(a.a), w = swiz(a.f)!; if (w.length > 1) { const t = `tmp${uid++}`; return [`let ${t} = ${v.s};`, ...[...w].map((c, i) => `${base.s}.${c} = ${t}.${'xyzw'[i]};`)]; } }
      return [`${this.value(a).s} = ${v.s};`];
    }
    private effect(e: Expr): string[] {
      if (e.k === 'seq') return e.list.flatMap((x) => this.effect(x));
      if (e.k === 'set') { if (e.b.k === 'set') return [...this.effect(e.b), ...this.effect({ ...e, b: e.b.a })]; const b = this.value(e.b), v = e.op ? this.binary(e.op, this.value(e.a), b) : b, t = this.value(e.a).t; return this.store(e.a, { s: cast(v, t), t }); }
      if ((e.k === 'un' || e.k === 'post') && (e.op === '++' || e.op === '--')) { const a = this.value(e.a); return [`${a.s} = ${a.s} ${e.op[0]} ${scalar(a.t) === 'float' ? '1.0' : scalar(a.t) === 'uint' ? '1u' : '1'};`]; }
      if (e.k === 'call') { const v = this.call(e.f, e.args); return [`${v.t === 'void' ? '' : '_ = '}${v.s};`]; }
      return [];
    }
    /** chạy `f` rồi bọc trước sau bằng phần chép vào, chép ra của tham số `out` */
    private around(f: () => string[]): string[] { const a = this.pre, b = this.post; this.pre = []; this.post = []; const mid = f(), all = [...this.pre, ...mid, ...this.post]; this.pre = a; this.post = b; return all; }
    private test(e: Expr): { before: string[]; c: string } { let c = ''; const before = this.around(() => { c = this.value(e).s; if (!this.post.length) return []; const t = `tmp${uid++}`, r = [`let ${t} = ${c};`]; c = t; return r; }); return { before, c }; }
    stmt(s: Stmt, top = false): string[] {
      switch (s.k) {
        case 'block': { this.scopes.push(new Map()); const l = s.list.flatMap((x) => this.stmt(x)); this.scopes.pop(); return ['{', ...l, '}']; }
        case 'var': return this.around(() => {
          struct(s.type); const v = s.init ? cast(this.value(s.init), s.type) : null, W = wgslType(s.type);
          if (top && this.hoist) { const n = `m_${s.name}`; head.push(`var<private> ${n}: ${W};`); out.locals.set(s.name, s.type); this.bind(s.name, s.type, n); return v ? [`${n} = ${v};`] : []; }
          // cùng tên với biến đang dùng để tính chính nó (`float a = a * 2.`): tên mới, không thì WGSL hiểu nhầm
          const dup = this.scopes[this.scopes.length - 1].has(s.name) || (v?.includes(`g_${s.name}`) ?? false), n = dup ? `g_${s.name}_${uid++}` : `g_${s.name}`; this.bind(s.name, s.type, n); return [`var ${n}: ${W}${v ? ` = ${v}` : ''};`];
        });
        case 'expr': return this.around(() => this.effect(s.e));
        case 'if': { const { before, c } = this.test(s.c), body = (x: Stmt) => this.stmt(x.k === 'block' ? x : { k: 'block', list: [x] }); return [...before, `if (${c})`, ...body(s.a), ...(s.b ? ['else', ...body(s.b)] : [])]; }
        case 'loop': {
          this.scopes.push(new Map()); const init = s.init.flatMap((x) => this.stmt(x)), t = s.c ? this.test(s.c) : null, stop = t ? [...t.before, `if (!(${t.c})) { break; }`] : [], body = this.stmt(s.body), step = s.step ? this.around(() => this.effect(s.step!)) : []; this.scopes.pop();
          return s.late ? ['{', ...init, 'loop {', ...body, 'continuing {', ...(t?.before ?? []), `break if !(${t!.c});`, '}', '}', '}'] : ['{', ...init, 'loop {', ...stop, ...body, ...(step.length ? ['continuing {', ...step, '}'] : []), '}', '}'];
        }
        case 'ret': { if (!s.e) return ['return;']; let r = ''; const l = this.around(() => { r = cast(this.value(s.e!), this.ret); if (!this.post.length) return []; const t = `tmp${uid++}`, x = [`let ${t} = ${r};`]; r = t; return x; }); return [...l, `return ${r};`]; }
        case 'jump': return [`${s.v};`];
      }
    }
    run(b: Stmt & { k: 'block' }, top: boolean): string[] { for (const s of b.list) this.lines.push(...this.stmt(s, top)); return this.lines; }
  }
  const texel = (t: string): string => (t.startsWith('u') ? 'uvec4' : t.startsWith('i') ? 'ivec4' : t === 'sampler2DShadow' ? 'float' : 'vec4');
  const func = (g: Func, tex: Map<string, string>): string => {
    const plain = g.params.filter((q) => !q.type.includes('sampler')), id = `f_${g.name}_${[...g.params.map((q) => (q.type.includes('sampler') ? tex.get(q.name) : q.type.replace(/\W/g, ''))), g.params.length].join('_')}`;
    if (done.has(id)) return id;
    done.set(id, ''); struct(g.ret); plain.forEach((q) => struct(q.type));
    const b = new Body(g.ret, tex), intro = plain.map((q) => { if (q.out) { b.bind(q.name, q.type, `(*o_${q.name})`); return ''; } b.bind(q.name, q.type); return `var g_${q.name} = i_${q.name};`; }).filter(Boolean);
    const lines = b.run(g.body, false);
    tail.push(`fn ${id}(${plain.map((q) => (q.out ? `o_${q.name}: ptr<function, ${wgslType(q.type)}>` : `i_${q.name}: ${wgslType(q.type)}`)).join(', ')})${g.ret === 'void' ? '' : ` -> ${wgslType(g.ret)}`} {\n${[...intro, ...lines].join('\n')}${g.ret === 'void' || /^return/.test(lines[lines.length - 1] ?? '') ? '' : `\nreturn ${wgslType(g.ret)}();`}\n}`);
    return id;
  };
  const main = funcs.filter((f) => f.name === 'main').pop(); if (!main) throw new Error('GLSL: không có main');
  const cut = main.body.list.findIndex((s) => s.k === 'expr' && s.e.k === 'id' && s.e.v === SPLIT), b = new Body('void', new Map(), cut >= 0);
  const parts = cut < 0 ? [main.body.list] : [main.body.list.slice(0, cut), main.body.list.slice(cut + 1)];
  parts.forEach((list, i) => { const n = `${o.stage}_${i}`; tail.push(`fn ${n}() {\n${list.flatMap((s) => b.stmt(s, true)).join('\n')}\n}`); out.entry.push(n); });
  out.code = [...head, ...tail].join('\n');
  return out;
}

/** Các hàm đọc một ảnh. `flip`: ảnh do GPU vẽ ra, hàng đầu nằm trên cùng (WebGL thì dưới cùng). `exact`: không lọc được hay không cần lọc. `depth`: độ sâu của WebGPU đi từ 0 tới 1, trả ra theo thang -1..1 mà công thức GLSL chờ. */
export function textureCode(n: string, x: { type: string; ops: ReadonlySet<TexOp> }, name: string, o: { stage: Stage; flip?: boolean; exact?: boolean; depth?: boolean }): string {
  const k = x.type.startsWith('u') ? 'u32' : x.type.startsWith('i') ? 'i32' : 'f32', R = `vec4<${k}>`, cube = x.type.includes('Cube'), U = cube ? 'vec3<f32>' : 'vec2<f32>', uv = o.flip ? 'vec2<f32>(u.x, 1.0 - u.y)' : 'u', shade = x.type === 'sampler2DShadow', wrap = (s: string) => (o.depth ? `vec4<f32>(${s} * 0.5 + 0.5)` : s), out: string[] = [], has = (...a: TexOp[]) => a.some((q) => x.ops.has(q));
  if (shade) return `fn lod_${n}(u: vec3<f32>, l: f32) -> f32 { return textureSampleCompareLevel(${name}, ${name}_sampler, vec2<f32>(u.x, ${o.flip ? '1.0 - u.y' : 'u.y'}), u.z); }`;
  const load = (l: string) => wrap(`textureLoad(${name}, vec2<i32>(clamp(uv * s, vec2<f32>(0.0), s - 1.0)), ${l})`), near = (l: string) => `let uv = ${uv}; let s = vec2<f32>(textureDimensions(${name}, ${l})); return ${load(l)};`;
  if (has('sample')) out.push(`fn sample_${n}(u: ${U}) -> ${R} { ${o.exact ? near('0') : `return ${wrap(o.stage === 'vertex' ? `textureSampleLevel(${name}, ${name}_sampler, ${uv}, 0.0)` : `textureSample(${name}, ${name}_sampler, ${uv})`)};`} }`);
  if (has('bias')) out.push(`fn bias_${n}(u: ${U}, l: f32) -> ${R} { ${o.exact ? near('0') : `return ${wrap(`textureSampleBias(${name}, ${name}_sampler, ${uv}, l)`)};`} }`);
  if (has('lod')) out.push(`fn lod_${n}(u: ${U}, l: f32) -> ${R} { ${o.exact ? near('i32(l)') : `return ${wrap(`textureSampleLevel(${name}, ${name}_sampler, ${uv}, ${o.depth ? 'i32(l)' : 'l'})`)};`} }`);
  if (has('fetch')) out.push(`fn fetch_${n}(p: vec2<i32>, l: i32) -> ${R} { return ${wrap(`textureLoad(${name}, ${o.flip ? `vec2<i32>(p.x, i32(textureDimensions(${name}, l).y) - 1 - p.y)` : 'p'}, l)`)}; }`);
  if (has('size')) out.push(`fn size_${n}(l: i32) -> vec2<i32> { return vec2<i32>(textureDimensions(${name}, l)); }`);
  return out.join('\n');
}
