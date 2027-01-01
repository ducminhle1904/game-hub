// Bản vá nối đồ trong nhà theo thời vào mã của `render`. Mỗi mục: file, [đoạn cũ, đoạn mới]. Trang ghép 5432 áp lúc nạp, không ghi vào đĩa; muốn ghi thật: node va.mjs <gốc games/city/client/src>
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
export const VA = {
  'render/roof.ts': [
    [`import { paint } from './paint.ts';`, `import { paint } from './paint.ts';\nimport { TRONG } from '../nha/render/trong.ts';`],
    [`snow: '0.', pars: 'varying vec4 vIn;', vertex: 'vIn = vec4(position, _tag.w);', fragPars: 'varying vec4 vIn; uniform vec4 uCam, uCut, uWall; uniform vec2 uIn; uniform vec4 uGate;',`, `snow: '0.', pars: 'varying vec4 vIn;' + TRONG.pars, vertex: 'vIn = vec4(position, _tag.w);' + TRONG.vertex, fragPars: 'varying vec4 vIn; uniform vec4 uCam, uCut, uWall; uniform vec2 uIn; uniform vec4 uGate;' + TRONG.fragPars, cut: TRONG.cut, glow: TRONG.glow,`],
    ["{ bool fit = vIn.w > 7.5 && vIn.w < 9.5;", "{ bool go_ = vIn.w > 9.5, fit = vIn.w > 7.5;"], // loại 10: gờ đậy đầu tường đã hạ
    ["if (!(vIn.w > 8.5 && vIn.w < 9.5) && vIn.y > lim) discard;", "if (go_ ? lim > vIn.y + .12 : vIn.w < 8.5 && vIn.y > lim) discard;"],
    ["if (vIn.w > 7.5 && vIn.w < 8.5 && !gl_FrontFacing) diffuseColor.rgb = vec3(.12, .1, .12); }`,", "}\\n${TRONG.frag}\\nif (vIn.w > 7.5 && vIn.w < 8.5 && !gl_FrontFacing) { dac_ = 1.; bong_ = mem_ = loe_ = 0.; diffuseColor.rgb = vec3(0.); }`,"],
    [`shell.frustumCulled = inner.frustumCulled = false;`, `shell.frustumCulled = inner.frustumCulled = false; let cast = 0; inner.onBeforeShadow = () => inner.geometry.setDrawRange(0, cast || Infinity); inner.onBeforeRender = () => inner.geometry.setDrawRange(cast, Infinity); /* đầu danh sách là hình gọn chỉ đổ bóng */`],
    [`inner.geometry = geo(m.inner);`, `inner.geometry = geo(m.inner); cast = m.cast ?? 0;`],
    [`city.send({ t: 'room', id, floor });`, `city.send({ t: 'room', id, floor, cap: cap() });`],
        [`export function buildRoof(city: City) {`, `export function buildRoof(city: City, /** mức đồ hoạ đang chạy */ level: () => string = () => 'high') {\n  /** nghìn tam giác cho một tầng đang mở, kể cả bóng */ const cap = (): number => ({ high: 60, medium: 40, low: 25 } as Record<string, number>)[level()] ?? 60;`],
  ],
  'build/worker.ts': [
    [`import { room } from './room.ts';`, `import { room } from './room.ts';\nimport { moKho, type Kho } from '../nha/build/do.ts';\nimport { trong } from '../nha/build/trong.ts';`],
    [`{ t: 'room'; id: number; floor: number } | /** dựng`, `{ t: 'room'; id: number; floor: number; /** nghìn tam giác tối đa */ cap?: number } | /** dựng`],
    [`shell: Packed; inner: Packed; h: number }`, `shell: Packed; inner: Packed; h: number; /** số chỉ số đầu của inner chỉ để đổ bóng */ cast?: number; so?: unknown }`],
    [`  else if (q.t === 'room') {`, `  else if (q.t === 'room' && isCang(m)) void (khoDo ??= fetch(new URL('../../../assets/cang/do.bin', import.meta.url)).then((r) => r.arrayBuffer()).then(moKho)).then((kho) => { const r = trong(m as never, q.id, q.floor, kho, q.cap, codes[q.id]), shell = pack(new Geo()); port.postMessage({ t: 'room', id: q.id, floor: q.floor, shell, ...r }, [...bufs(shell), ...bufs(r.inner)]); });\n  else if (q.t === 'room') {`],
    [`let m: CityMap, own`, `/** đồ trong nhà: tải khi mở mái lần đầu */ let khoDo: Promise<Kho> | undefined;\nlet m: CityMap, own`],
  ],
  'dev-city.ts': [[`roof = buildRoof(city)`, `roof = buildRoof(city, () => gfx.pipe.level)`]],
  'dev-live.ts': [[`roof = buildRoof(city)`, `roof = buildRoof(city, () => gfx.pipe.level)`]],
};
export function va(file, s) { const l = VA[file]; if (!l) return s; for (const [a, b] of l) { if (typeof a === 'string') { if (s.split(a).length !== 2) throw new Error(`vá ${file}: không khớp đúng một chỗ: ${a.slice(0, 80)}`); s = s.split(a).join(b); } else { if (!a.test(s)) throw new Error(`vá ${file}: ${a}`); s = s.replace(a, b); } } return s; }
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) { const g = process.argv[2]; const R = path.join(g, 'nha/map/route.ts'); /* tính xong hết mới ghi: một đoạn không khớp thì không file nào bị đụng */ const moi = Object.keys(VA).map((f) => { const p = path.join(g, f); return [p, va(f, fs.readFileSync(p, 'utf8'))]; }); if (!fs.existsSync(R)) { fs.writeFileSync(R, `// trong.ts cần chân đế của từng món; một bản duy nhất ở cang/\nexport { FOOT, halfOf } from '../../cang/route.ts';\n`); console.log('đã thêm', R); } for (const [p, t] of moi) { fs.writeFileSync(p, t); console.log('đã vá', p); } }
