// Nhà bị hạ để khỏi che máy quay thì để lại chân tường, vách phòng thấp và sàn mờ: nhìn vẫn biết chỗ đó là nhà gì, bao nhiêu phòng.
// Mọi khối là một hộp đơn vị của cùng một InstancedMesh, tức một lệnh vẽ cho cả chục nhà.
import * as THREE from 'three';
import type { CityMap } from '../map/types.ts';

const MAX = 1400, WALL = 0.85, INNER = 0.6, FLOOR: Record<string, number> = { kitchen: 0x9a9c98, ward: 0x93a09d, counter: 0x9a9c98, garage: 0x85868a, floor: 0x8c8b86, cell: 0x83888d, hall: 0x958c7f };
export function buildFoot(curb: number) {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat = new THREE.MeshStandardMaterial({ roughness: 0.95 }), mesh = new THREE.InstancedMesh(box, mat, MAX); mesh.name = 'chân tường nhà hạ'; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.setColorAt(0, new THREE.Color()); mesh.count = 0;
  const m = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3(); let was = '';
  return {
    mesh,
    /** những nhà đang hạ; chỉ dựng lại khi danh sách đổi */
    set(map: CityMap, ids: Iterable<number>, spots: readonly { x: number; z: number; yaw: number }[]): void {
      const list = [...ids], key = list.join(); if (key === was) return; was = key; let n = 0;
      for (const id of list) {
        const b = map.buildings[id], s = spots[id], W = b.w / 2 - 0.08, D = b.d / 2 - 0.08, C = Math.cos(s.yaw), S = Math.sin(s.yaw); q.setFromAxisAngle(Y, s.yaw);
        const put = (x0: number, x1: number, z0: number, z1: number, y: number, h: number, color: number, k = 1) => { if (n >= MAX || x1 - x0 < 0.02 || z1 - z0 < 0.02) return; const x = (x0 + x1) / 2, z = (z0 + z1) / 2; mesh.setMatrixAt(n, m.compose(at.set(s.x + C * x + S * z, curb + y, s.z - S * x + C * z), q, size.set(x1 - x0, h, z1 - z0))); mesh.setColorAt(n++, c.set(color).multiplyScalar(k)); };
        put(-W, W, -D, D, 0, 0.12, 0x8d8578);
        for (const [a, e, f, g] of [[-W, W, -D, -D + 0.24], [-W, W, D - 0.24, D], [-W, -W + 0.24, -D + 0.24, D - 0.24], [W - 0.24, W, -D + 0.24, D - 0.24]]) put(a, e, f, g, 0.1, WALL, 0xb4aa9b);
        for (const i of b.rooms) { const R = map.rooms[i]; if (R.floor !== 0) continue; const x0 = Math.max(-W, R.x - R.w / 2), x1 = Math.min(W, R.x + R.w / 2), z0 = Math.max(-D, b.d / 2 - R.y - R.d / 2), z1 = Math.min(D, b.d / 2 - R.y + R.d / 2); put(x0, x1, z0, z1, 0.1, 0.05 + (i % 3) * 0.004, FLOOR[R.kind] ?? 0x94795c, 0.92 + (i % 4) * 0.05); if (x0 > -W + 0.5) put(x0 - 0.05, x0 + 0.05, z0, z1, 0.1, INNER, 0xa69d90); if (z0 > -D + 0.5) put(x0, x1, z0 - 0.05, z0 + 0.05, 0.1, INNER, 0xa69d90); }
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
    },
  };
}
