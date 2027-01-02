// Bóng thật của vài ngọn đèn điểm đáng kể nhất: mỗi ngọn một bản đồ độ sâu nhìn thẳng từ trên xuống, bước bóng khuất (`AO` ở shaders.ts) dò vào đó.
// Nhìn từ trên thì mỗi ô bản đồ phủ sàn đều nhau, nên một ảnh là đủ chứ không phải sáu mặt như bóng đèn điểm của three. Vật liệu không đổi gì, không dịch lại shader.
import * as THREE from 'three';

/** mặt cắt gần, xa của bản đồ (mét): vật sát ngọn lửa (tay đuốc, lòng chậu than) không đổ bóng */ export const MAP_NEAR = 0.5, MAP_FAR = 16;
/** nửa góc nhìn: treo cao 4 m thì phủ sàn rộng chừng 10 m quanh chân đèn */ const SPREAD = 1.19; export const MAP_TAN = Math.tan(SPREAD);
/** giây để bóng hiện ra hay tan đi khi đèn được chọn hay bị bỏ */ const FADE = 0.3;
/** đèn đang giữ chỗ được cộng điểm chừng này lần, để khỏi đổi qua đổi lại */ const HOLD = 1.5;

export interface LampMapOptions {
  /** mấy ngọn có bóng thật, tối đa 3 */ count: number; /** cạnh bản đồ, điểm ảnh */ size: number;
  /** treo mắt nhìn của bản đồ cao ít nhất chừng này: đuốc thấp đổ bóng dài quá thì rối sân. `light.userData.shade = [x, z]` dời nó ra khỏi mái che ngay trên đèn */ height: number;
}
export interface MapSlot { /** đèn đang giữ chỗ */ lamp: THREE.PointLight | null; /** độ rõ 0..1 */ k: number; spot: THREE.SpotLight; /** chỗ đèn đứng ở khung trước */ at: THREE.Vector3; wanted: boolean }

/** Chọn đèn cho từng chỗ: đèn đang giữ chỗ mà còn trong nhóm đầu thì giữ nguyên, hết thì mờ đi rồi mới nhường. Thuần, để test được. */
export function assign<T>(held: readonly (T | null)[], rank: readonly { lamp: T; k: number }[], hold = HOLD): { keep: boolean[]; wait: T[] } {
  const score = (o: { lamp: T; k: number }) => o.k * (held.includes(o.lamp) ? hold : 1), top = [...rank].filter((o) => o.k > 0).sort((a, b) => score(b) - score(a)).slice(0, held.length).map((o) => o.lamp);
  return { keep: held.map((h) => h !== null && top.includes(h)), wait: top.filter((l) => !held.includes(l)) };
}

/** Vẽ ké trong lượt bóng đổ của three: lúc đó nó đang cầm đủ trạng thái, và đèn này không lọt vào bộ đèn của vật liệu. Đổi mức thì có lúc hai bộ hậu kỳ cùng sống, nên móc một lần rồi giữ danh sách. */
const hooked = new WeakMap<THREE.WebGLRenderer, Set<LampMaps>>();
function hook(r: THREE.WebGLRenderer): Set<LampMaps> {
  let all = hooked.get(r);
  if (all) return all;
  hooked.set(r, (all = new Set()));
  const map = r.shadowMap, base = map.render, live = all;
  map.render = (lights, scene, camera) => {
    const more: THREE.Light[] = [];
    for (const m of live) if (m.scene === scene) for (const s of m.slots) if (s.lamp) more.push(s.spot);
    base.call(map, more.length ? [...lights, ...more] : lights, scene, camera);
  };
  return all;
}

export class LampMaps {
  readonly slots: MapSlot[]; private o: LampMapOptions; private all: Set<LampMaps>; readonly scene: THREE.Scene; private v = new THREE.Vector3(); private f = new THREE.Vector3();
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, o: LampMapOptions) {
    this.o = o; this.scene = scene; this.all = hook(r); this.all.add(this);
    this.slots = Array.from({ length: Math.min(3, o.count) }, () => {
      const spot = new THREE.SpotLight(0, 0, MAP_FAR, SPREAD), { shadow } = spot, depth = new THREE.DepthTexture(o.size, o.size, THREE.UnsignedIntType);
      // dựng sẵn bản đồ không có phép so: shader tự đọc độ sâu để biết vật che cao bao nhiêu
      depth.minFilter = depth.magFilter = THREE.NearestFilter; depth.compareFunction = null; depth.name = 'bóng đuốc';
      shadow.mapSize.set(o.size, o.size); shadow.map = new THREE.WebGLRenderTarget(o.size, o.size, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      shadow.camera.near = MAP_NEAR; spot.castShadow = true;
      return { lamp: null, k: 0, spot, at: new THREE.Vector3(), wanted: false };
    });
  }
  /** Gọi trước khi vẽ cảnh: bám theo đèn, tăng giảm độ rõ. */
  aim(dt: number): void {
    const { v, o } = this;
    for (const s of this.slots) {
      const l = s.lamp;
      if (!l) continue;
      l.updateWorldMatrix(true, false); v.setFromMatrixPosition(l.matrixWorld);
      // đèn của bể vừa chuyển sang ngọn khác: coi như mới
      if (v.distanceToSquared(s.at) > 1) s.k = 0;
      s.at.copy(v); s.k = s.wanted ? Math.min(1, s.k + dt / FADE) : s.k - dt / FADE;
      if (s.k <= 0 && !s.wanted) { s.lamp = null; s.k = 0; continue; }
      const off = l.userData.shade as readonly [number, number] | undefined;
      s.spot.position.set(v.x + (off?.[0] ?? 0), Math.max(v.y, o.height), v.z + (off?.[1] ?? 0)); s.spot.target.position.copy(s.spot.position).y -= 1;
      s.spot.updateMatrixWorld(); s.spot.target.updateMatrixWorld();
    }
  }
  /** Gọi khi đã biết đèn nào đang sáng: chọn đèn cho khung sau. Đáng kể = sáng và gần chỗ camera đang nhìn xuống sàn. */
  pick(lamps: readonly THREE.PointLight[], camera: THREE.Camera): void {
    const { f, v, slots } = this, e = camera.matrixWorld.elements, t = e[9] > 0.05 ? Math.min(60, e[13] / e[9]) : 12;
    f.set(e[12] - e[8] * t, e[13] - e[9] * t, e[14] - e[10] * t);
    const rank = lamps.filter((l) => l.intensity > 0 && l.visible).map((lamp) => ({ lamp, k: lamp.intensity * Math.max(lamp.color.r, lamp.color.g, lamp.color.b) / (1 + v.setFromMatrixPosition(lamp.matrixWorld).distanceToSquared(f) * 0.12) }));
    const { keep, wait } = assign(slots.map((s) => s.lamp), rank);
    slots.forEach((s, i) => { s.wanted = keep[i]; if (!s.lamp && wait.length) { s.lamp = wait.shift()!; s.k = 0; s.at.setFromMatrixPosition(s.lamp.matrixWorld); s.wanted = true; } });
  }
  dispose(): void {
    this.all.delete(this);
    for (const s of this.slots) { s.spot.shadow.map?.depthTexture?.dispose(); s.spot.shadow.map?.dispose(); s.spot.shadow.map = null; s.lamp = null; }
  }
}
