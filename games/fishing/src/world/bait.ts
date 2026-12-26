// Đàn cá mồi ánh bạc: chỉ để ngắm, chạy ở máy khách, một lượt vẽ cho mọi đàn.
// Kiểu boids: mỗi con bám một chỗ trong đàn, bơi theo vận tốc chung và né vài con bên cạnh.
// Cá săn lại gần thì nén thành quả cầu xoay; bị lao vào thì tản bung rồi tụ lại.
import * as THREE from 'three';
import type { FishAgent } from '../contracts.ts';
import { habitat } from '../sim/habitat.ts';
import { depthAt, ISLE, ISLE_IDS } from '../sim/island.ts';
import { clamp, rng } from '@hub/core/math.ts';
import { fishBody } from './ambient.ts';
import { ATMOS } from './atmos.ts';
import { SEA, sink } from './undersea.ts';

const SCHOOLS = 3, N = 110, S = 6; // mỗi con: x y z vx vy vz
/** cá từ cỡ này (cm) coi là kẻ săn; cầu cá mồi giữ tối đa BALL_SEC giây rồi nghỉ REST_SEC */
const HUNTER_CM = 40, BALL_SEC = 24, REST_SEC = 30;

export interface Ball { x: number; y: number; z: number; /** 0..1 đã co thành cầu */ k: number }

/** vật cỡ `r` m tại (x, z) có thể lọt vào khung hình không (nhìn ngang, rộng tay); lô tự dựng nên three không cắt hộ */
export function inView(x: number, z: number, r: number, eye: THREE.Vector3, look: THREE.Vector3): boolean {
  const dx = x - eye.x, dz = z - eye.z, l = Math.hypot(look.x, look.z);
  if (l < 0.35) return true; // đang cúi nhìn gần thẳng xuống
  const along = (dx * look.x + dz * look.z) / l;
  return Math.abs(dx * look.z - dz * look.x) / l < Math.max(0, along) * 1.6 + r;
}

export function buildBait(onBurst: (x: number, z: number) => void) {
  const geo = fishBody(0.09, 0x5f9ccc, 0xf2fbff);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = sink;
  mat.customProgramCacheKey = () => 'bait';
  const mesh = new THREE.InstancedMesh(geo, mat, SCHOOLS * N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
  const col = new THREE.Color();
  for (let i = 0; i < SCHOOLS * N; i++) mesh.setColorAt(i, col);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);

  const d = new Float32Array(SCHOOLS * N * S), seed = new Float32Array(SCHOOLS * N * 3);
  const rand = rng(77);
  for (let i = 0; i < seed.length; i++) seed[i] = rand();
  const school = [...Array(SCHOOLS)].map(() => ({ hx: 0, hz: -30, cx: 0, cy: -1, cz: -30, vx: 0, vz: 0, k: 0, held: 0, rest: 0, scare: 0, hit: false, away: false }));
  const ball: Ball = { x: 0, y: 0, z: 0, k: 0 };
  const dummy = new THREE.Object3D();
  let fresh = true;

  function rebuild() {
    // đàn ở trên các bãi đủ sâu phía bắc, nơi nhìn thấy từ cầu
    const spots = habitat().filter((s) => depthAt(s.x, s.z) > 1.6).sort((a, b) => Math.hypot(a.x, a.z + 24) - Math.hypot(b.x, b.z + 24));
    const r = rng(303 + ISLE_IDS.indexOf(ISLE));
    school.forEach((s, i) => {
      const p = spots[Math.min(spots.length - 1, i * 2)];
      s.hx = p?.x ?? (i - 1) * 9; s.hz = p?.z ?? -30 - r() * 4;
      s.cx = s.hx; s.cz = s.hz; s.k = s.held = s.rest = s.scare = 0;
    });
    fresh = true;
  }

  return {
    mesh, rebuild,
    /** quả cầu đang co chặt nhất, cho chim biển; k = 0 là không có */ ball,
    /** có kẻ săn lao qua (cá heo): đàn gần đó tản bung */
    scare(x: number, z: number) { for (const s of school) if (s.scare <= 0 && Math.hypot(s.cx - x, s.cz - z) < 7) { s.scare = 1.2; s.hit = true; } },
    update(dt: number, /** giây theo giờ trong game, các máy cùng phòng giống nhau */ t: number, agents: readonly FishAgent[], eye: THREE.Vector3, look: THREE.Vector3) {
      const night = ATMOS.night, per = ATMOS.lowFx ? N >> 1 : N;
      // nắng ngược chiều: lườn cá quay đúng góc thì loé bạc
      const lx = ATMOS.light.x, lz = ATMOS.light.z, ll = Math.hypot(lx, lz) || 1, sun = (1 - ATMOS.overcast) * (1 - night * 0.7);
      ball.k = 0;
      let count = 0;
      for (let q = 0; q < SCHOOLS; q++) {
        const s = school[q];
        // đường lượn tất định theo giờ game, quanh bãi nhà
        const tx = s.hx + Math.sin(t * 0.11 + q * 2) * 3.4 + Math.sin(t * 0.047 + q) * 2, tz = s.hz + Math.cos(t * 0.083 + q * 3) * 2.8;
        const depth = Math.max(0.9, depthAt(s.cx, s.cz));
        const ty = -clamp(night > 0.5 ? 0.4 : depth * 0.45, 0.35, 2.2);
        let hunter: FishAgent | null = null;
        for (let i = 0; i < agents.length; i++) { const a = agents[i]; if (a.cm >= HUNTER_CM && Math.hypot(a.x - s.cx, a.z - s.cz) < 6) { hunter = a; break; } }
        const threat = (!!hunter || s.scare > 0) && night < 0.6;
        s.rest = Math.max(0, s.rest - dt);
        if (threat && s.rest <= 0) s.held += dt; else s.held = Math.max(0, s.held - dt * 0.3);
        if (s.held > BALL_SEC) { s.held = 0; s.rest = REST_SEC; }
        s.k += ((threat && s.rest <= 0 ? 1 : 0) - s.k) * Math.min(1, dt * 0.9);
        // cá săn lao trúng: tản một lần, tụ lại rồi mới dính cú nữa
        if (hunter && s.scare <= -2.5 && Math.hypot(hunter.x - s.cx, hunter.z - s.cz) < 0.9) { s.scare = 1.2; s.hit = true; }
        if (s.hit) { s.hit = false; onBurst(s.cx, s.cz); }
        s.scare = Math.max(-3, s.scare - dt);
        const px = s.cx, pz = s.cz, follow = Math.min(1, dt * 0.8);
        s.cx += (tx - s.cx) * follow; s.cz += (tz - s.cz) * follow; s.cy += (ty - s.cy) * follow;
        if (dt > 0) { s.vx = (s.cx - px) / dt; s.vz = (s.cz - pz) / dt; }
        if (s.k > ball.k) { ball.k = s.k; ball.x = s.cx; ball.y = s.cy; ball.z = s.cz; }

        // đàn sau lưng vẫn sống (cầu cá, chim bổ) nhưng khỏi vẽ, khỏi tính từng con; quay lại thì đặt lại đúng chỗ
        if (!inView(s.cx, s.cz, 7, eye, look)) { s.away = true; continue; }
        const spread = (1 + night * 1.6) * (1 - s.k), heading = Math.atan2(s.vx, s.vz), hs = Math.sin(heading), hc = Math.cos(heading);
        for (let i = 0; i < per; i++) {
          const n = q * N + i, o = n * S, a = seed[n * 3], b = seed[n * 3 + 1], c = seed[n * 3 + 2];
          // chỗ lỏng: khối dẹt dài theo hướng bơi, mỗi con lượn một chút
          const wob = t * (0.7 + c) + a * 40, fwd = (a - 0.5) * 3 + Math.sin(wob) * 0.25, side = (b - 0.5) * 2 + Math.cos(wob * 1.3) * 0.25;
          // quả cầu: rải đều trên mặt cầu rồi xoay quanh trục đứng
          const uy = c * 2 - 1, ring = Math.sqrt(1 - uy * uy), ang = a * 6.283 + t * (2.2 + b * 0.4), R = 0.42 + b * 0.28;
          const gx = s.cx + (fwd * hs + side * hc) * spread + Math.cos(ang) * ring * R * s.k;
          const gz = s.cz + (fwd * hc - side * hs) * spread + Math.sin(ang) * ring * R * s.k;
          const gy = Math.min(-0.12, s.cy + (c - 0.5) * 0.7 * spread + uy * R * s.k);
          if (fresh || s.away) { d[o] = gx; d[o + 1] = gy; d[o + 2] = gz; d[o + 3] = hs; d[o + 4] = 0; d[o + 5] = hc; }
          const near = q * N + ((i + 17) % per), m = near * S, ex = d[o] - d[m], ez = d[o + 2] - d[m + 2], e2 = ex * ex + ez * ez + 0.004;
          const pull = 3 + s.k * 9, sep = e2 < 0.05 ? 0.02 / e2 : 0;
          let ax = (gx - d[o]) * pull + (s.vx - d[o + 3]) * 1.6 + ex * sep, ay = (gy - d[o + 1]) * pull - d[o + 4] * 2, az = (gz - d[o + 2]) * pull + (s.vz - d[o + 5]) * 1.6 + ez * sep;
          if (s.scare > 0.6) { const rx = d[o] - s.cx, rz = d[o + 2] - s.cz, r = Math.hypot(rx, rz) + 0.15; ax += (rx / r) * 22; az += (rz / r) * 22; ay += (d[o + 1] - s.cy) * 14; }
          const damp = Math.exp(-2.2 * dt);
          d[o + 3] = (d[o + 3] + ax * dt) * damp; d[o + 4] = (d[o + 4] + ay * dt) * damp; d[o + 5] = (d[o + 5] + az * dt) * damp;
          d[o] += d[o + 3] * dt; d[o + 1] = Math.min(-0.1, d[o + 1] + d[o + 4] * dt); d[o + 2] += d[o + 5] * dt;
          const vx = d[o + 3], vz = d[o + 5], v = Math.hypot(vx, vz) + 1e-4;
          dummy.position.set(d[o], d[o + 1], d[o + 2]);
          dummy.rotation.set(-Math.atan2(d[o + 4], v), Math.atan2(vx, vz) + Math.sin(t * 9 + a * 30) * 0.16, 0, 'YXZ');
          dummy.scale.setScalar(0.85 + c * 0.45);
          dummy.updateMatrix(); mesh.setMatrixAt(count, dummy.matrix);
          const face = Math.abs((vz / v) * (lx / ll) - (vx / v) * (lz / ll)), glint = face ** 12 * sun;
          mesh.setColorAt(count++, col.setScalar((0.75 - night * 0.45) * (1 + glint * 1.8)));
        }
        s.away = false;
      }
      fresh = false;
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
      mesh.visible = SEA.seK.value > 0 && count > 0;
    },
  };
}
