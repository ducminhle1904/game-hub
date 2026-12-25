// Ánh sáng môi trường dựng từ màu trời của từng cảnh (không tải file) và bù độ tươi cho vật liệu.
import * as THREE from 'three';

export interface SkyLight {
  sky: THREE.ColorRepresentation; horizon: THREE.ColorRepresentation; ground: THREE.ColorRepresentation;
  sunColor: THREE.ColorRepresentation; sunDir: readonly [number, number, number];
}
export interface EnvMap { texture: THREE.Texture; dispose(): void }

/**
 * PMREM từ quả cầu tô chuyển màu, có một quầng sáng phía nắng để mép bo bắt sáng.
 * Gán vào `scene.environment` hoặc `material.envMap`; đổi cảnh thì `dispose()` bản cũ.
 */
export function createEnvMap(renderer: THREE.WebGLRenderer, o: SkyLight): EnvMap {
  const geo = new THREE.SphereGeometry(10, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      sky: { value: new THREE.Color(o.sky) }, horizon: { value: new THREE.Color(o.horizon) }, ground: { value: new THREE.Color(o.ground) },
      sun: { value: new THREE.Color(o.sunColor) }, dir: { value: new THREE.Vector3(...o.sunDir).normalize() },
    },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 sky, horizon, ground, sun, dir;
void main(){ vec3 d = normalize(p); vec3 c = mix(horizon, sky, smoothstep(0., .7, d.y)); c = mix(c, ground, smoothstep(0., -.25, d.y));
  c += sun * 2. * smoothstep(.8, .98, dot(d, dir)); gl_FragColor = vec4(c, 1.); }`,
  });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(geo, mat));
  const gen = new THREE.PMREMGenerator(renderer), rt = gen.fromScene(scene, 0.03);
  gen.dispose(); geo.dispose(); mat.dispose();
  return { texture: rt.texture, dispose: () => rt.dispose() };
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
