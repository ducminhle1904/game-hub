// lõi vòng 1 và lõi vòng 2 trên cùng máy, cùng lúc, xen kẽ. ms CPU mỗi giờ mô phỏng, 1.000 người
import { run } from '../core/sim.ts'; import { town } from '../check/setup.ts';
import * as old from '../../proto/core/sim.ts'; import * as og from '../../proto/core/gen.ts'; import { MODERN } from '../../proto/era/modern.ts';
const D = 86400, cpu = (f: () => void) => { const c = process.cpuUsage(); f(); const d = process.cpuUsage(c); return (d.user + d.system) / 1000; }, mk = (og as any).create ?? (og as any).generate ?? (og as any).makeWorld;
const a = mk({ seed: 1, people: 1000, era: MODERN }), b = town(1, 1000); (old as any).run(a, 12 * D); run(b, 12 * D); const A: number[] = [], B: number[] = [];
for (let k = 0; k < 4; k++) { A.push(cpu(() => (old as any).run(a, (15 + 3 * k) * D)) / 72); B.push(cpu(() => run(b, (15 + 3 * k) * D)) / 72); }
const mid = (x: number[]) => [...x].sort((p, q) => p - q)[1].toFixed(2); console.log(`vòng 1: ${mid(A)} ms (${a.alive.length} người), vòng 2: ${mid(B)} ms (${b.alive.length} người)`);
