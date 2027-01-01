// Vòng 2 (01/01/2027): ảnh bóng sàn. Sửa hai chỗ trong render/roof.ts, một dòng khai kiểu. Chạy thẳng `node va.mjs <games/city/client/src>` để ghi vào cây mã: so hết rồi mới ghi.
import fs from 'node:fs';
export const VA = {
  'build/worker.ts': [['cast?: number; so?: unknown', 'cast?: number; /** ảnh bóng sàn */ san?: { w: number; h: number; x: number; z: number; y: number; d: Uint8Array }; so?: unknown']],
  'render/roof.ts': [
    ['Object.assign(s.uniforms, cut); f.call', 'Object.assign(s.uniforms, cut, TRONG.dung); f.call'],
    ['inner.geometry = geo(m.inner); cast', 'inner.geometry = geo(m.inner); TRONG.dat(m.san); cast'],
  ],
};
export function va(file, s) { const l = VA[file]; if (!l) return s; for (const [a, b] of l) { if (s.split(a).length !== 2) throw new Error(`vá ${file}: không khớp đúng một chỗ: ${a.slice(0, 80)}`); s = s.split(a).join(b); } return s; }

if (process.argv[1]?.endsWith('/va.mjs') && process.argv[2]) { const g = process.argv[2], ra = Object.keys(VA).map((f) => [`${g}/${f}`, va(f, fs.readFileSync(`${g}/${f}`, 'utf8'))]); for (const [f, t] of ra) fs.writeFileSync(f, t); console.log(`đã sửa ${ra.length} file`); }
