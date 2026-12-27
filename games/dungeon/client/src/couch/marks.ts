// Đĩa màu ghế dưới chân có mũi chỉ hướng mặt, vòng ngắm chiêu và dấu trên con đang bị ngắm.
import * as THREE from 'three';

export interface Mark { x: number; z: number; yaw: number; color: string; ring: { x: number; z: number; r: number } | null; target: { x: number; z: number } | null }

export function createMarks() {
  const root = new THREE.Group();
  const flat = (geo: THREE.BufferGeometry, opacity: number, order: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, toneMapped: false }));
    // người chơi nằm trên mọi dấu sàn khác
    m.visible = false; m.renderOrder = order; root.add(m);
    return m;
  };
  const ring = (inner: number) => new THREE.RingGeometry(inner, 1, 40).rotateX(-Math.PI / 2);
  // đĩa đặc cộng mũi nhọn chỉ về +z (hướng mặt khi yaw = 0)
  const foot = new THREE.Shape().absarc(0, 0, 1, -Math.PI / 2 + 0.42, -Math.PI / 2 - 0.42 + Math.PI * 2);
  foot.lineTo(0, -1.55);
  const disc = new THREE.ShapeGeometry(foot, 32).rotateX(-Math.PI / 2);
  const pool = Array.from({ length: 4 }, () => ({ disc: flat(disc, 0.62, 6), edge: flat(ring(0.86), 1, 7), aim: flat(ring(0.86), 0.8, 5), on: flat(ring(0.66), 0.95, 7) }));
  return {
    root,
    set(list: readonly Mark[]) {
      pool.forEach((p, i) => {
        const v = list[i];
        p.disc.visible = p.edge.visible = !!v; p.aim.visible = !!v?.ring; p.on.visible = !!v?.target;
        if (!v) return;
        p.disc.position.set(v.x, 0.08, v.z); p.disc.rotation.y = v.yaw; p.disc.scale.setScalar(0.72);
        p.edge.position.set(v.x, 0.085, v.z); p.edge.scale.setScalar(0.74);
        for (const m of [p.disc, p.edge, p.aim, p.on]) m.material.color.set(v.color);
        if (v.ring) { p.aim.position.set(v.ring.x, 0.09, v.ring.z); p.aim.scale.setScalar(v.ring.r); }
        if (v.target) { p.on.position.set(v.target.x, 0.095, v.target.z); p.on.scale.setScalar(0.6); }
      });
    },
  };
}
