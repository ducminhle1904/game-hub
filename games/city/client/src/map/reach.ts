// Máy quay chỉ đi quanh chỗ có phố: kéo ra tận rừng mà nhìn sát thì chỉ thấy tán cây thô. Càng lùi xa càng được đi rộng.
import type { CityMap } from './types.ts';

/** hàm kéo `p` (toạ độ cảnh) về vùng được xem khi máy quay đứng cách `dist` mét */
export function reach(map: CityMap): (p: { x: number; z: number }, dist: number) => void {
  const near = map.blocks.filter((b) => b.open).map((b) => { const x = b.poly.reduce((a, p) => a + p[0], 0) / b.poly.length, z = -b.poly.reduce((a, p) => a + p[1], 0) / b.poly.length; return { x, z, r: Math.max(...b.poly.map((p) => Math.hypot(p[0] - x, -p[1] - z))) }; });
  return (p, dist) => {
    let best = Infinity, at = near[0]; for (const b of near) { const d = Math.hypot(p.x - b.x, p.z - b.z) - b.r; if (d < best) { best = d; at = b; } }
    const room = 12 + dist * 0.4; if (!at || best <= room) return; const d = Math.hypot(p.x - at.x, p.z - at.z), k = (at.r + room) / d; p.x = at.x + (p.x - at.x) * k; p.z = at.z + (p.z - at.z) * k;
  };
}
