// Tên nơi chốn: một nguồn cho biển hiệu và lời kể. Tên đầy đủ = loai + ' ' + bien.
import T from './noi-chon.json' with { type: 'json' };
export interface Sign { loai: string; bien: string }
const J = T as unknown as Record<string, Record<string, Sign[]>>;
/** tên thứ k cho loại nơi này, mỗi hạt giống bắt đầu ở một chỗ khác; tránh tên đã có chủ. Hết tên thì mới lặp */
export function signFor(era: string, kind: string, k: number, seed: number, used: Set<string>): string | undefined { const L = J[era]?.[kind]; if (!L) return undefined; for (let i = 0; i < L.length; i++) { const x = L[(k + seed + i) % L.length], n = `${x.loai} ${x.bien}`; if (!used.has(n)) { used.add(n); return n; } } const x = L[(k + seed) % L.length]; return `${x.loai} ${x.bien}`; }
/** tách tên đầy đủ thành loại và tên riêng để vẽ biển */
export const signOf = (era: string, kind: string, name: string): Sign | undefined => J[era]?.[kind]?.find((x) => `${x.loai} ${x.bien}` === name);
