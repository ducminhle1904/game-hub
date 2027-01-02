// Bộ dịch GLSL sang WGSL. Sai ở đây là cả một vật liệu biến mất trên WebGPU, mà lỗi chỉ lộ lúc mở trang.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SPLIT, preprocess, textureCode, translate } from '../src/render/webgpu-glsl.ts';
import { AIR, BLOOM_DOWN, BLOOM_PICK, BLOOM_UP, SOFT } from '../src/render/shaders.ts';
import { gloss } from '../src/render/mirror.ts';
import { vivid } from '../src/render/env.ts';
import { Particles } from '../src/render/particles.ts';

const frag = (body: string, pars = '', o: { defines?: Record<string, string | number> } = {}) => translate(`${pars}\nvoid main() { ${body} }`, { stage: 'fragment', ...o });
const flat = (s: string) => s.replace(/\s+/g, ' ');

describe('tiền xử lý', () => {
  it('chạy #if lồng nhau và hàm macro như trình biên dịch thật', () => {
    const src = '#define TWICE(a) ((a) * 2)\n#if defined( A ) && B > 1\nx\n#elif defined(C)\nTWICE(y + 1)\n#else\nz\n#endif';
    expect(preprocess(src, { defines: { A: 1, B: 2 } })).toEqual(['x']);
    expect(preprocess(src, { defines: { C: 1 } }).join('')).toBe('((y+1)*2)');
    expect(preprocess(src)).toEqual(['z']);
  });
  it('chunk thiếu thì báo đúng tên chứ không bỏ qua', () => { expect(() => preprocess('#include <khong_co>')).toThrow('khong_co'); });
});

describe('dịch sang WGSL', () => {
  it('gán vào nhiều phần của vector: WGSL không có nên tách ra từng phần', () => {
    const { code } = frag('vec3 a = vec3(0.); a.xz += vec2(1., 2.); gl_FragColor = vec4(a, 1.);');
    expect(flat(code)).toMatch(/let (tmp\d+) = \(g_a\.xz \+ vec2<f32>\(1\.0, 2\.0\)\); g_a\.x = \1\.x; g_a\.z = \1\.y;/);
  });
  it('smoothstep viết ngược hai mốc thì dùng hàm riêng: bản của WGSL từ chối', () => { expect(frag('gl_FragColor = vec4(smoothstep(.5, .1, .3));').code).not.toMatch(/[^a-z]smoothstep\(/); });
  it('đạo hàm theo chiều đứng đổi dấu, vì trục đứng của hai bên ngược nhau', () => { expect(frag('gl_FragColor = vec4(dFdy(v));', 'varying float v;').code).toContain('(-dpdy(g_v))'); });
  it('tham số out chép ra lại đúng chỗ', () => {
    const { code } = frag('vec2 k; float r = f(1., k); gl_FragColor = vec4(k, r, 1.);', 'float f(float a, out vec2 b) { b = vec2(a); return a * 2.; }');
    expect(code).toMatch(/o_b: ptr<function, vec2<f32>>/); expect(flat(code)).toMatch(/var g_r: f32 = f_f_\w+\(1\.0, &(tmp\d+)\); g_k = \1;/);
  });
  it('hàm trùng tên chọn theo kiểu, hàm không dùng thì không viết ra', () => {
    const { code } = frag('gl_FragColor = vec4(f(vec2(1.)));', 'float f(float a) { return a; } float f(vec2 a) { return a.x; } float thua(float a) { return a; }');
    expect(code).toContain('fn f_f_vec2_1('); expect(code).not.toContain('f_f_float_1('); expect(code).not.toContain('thua');
  });
  it('số nguyên chia cho vector số nguyên, dịch bit: kiểu phải khớp hẳn', () => {
    const { code } = frag('ivec2 p = ivec2(gl_FragCoord.xy) & 3; int k = 1 << p.x; gl_FragColor = vec4(float(k));');
    expect(code).toContain('& vec2<i32>(3)'); expect(code).toContain('<< u32(');
  });
  it('mảng uniform vec3: mỗi phần tử chiếm một vec4', () => { const w = frag('gl_FragColor = vec4(a[2], 1.);', 'uniform vec3 a[4];'); expect(w.uniforms.get('a')).toEqual({ type: 'vec3', count: 4 }); expect(w.code).toContain('⟦a⟧[2].xyz'); });
  it('SPLIT cắt main làm hai hàm, biến của nửa trước còn dùng được ở nửa sau', () => {
    const w = frag(`float a = 2.; ${SPLIT}; gl_FragColor = vec4(a);`);
    expect(w.entry).toEqual(['fragment_0', 'fragment_1']); expect(w.locals.get('a')).toBe('float'); expect(w.code).toContain('var<private> m_a: f32;');
  });
  it('vòng lặp có continue vẫn bước tiếp', () => { expect(flat(frag('float s = 0.; for (int i = 0; i < 4; i++) { if (i == 1) continue; s += 1.; } gl_FragColor = vec4(s);').code)).toMatch(/continuing \{ g_i = g_i \+ 1; \}/); });
  it('gặp thứ không hiểu thì ném lỗi kèm tên, để trang lui về WebGL2', () => { expect(() => frag('gl_FragColor = vec4(hamLa(1.));')).toThrow('hamLa'); });
});

it('ảnh do GPU vẽ ra được lật dọc, độ sâu trả về theo thang của WebGL', () => {
  const use = { type: 'sampler2D', ops: new Set(['lod', 'fetch'] as const) };
  expect(textureCode('t', use, 'T', { stage: 'fragment', flip: true })).toContain('1.0 - u.y');
  expect(textureCode('t', use, 'T', { stage: 'fragment' })).not.toContain('1.0 - u.y');
  expect(textureCode('t', use, 'T', { stage: 'fragment', exact: true, depth: true })).toContain('* 0.5 + 0.5');
});

describe('mọi shader của core mà bản WebGPU dùng đều dịch được', () => {
  const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
  it('không khí, hạt, ba lượt lọc của bloom', () => {
    for (const s of [AIR(8, true, true), AIR(0, false, true), SOFT, BLOOM_PICK, BLOOM_DOWN, BLOOM_UP]) expect(translate(`varying vec2 uv;\n${s}`, { stage: 'fragment' }).entry).toHaveLength(1);
    const m = (new Particles(4).root.children[0] as THREE.Mesh).material as THREE.ShaderMaterial, head = 'uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform vec3 cameraPosition; attribute vec3 position, normal; attribute vec2 uv;\n';
    expect(translate(head + m.vertexShader, { stage: 'vertex', chunks, defines: m.defines as Record<string, string> }).io.has('gl_Position')).toBe(true);
    expect(translate(`uniform mat4 viewMatrix; uniform vec3 cameraPosition;\n${m.fragmentShader}`, { stage: 'fragment', chunks, defines: m.defines as Record<string, string> }).entry).toHaveLength(1);
  });
  it('mặt bóng bọc ngoài vivid: hai nửa trước và sau ánh sáng', () => {
    const m = gloss(vivid(new THREE.MeshStandardMaterial()), { amount: 0.5, rim: 1, blur: 0.4, far: 6, wet: 0.5 }), lib = THREE.ShaderLib.physical, s = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    m.onBeforeCompile(s as never, null as never);
    const a = s.fragmentShader.indexOf('#include <lights_physical_fragment>'), end = /vec3 outgoingLight = [^;]*;/.exec(s.fragmentShader)!; expect(a).toBeGreaterThan(0); expect(end.index).toBeGreaterThan(a);
    const cut = `uniform mat4 viewMatrix; uniform vec3 cameraPosition; vec3 inLit;\n${s.fragmentShader.slice(0, a)}\n${SPLIT}; vec3 outgoingLight = inLit;\n${s.fragmentShader.slice(end.index + end[0].length)}`;
    const w = translate(cut, { stage: 'fragment', chunks: { ...chunks, tonemapping_fragment: '', colorspace_fragment: '', fog_fragment: '' } });
    expect(w.entry).toHaveLength(2); for (const n of ['tPast', 'tPastZ', 'tGlow']) expect(w.textures.has(n)).toBe(true); for (const n of ['diffuseColor', 'normal', 'roughnessFactor', 'metalnessFactor', 'totalEmissiveRadiance']) expect(w.locals.has(n) || w.code.includes(`g_${n}`)).toBe(true);
  });
});
