// Hạt dùng chung (pháo hoa, hoa giấy, bụi chân): một InstancedMesh, ẩn khi không còn hạt.
import * as THREE from 'three';

export const SPARK = 0, PAPER = 1, PUFF = 2;
const N = 700, S = 11; // x y z vx vy vz tuổi đời cỡ rơi cản

export function buildBits() {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ fog: false }), N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false;
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) mesh.setColorAt(i, col);
  const d = new Float32Array(N * S), kind = new Uint8Array(N), dummy = new THREE.Object3D(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let next = 0, alive = 0;
  return {
    mesh,
    emit(type: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grav: number, drag: number, color: THREE.Color) {
      const o = next * S;
      if (d[o + 7] <= 0) alive++;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = life; d[o + 8] = size; d[o + 9] = grav; d[o + 10] = drag;
      kind[next] = type; mesh.setColorAt(next, color); mesh.instanceColor!.needsUpdate = true;
      next = (next + 1) % N;
    },
    update(dt: number, cam: THREE.Vector3) {
      mesh.visible = alive > 0;
      if (!mesh.visible) return;
      for (let i = 0; i < N; i++) {
        const o = i * S;
        let s = 0;
        if (d[o + 7] > 0) {
          const age = (d[o + 6] += dt), k = age / d[o + 7];
          if (k >= 1) { d[o + 7] = 0; alive--; }
          else {
            const damp = Math.exp(-d[o + 10] * dt);
            d[o + 3] *= damp; d[o + 4] = d[o + 4] * damp - d[o + 9] * dt; d[o + 5] *= damp;
            d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
            s = d[o + 8] * (kind[i] === PUFF ? Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.12)) : 1 - k * k);
          }
        }
        dummy.position.set(d[o], d[o + 1], d[o + 2]);
        dummy.rotation.set(0, 0, 0);
        if (kind[i] === SPARK) {
          // ở xa (sa bàn) phóng to tia cho còn nhìn thấy
          s *= Math.min(4, Math.max(1, dummy.position.distanceTo(cam) / 34));
          v.set(d[o + 3], d[o + 4], d[o + 5]);
          const speed = v.length();
          if (speed > 0.01) dummy.quaternion.setFromUnitVectors(up, v.divideScalar(speed));
          dummy.scale.set(s, s * (1 + Math.min(5, speed * 0.3)), s);
        } else if (kind[i] === PAPER) {
          const a = d[o + 6] * 7 + i;
          dummy.rotation.set(a, a * 0.7, i);
          dummy.scale.set(s, s * 0.12, s * 0.7);
          s *= Math.min(3, Math.max(1, dummy.position.distanceTo(cam) / 30));
        } else dummy.scale.set(s, s * 0.6, s);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
export type Bits = ReturnType<typeof buildBits>;
