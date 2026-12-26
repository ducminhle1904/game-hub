// Hạt dùng chung (pháo hoa, hoa giấy, bụi chân): một InstancedMesh, ẩn khi không còn hạt.
import * as THREE from 'three';

export const SPARK = 0, PAPER = 1, PUFF = 2;
const N = 700, S = 11; // x y z vx vy vz tuổi đời cỡ rơi cản
const NP = 240;

/** mảnh giấy cong, bo góc, sáng tối theo độ cong để lật thấy có khối */
function paperGeometry() {
  const g = new THREE.PlaneGeometry(2, 1.3, 4, 2), p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    p.setXYZ(i, x * (y ? 0.82 : 1), y * (Math.abs(x) > 0.9 ? 0.6 : 1), 0.55 * x * x - 0.2);
    col.fill(1.12 - 0.38 * Math.abs(x + 0.35) / 1.35, i * 3, i * 3 + 3);
  }
  return g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

export function buildBits() {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ fog: false }), N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.visible = false;
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) mesh.setColorAt(i, col);
  const d = new Float32Array(N * S), kind = new Uint8Array(N), dummy = new THREE.Object3D(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let next = 0, alive = 0;
  const paper = new THREE.InstancedMesh(paperGeometry(), new THREE.MeshBasicMaterial({ fog: false, vertexColors: true, side: THREE.DoubleSide }), NP);
  paper.instanceMatrix.setUsage(THREE.DynamicDrawUsage); paper.frustumCulled = false; paper.visible = false;
  for (let i = 0; i < NP; i++) paper.setColorAt(i, col);
  const q = new Float32Array(NP * S);
  let pn = 0, papers = 0;
  function flutter(dt: number) {
    paper.visible = papers > 0;
    if (!paper.visible) return;
    for (let i = 0; i < NP; i++) {
      const o = i * S;
      let s = 0;
      if (q[o + 7] > 0 && (q[o + 6] += dt) > 0) { // tuổi âm: chưa tới lượt bắn
        const age = q[o + 6], k = age / q[o + 7];
        if (k >= 1) { q[o + 7] = 0; papers--; }
        else {
          const damp = Math.exp(-q[o + 10] * dt), fall = Math.min(1, age);
          q[o + 3] *= damp; q[o + 4] = q[o + 4] * damp - q[o + 9] * dt; q[o + 5] *= damp;
          // lượn qua lại khi đã hết đà
          q[o] += (q[o + 3] + Math.sin(age * 5 + i) * 0.22 * fall) * dt; q[o + 1] += q[o + 4] * dt; q[o + 2] += (q[o + 5] + Math.cos(age * 4 + i * 2) * 0.18 * fall) * dt;
          s = q[o + 8] * Math.min(1, (1 - k) * 4);
        }
      }
      dummy.position.set(q[o], q[o + 1], q[o + 2]);
      dummy.rotation.set(q[o + 6] * (4 + (i % 5)) + i, q[o + 6] * (2 + (i % 3)) + i * 1.7, i * 2.4);
      dummy.scale.setScalar(s);
      dummy.updateMatrix(); paper.setMatrixAt(i, dummy.matrix);
    }
    paper.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh, paper,
    emit(type: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grav: number, drag: number, color: THREE.Color, wait = 0) {
      if (type === PAPER) {
        const o = pn * S;
        if (q[o + 7] <= 0) papers++;
        q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = vx; q[o + 4] = vy; q[o + 5] = vz; q[o + 6] = -wait; q[o + 7] = life; q[o + 8] = size; q[o + 9] = grav; q[o + 10] = drag;
        paper.setColorAt(pn, color); paper.instanceColor!.needsUpdate = true;
        pn = (pn + 1) % NP;
        return;
      }
      const o = next * S;
      if (d[o + 7] <= 0) alive++;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = 0; d[o + 7] = life; d[o + 8] = size; d[o + 9] = grav; d[o + 10] = drag;
      kind[next] = type; mesh.setColorAt(next, color); mesh.instanceColor!.needsUpdate = true;
      next = (next + 1) % N;
    },
    update(dt: number, cam: THREE.Vector3) {
      flutter(dt);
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
        } else dummy.scale.set(s, s * 0.6, s);
        dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
export type Bits = ReturnType<typeof buildBits>;
