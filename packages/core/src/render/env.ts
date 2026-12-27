// Ánh sáng môi trường dựng từ màu trời của từng cảnh (không tải file) và bù độ tươi cho vật liệu.
import * as THREE from 'three';

export interface SkyLight {
  sky: THREE.ColorRepresentation; horizon: THREE.ColorRepresentation; ground: THREE.ColorRepresentation;
  sunColor: THREE.ColorRepresentation; sunDir: readonly [number, number, number];
}
export interface EnvMap { /** đổi sau khi mất context: đọc lại mỗi lần cần, đừng chép ra */ readonly texture: THREE.Texture; dispose(): void }

export interface SkyProbe {
  /** dựng lại PMREM theo màu trời mới; texture trả về lần trước bị huỷ */
  update(o: SkyLight): THREE.Texture;
  /** kết quả lần dựng cuối */ readonly texture: THREE.Texture | null;
  /** trả generator và cảnh trời, giữ texture cuối */
  release(): void;
  dispose(): void;
}

/**
 * PMREM từ quả cầu tô chuyển màu, có một quầng sáng phía nắng để mép bo bắt sáng.
 * Giữ generator và shader giữa các lần dựng: trời đổi ngay lúc chơi mà biên dịch lại thì khựng khoảng 40 ms.
 */
export function skyProbe(renderer: THREE.WebGLRenderer): SkyProbe {
  const u = { sky: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, ground: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3() } };
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: u,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 sky, horizon, ground, sun, dir;
void main(){ vec3 d = normalize(p); vec3 c = mix(horizon, sky, smoothstep(0., .7, d.y)); c = mix(c, ground, smoothstep(0., -.25, d.y));
  c += sun * 2. * smoothstep(.8, .98, dot(d, dir)); gl_FragColor = vec4(c, 1.); }`,
  });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(geo, mat));
  const gen = new THREE.PMREMGenerator(renderer);
  let rt: THREE.WebGLRenderTarget | null = null;
  const release = () => { gen.dispose(); geo.dispose(); mat.dispose(); };
  return {
    update(o) {
      u.sky.value.set(o.sky); u.horizon.value.set(o.horizon); u.ground.value.set(o.ground); u.sun.value.set(o.sunColor); u.dir.value.set(...o.sunDir).normalize();
      const old = rt; rt = gen.fromScene(scene, 0.03); old?.dispose();
      return rt.texture;
    },
    get texture() { return rt?.texture ?? null; },
    release,
    dispose() { release(); rt?.dispose(); rt = null; },
  };
}

/** Dựng một lần. Gán vào `scene.environment` hoặc `material.envMap`; đổi cảnh thì `dispose()` bản cũ. */
export function createEnvMap(renderer: THREE.WebGLRenderer, o: SkyLight): EnvMap {
  const build = () => { const p = skyProbe(renderer); p.update(o); p.release(); return p; };
  let probe = build();
  const all = made.get(renderer) ?? new Set();
  made.set(renderer, all);
  const redo = () => { probe.dispose(); probe = build(); };
  const env: EnvMap = { get texture() { return probe.texture!; }, dispose() { all.delete(entry); probe.dispose(); } }, entry = { env, redo };
  all.add(entry);
  return env;
}
/** các ánh sáng trời đang dùng của từng renderer */
const made = new WeakMap<THREE.WebGLRenderer, Set<{ env: EnvMap; redo(): void }>>();
/** Mất context là mất nội dung PMREM, three không tự vẽ lại được: dựng lại mọi `createEnvMap` còn dùng. `pipeline.ts` gọi. */
export function rebuildEnvMaps(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  for (const { env, redo } of made.get(renderer) ?? []) {
    const used = scene.environment === env.texture;
    redo();
    if (used) scene.environment = env.texture;
  }
}

/**
 * Kéo màu ra xa xám trước bước tone, bù phần bạc đi do ánh sáng môi trường.
 * Bọc ngoài `onBeforeCompile` sẵn có: gọi SAU khi đã vá xong; `clone()` không chép hook nên bản sao phải tự chép hoặc gọi lại.
 */
export function vivid<M extends THREE.Material>(m: M, amount = 1.22): M {
  const patch = m.onBeforeCompile;
  // khoá mặc định là mã nguồn của onBeforeCompile: phải lấy của hàm gốc, không thì mọi vật liệu đã bọc trùng khoá
  const key = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? patch.toString() : m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    patch.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight = max(vec3(0.), mix(vec3(dot(outgoingLight, vec3(.3, .59, .11))), outgoingLight, ${amount.toFixed(3)}));
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|vivid${amount}`;
  return m;
}
