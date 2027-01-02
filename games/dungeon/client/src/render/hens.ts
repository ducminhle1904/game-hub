// Gà: hình của người và quái đang bị khói hoá gà. Không xương, năm InstancedMesh cho cả đàn (thân, đầu, khăn, cánh, chân), model ở hen.glb.
// Chạy lạch bạch: hai chân thay nhau, thân lắc sang bên chân trụ, đầu đứng yên rồi giật tới như gà thật. Mọi nhịp tính theo quãng đường đã đi nên chân không trượt và không phụ thuộc số khung.
import * as THREE from 'three';
import { damp } from '@hub/core/math.ts';
import { loadSolids } from './assets.ts';
import { DITHER_MAIN } from './cutaway.ts';
import { surface } from './materials.ts';

/** tint: màu ghế của người chơi, nhân vào khăn; bỏ trống (quái) thì khăn xám tím. flap: đang hoảng, vỗ cánh liên hồi; size: phóng theo cỡ con bị hoá; y: độ cao chân */
export interface HenView { id: number; x: number; z: number; yaw: number; y?: number; tint?: number; flap?: boolean; size?: number }
export const HEN_CAP = 36;
/** gốc xoay, trùng bảng ở packages/assets/tools/dungeon/hen/hen.py */
const NECK = [0, 0.74, 0.24] as const, WING = [0.3, 0.66, 0.02] as const, HIP = [0.15, 0.36, -0.02] as const;
/** nửa sải chân (m); giây hiện ra và biến mất */
const STEP = 0.17, GROW = 0.14;
/** đèn hầm tím xanh nuốt màu lông: nhân sáng lên như đàn thú của Circe */
const LIFT = new THREE.Color(2.1, 1.9, 1.6);
const FOE = new THREE.Color(0x9a86b8), TINT = new THREE.Color();
const M = new THREE.Matrix4(), B = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const PARTS = { body: 1, head: 1, scarf: 1, wing: 2, leg: 2 } as const;
type Part = keyof typeof PARTS;
interface State { v: HenView; x: number; z: number; dist: number; /** 0 đứng, 1 chạy */ move: number; size: number; flap: number; beat: number; hop: number; seen: number; t: number }

export class Hens {
  readonly root = new THREE.Group();
  private mesh: Record<Part, THREE.InstancedMesh> | null = null; private all = new Map<number, State>(); private frame = 0;

  async load(): Promise<void> {
    const parts = await loadSolids('hen');
    if (this.mesh || !parts.size) return;
    const mat = surface({ vertexColors: true, roughness: 0.75 });
    // gà là người hay quái: không tự khoét lỗ khi đứng che người chơi như đồ trong phòng
    const base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (s, r) => { base.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace(DITHER_MAIN, ''); }; mat.customProgramCacheKey = () => `${key}-hen`;
    this.mesh = Object.fromEntries((Object.keys(PARTS) as Part[]).map((k) => {
      const m = new THREE.InstancedMesh(parts.get(`hen_${k}`)!, mat, HEN_CAP * PARTS[k]);
      // khối bao tính lúc chưa có con nào là rỗng, three sẽ cắt bỏ mãi
      m.frustumCulled = false; m.castShadow = k === 'body' || k === 'head'; m.count = 0;
      for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, LIFT);
      this.root.add(m); return [k, m];
    })) as unknown as Record<Part, THREE.InstancedMesh>;
  }
  get ready(): boolean { return !!this.mesh; }

  update(list: readonly HenView[], dt: number): void {
    const frame = ++this.frame, g = this.mesh;
    for (const v of list) {
      let s = this.all.get(v.id);
      if (!s) this.all.set(v.id, (s = { v, x: v.x, z: v.z, dist: v.id * 0.37, move: 0, size: 0, flap: 1, beat: v.id, hop: 1, seen: 0, t: v.id * 1.7 }));
      const d = Math.hypot(v.x - s.x, v.z - s.z), step = d < 2 ? d / (v.size ?? 1) : 0;
      s.dist += step; s.move += ((step > dt * 0.3 ? 1 : 0) - s.move) * damp(12, dt);
      s.x = v.x; s.z = v.z; s.v = v; s.seen = frame;
    }
    if (!g) return;
    let n = 0;
    for (const [id, s] of this.all) {
      const gone = s.seen !== frame, v = s.v;
      s.size = Math.max(0, Math.min(1, s.size + (gone ? -dt : dt) / GROW));
      if (gone && !s.size) { this.all.delete(id); continue; }
      if (n >= HEN_CAP) continue;
      s.t += dt; s.hop = Math.max(0, s.hop - dt / 0.45); // vừa hoá gà: bật lên một cái, cánh đập loạn
      s.flap += ((v.flap || s.hop > 0 ? 1 : 0) - s.flap) * damp(9, dt); s.beat += dt * 46;
      const ph = s.dist / (4 * STEP), run = s.move, sway = Math.sin(ph * Math.PI * 2), i = n++, big = s.size * (v.size ?? 1);
      // thân: lắc sang chân trụ, nhún hai lần một chu kỳ, đứng thì thở
      const up = (v.y ?? 0) + big * (Math.abs(Math.cos(ph * Math.PI * 2)) * 0.06 * run + Math.sin(s.hop * Math.PI) * 0.5 + Math.sin(s.t * 2.2) * 0.008);
      M.compose(P.set(s.x, up, s.z), Q.setFromEuler(E.set(0, v.yaw, 0)), S.setScalar(big));
      B.copy(M).multiply(L.compose(P.set(0, 0, 0), Q.setFromEuler(E.set(0.12 * run, 0.10 * sway * run, 0.20 * sway * run)), S.set(1, 1, 1)));
      g.body.setMatrixAt(i, B);
      // đầu: nửa nhịp đứng yên so với đất (lùi dần so với thân), nửa nhịp giật tới. Đứng thì thỉnh thoảng nghiêng, mổ xuống đất
      const u = (ph * 2) % 1, nod = (u < 0.6 ? 0.5 - u / 0.6 : -0.5 + (u - 0.6) / 0.4) * 0.17 * run, idle = 1 - run, c = (s.t * 0.22) % 1;
      const peck = idle * (c > 0.8 ? Math.sin(((c - 0.8) / 0.2) * Math.PI * 3) ** 2 : 0) * (1 - s.flap), look = idle * Math.sign(Math.sin(s.t * 1.1)) * Math.min(1, Math.abs(Math.sin(s.t * 1.1)) * 6) * 0.45;
      L.compose(P.set(NECK[0], NECK[1] - peck * 0.05, NECK[2] + nod), Q.setFromEuler(E.set(peck * 1.25 - 0.12 * run - 0.2 * s.flap, look * (1 - peck), 0.3 * look)), S.set(1, 1, 1));
      g.head.setMatrixAt(i, L.premultiply(B));
      L.compose(P.set(...NECK), Q.setFromEuler(E.set(0.1 * Math.sin(s.t * 7) * run, 0, 0)), S.set(1, 1, 1));
      g.scarf.setMatrixAt(i, L.premultiply(B)); g.scarf.setColorAt(i, v.tint === undefined ? FOE : TINT.setHex(v.tint).multiplyScalar(1.8));
      // cánh xếp dọc sườn; chạy thì hé ra, hoảng thì vỗ
      const open = 0.16 + 0.35 * run * (0.6 + 0.4 * Math.abs(sway)) + s.flap * (1.35 + 0.75 * Math.sin(s.beat));
      for (const k of [1, -1]) {
        L.compose(P.set(WING[0] * k, WING[1], WING[2]), Q.setFromEuler(E.set(0, 0, k > 0 ? open - 1.5 : Math.PI + 1.5 - open)), S.set(1, 1, 1));
        g.wing.setMatrixAt(i * 2 + (k > 0 ? 0 : 1), L.premultiply(B));
      }
      for (const k of [0, 1]) {
        // nửa chu kỳ chống đất bàn chân lùi đúng bằng quãng thân tiến, nửa sau co lên vung tới
        const p = (ph + k * 0.5) % 1, z = (p < 0.5 ? STEP * (1 - 4 * p) : STEP * (4 * p - 3)) * run, lift = p < 0.5 ? 0 : Math.sin((p - 0.5) * 2 * Math.PI) * 0.34 * run, air = up / big;
        const h = HIP[1] + Math.min(0.12, Math.max(0, air)) , len = Math.hypot(z, h) / HIP[1];
        L.compose(P.set(k ? -HIP[0] : HIP[0], HIP[1], HIP[2]), Q.setFromEuler(E.set(-Math.atan2(z, h), 0, 0)), S.set(1, len * (1 - lift), 1));
        g.leg.setMatrixAt(i * 2 + k, L.premultiply(M));
      }
    }
    for (const k of Object.keys(PARTS) as Part[]) { g[k].count = n * PARTS[k]; g[k].instanceMatrix.needsUpdate = true; }
    if (g.scarf.instanceColor) g.scarf.instanceColor.needsUpdate = true;
  }
  clear(): void { this.all.clear(); if (this.mesh) for (const m of Object.values(this.mesh)) m.count = 0; }
}
