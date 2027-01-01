// node dem.ts: đếm tam giác của phố theo nhóm, từng toà nhà
import { buildTown } from '../client/src/build/town.ts';
const t = buildTown(), s = (f: (p: any) => boolean) => t.parts.filter(f).reduce((a, p) => a + p.mesh.tris, 0);
console.log('tổng', s(() => true), 'tháp thân', s((p) => p.tower && !p.near), 'tháp chi tiết', s((p) => p.tower && p.near), 'ô phố luôn vẽ', s((p) => !p.tower && !p.near), 'ô phố gần', s((p) => !p.tower && p.near), 'cây', t.trees.length, 'đèn', t.lamps.length);
console.log(t.parts.filter((p) => !p.tower && !p.near).map((p) => p.mesh.tris).sort((a, b) => b - a).slice(0, 14).join(), '| số ô', t.parts.filter((p) => !p.tower && !p.near).length); console.log(t.towers.map((w) => `${w.style}${w.floors}:${w.hull.tris}+${w.fine.tris}`).join(' '), '| cao nhất', Math.max(...t.towers.map((w) => w.top)).toFixed(0), 'm');
