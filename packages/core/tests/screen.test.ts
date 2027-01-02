// Những chỗ nối của hậu kỳ mà sai thì không báo lỗi gì, chỉ thấy hình hỏng: hạt ăn đèn, độ sâu cho hạt, tháp độ sâu, các bản shader có và không có từng lớp.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Target } from '../src/render/gl.ts';
import { HIZ, MIRROR_GLSL, PAST } from '../src/render/mirror.ts';
import { LIT, Particles } from '../src/render/particles.ts';
import * as S from '../src/render/shaders.ts';

describe('khói ăn đèn', () => {
  const p = new Particles(8), mat = (m: THREE.Mesh) => m.material as THREE.ShaderMaterial;
  it('khói (trộn thường) nhận đèn, lửa và tia (cộng sáng) tự sáng nên không', () => {
    expect(LIT.used).toBe(true);
    expect(mat(p.mix.mesh).defines).toHaveProperty('LIT_ON'); expect(mat(p.add.mesh).defines ?? {}).not.toHaveProperty('LIT_ON');
  });
  it('mọi đèn khai trong shader đều nối với đúng ô mà post.ts ghi', () => {
    const { uniforms, vertexShader } = mat(p.mix.mesh), named = [...vertexShader.matchAll(/uniform \w+ (uP[LC]\d|uPSky)/g)].map((m) => m[1]);
    expect(named).toHaveLength(LIT.at.length * 2 + 1);
    for (const n of named) expect(uniforms[n]).toBe(n === 'uPSky' ? LIT.sky : (n[2] === 'L' ? LIT.at : LIT.color)[+n.slice(3)]);
  });
  it('mờ dần khi chạm sàn chỉ cần độ sâu, không cần mức có phản chiếu', () => {
    for (const m of [p.mix.mesh, p.add.mesh]) { expect(mat(m).uniforms.uDeepOn).toBe(PAST.uDeepOn); expect(mat(m).fragmentShader).not.toContain('uPastOn'); }
  });
  it('không dùng mảng uniform: GPU iPhone sập (issue #35)', () => { for (const s of [mat(p.mix.mesh).vertexShader, mat(p.mix.mesh).fragmentShader]) expect(s).not.toMatch(/uniform[^;]*\[/); });
});

describe('tháp độ sâu', () => {
  /** GL giả: nhớ bậc được phép đọc và bậc đang vẽ ở mỗi lượt */
  const fake = () => {
    const at = { base: 0, max: 99, to: 0 }, view: number[][] = [];
    const gl = new Proxy({}, { get: (_, k: string) => (/^[A-Z]/.test(k) ? k : k === 'texParameteri' ? (_t: string, n: string, v: number) => { if (n === 'TEXTURE_BASE_LEVEL') at.base = v; if (n === 'TEXTURE_MAX_LEVEL') at.max = v; } : k === 'framebufferTexture2D' ? (...a: unknown[]) => { at.to = a[4] as number; } : k === 'viewport' ? (...a: number[]) => { view.push(a.slice(2)); } : () => ({})) }) as unknown as WebGL2RenderingContext;
    return { gl, at, view };
  };
  it('bậc đang vẽ không bao giờ nằm trong tầm đọc, xong thì mở lại đủ các bậc và trả về bậc gốc', () => {
    const { gl, at, view } = fake(), t = new Target(gl, 'z', HIZ), from: number[] = [];
    t.size(613, 306); t.reduce((l) => { from.push(l); expect([at.base, at.max, at.to]).toEqual([l, l, l + 1]); });
    expect(from).toEqual([0, 1, 2, 3, 4]); expect(view.at(-1)).toEqual([613 >> 5, 306 >> 5]);
    expect(at).toEqual({ base: 0, max: HIZ - 1, to: 0 });
  });
  it('khung bé thì ít bậc hơn, không xin bậc không tồn tại', () => { const { gl } = fake(), t = new Target(gl, 'z', HIZ); t.size(8, 4); expect(t.levels).toBe(4); });
  it('phép nhảy chỉ tin những bậc post.ts có dựng', () => { expect(MIRROR_GLSL).toContain(`if (lod < ${HIZ})`); });
});

/** bỏ các nhánh `#if` không chạy, đủ dùng cho `#ifdef`, `#if A > n`, `#else` */
function live(src: string, def: Record<string, number>): string {
  const on: boolean[] = [], out: string[] = [];
  for (const line of src.split('\n')) {
    const d = /^\s*#ifdef (\w+)/.exec(line), c = /^\s*#if (\w+) > (\d)/.exec(line);
    if (d) on.push(d[1] in def); else if (c) on.push((def[c[1]] ?? 0) > +c[2]); else if (/^\s*#else/.test(line)) on.push(!on.pop()); else if (/^\s*#endif/.test(line)) on.pop(); else if (on.every(Boolean)) out.push(line);
  }
  return out.join('\n');
}
describe('các bản của bước bóng khuất', () => {
  const SHADE = { SHADE_ON: 1 }, LAMPS = { LAMPS_ON: 1, MAPS: 3 }, CONTACT = { CONTACT: 5 };
  it.each<[string, Record<string, number>]>([['không đèn không bóng chạm', {}], ['chỉ đèn', { ...SHADE, ...LAMPS }], ['chỉ bóng chạm', { ...SHADE, ...CONTACT }], ['đủ cả', { ...SHADE, ...LAMPS, ...CONTACT }]])('%s: lớp bóng chỉ ghi khi có khai', (_, def) => {
    const s = live(S.AO, def);
    expect(/out float s;/.test(s)).toBe('SHADE_ON' in def); expect(/\bs \+?= (lampShade|contact)/.test(s)).toBe('SHADE_ON' in def);
    expect(s.includes('contact(P, N')).toBe('CONTACT' in def); expect(s.match(/mapped\(tM/g)?.length ?? 0).toBe('MAPS' in def ? 3 : 0);
  });
});
