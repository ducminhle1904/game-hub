// Bóng nắng hai tầng: đèn nắng của cảnh giữ một bản đồ hẹp, nét, bám theo người chơi; ra khỏi bản đồ đó thì đọc bản đồ thứ hai, rộng và thưa hơn.
// Tầng xa vẽ ké trong lượt bóng đổ của three, vài khung một lần, và chỉ tốn một lượt đọc ở điểm nằm ngoài tầng gần. Phần GLSL ở `shadow.ts` (`patchSun`).
import * as THREE from 'three';

export interface FarSunOptions {
  /** đèn nắng của cảnh, `castShadow`; game tự đặt tầm của tầng gần */ light: THREE.DirectionalLight;
  /** nửa bề rộng tầng xa, mét */ ext: number;
  /** mấy lượt bóng đổ thì vẽ lại một lần khi không có gì đổi, mặc định 8: ở xa không ai thấy bóng đi trễ vài khung */ every?: number;
}
/** Vật liệu đọc thẳng các object này. `map` tự trả về chính nó khi bị `clone()`: three chép uniform lúc tạo vật liệu, mà chép ra thì bản đồ thật không bao giờ tới tay shader. */
const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
depth.name = 'bóng nắng xa'; depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.clone = () => depth;
export const FAR_SUN = { map: depth, /** toạ độ trong bản đồ gần -> trong bản đồ xa. Đi từ toạ độ đó chứ không từ chỗ đứng trong thế giới: game uốn cong mặt đất lúc vẽ (Đường Về) mà bóng vẫn đúng chỗ. Mảng trần vì lý do như trên */ matrix: new Float32Array(16), /** x: 1 = đang bật, y: 1 / cạnh bản đồ, z: phần độ sâu chừa ra để mặt khỏi tự che */ on: { x: 0, y: 1, z: 0, w: 0 } };

/** Tâm mới của bản đồ, khoá theo ô bóng trên mặt phẳng vuông góc với nắng để mép bóng không bò khi người chơi đi. `sun`: hướng tới mặt trời, dài 1. */
export function snapTo(at: THREE.Vector3, sun: THREE.Vector3, texel: number, out: THREE.Vector3): THREE.Vector3 {
  // nắng đứng bóng thì lấy trục khác, không thì tích có hướng bằng 0
  R.set(0, 1, 0).cross(sun); if (R.lengthSq() < 1e-6) R.set(1, 0, 0); R.normalize(); Up.copy(sun).cross(R);
  return out.set(0, 0, 0).addScaledVector(R, Math.round(at.dot(R) / texel) * texel).addScaledVector(Up, Math.round(at.dot(Up) / texel) * texel).addScaledVector(sun, at.dot(sun));
}
const R = new THREE.Vector3(), Up = new THREE.Vector3();

/** Vẽ ké trong lượt bóng đổ của three: lúc đó nó đang cầm đủ trạng thái, và đèn thêm vào không lọt vào bộ đèn của vật liệu. Đổi mức thì có lúc hai bộ hậu kỳ cùng sống, nên móc một lần rồi giữ danh sách. */
export interface Rider { readonly scene: THREE.Scene; /** đèn cần vẽ bản đồ trong lượt này */ due(): THREE.Light[]; /** vừa vẽ xong, ma trận của mọi đèn đã mới */ drawn?(): void }
const hooked = new WeakMap<THREE.WebGLRenderer, Set<Rider>>();
export function riders(r: THREE.WebGLRenderer): Set<Rider> {
  let all = hooked.get(r);
  if (all) return all;
  hooked.set(r, (all = new Set()));
  const map = r.shadowMap, base = map.render, live = all;
  map.render = (lights, scene, camera) => {
    // three bỏ qua lượt này thì đừng hỏi ai, kẻo họ tưởng đã vẽ
    const skip = !map.enabled || (!map.autoUpdate && !map.needsUpdate), more = skip ? [] : [...live].filter((m) => m.scene === scene).flatMap((m) => m.due());
    base.call(map, more.length ? [...lights, ...more] : lights, scene, camera);
    if (!skip) for (const m of live) if (m.scene === scene) m.drawn?.();
  };
  return all;
}

/** đèn tầng xa của một đèn nắng, khi đang có bản đồ: vệt nắng dài hơn tầng gần nên phải dò ở đó */
export const farOf = (light: THREE.DirectionalLight): THREE.DirectionalLight | null => (FAR_SUN.on.x ? pairs.get(light) ?? null : null);
const pairs = new WeakMap<THREE.DirectionalLight, THREE.DirectionalLight>();

export class FarSun implements Rider {
  readonly scene: THREE.Scene; /** đèn của tầng xa, không nằm trong cảnh */ readonly far = new THREE.DirectionalLight();
  private o: FarSunOptions; private all: Set<Rider>; private r: THREE.WebGLRenderer; private size = 0; private wait = 0;
  private sun = new THREE.Vector3(0, 1, 0); private at = new THREE.Vector3(1e9, 0, 0); private v = new THREE.Vector3(); private w = new THREE.Vector3(); private m = new THREE.Matrix4();
  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, o: FarSunOptions) {
    this.r = r; this.scene = scene; this.o = o; this.all = riders(r); this.all.add(this); this.far.castShadow = true; pairs.set(o.light, this.far);
  }
  /** Cạnh bản đồ của mức đang chạy, 0 = tắt tầng xa. Gọi cả khi vừa được trả lại context. */
  resize(size: number): void {
    const { shadow } = this.far, { ext } = this.o, c = shadow.camera;
    shadow.map?.dispose(); shadow.map = null; this.size = size; this.at.x = 1e9; FAR_SUN.on.x = 0;
    // tắt tầng xa, hay nắng chưa bật (trong nhà), thì vẫn phải có một bản đồ: shader đã khai chỗ đọc bóng mà chỗ đó trống là GPU bỏ cả lệnh vẽ, mất mọi vật ăn đèn
    const side = size || 1; depth.dispose(); depth.image.width = depth.image.height = side;
    shadow.mapSize.set(side, side); const rt = new THREE.WebGLRenderTarget(side, side, { depthTexture: depth }); shadow.map = rt; this.r.initRenderTarget(rt);
    if (!size) return;
    c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = ext * 4; c.updateProjectionMatrix();
    FAR_SUN.on.y = 1 / size; FAR_SUN.on.z = Math.max(0.12, (ext * 4) / size) / (c.far - c.near);
  }
  due(): THREE.Light[] {
    const { o, far, sun, at, v, w, size } = this, { light } = o;
    if (!size || !light.castShadow || !light.visible || light.intensity <= 0) { FAR_SUN.on.x = 0; this.at.x = 1e9; return []; }
    light.updateWorldMatrix(true, false); light.target.updateWorldMatrix(true, false);
    w.setFromMatrixPosition(light.target.matrixWorld); v.setFromMatrixPosition(light.matrixWorld).sub(w).normalize();
    // nắng xoay hay người đi xa thì vẽ ngay; còn lại theo nhịp
    if (v.angleTo(sun) < 0.002 && w.distanceTo(at) < o.ext * 0.08 && this.wait-- > 0) return [];
    this.wait = (o.every ?? 8) - 1; sun.copy(v); at.copy(w);
    snapTo(w, sun, (o.ext * 2) / size, far.target.position); far.position.copy(far.target.position).addScaledVector(sun, o.ext * 2);
    far.updateMatrixWorld(); far.target.updateMatrixWorld(); FAR_SUN.on.x = 1;
    return [far];
  }
  drawn(): void { if (FAR_SUN.on.x) this.m.copy(this.o.light.shadow.matrix).invert().premultiply(this.far.shadow.matrix).toArray(FAR_SUN.matrix); }
  dispose(): void { this.all.delete(this); this.far.shadow.map?.dispose(); this.far.shadow.map = null; FAR_SUN.on.x = 0; }
}
