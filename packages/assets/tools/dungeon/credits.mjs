// Nguồn và giấy phép của từng GLB Hầm Ngục: mỗi lệnh dựng ghi đúng một dòng của mình vào dungeon/CREDITS.md.
import fs from 'node:fs';
import path from 'node:path';

const file = path.join(import.meta.dirname, 'CREDITS.md'), HEAD = '# Model của Hầm Ngục\n\nFile máy sinh, mỗi lệnh dựng trong `packages/assets/package.json` ghi một dòng. Chỉ dùng CC0 hoặc tự dựng.\n\n';

export function credit(glb, text) {
  const rows = new Map(fs.existsSync(file) ? [...fs.readFileSync(file, 'utf8').matchAll(/^- `(.+?)`: (.+)$/gm)].map((m) => [m[1], m[2]]) : []);
  rows.set(glb, text);
  fs.writeFileSync(file, `${HEAD}${[...rows].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `- \`${k}\`: ${v}`).join('\n')}\n`);
}
