// Ánh sáng môi trường dựng từ màu trời của từng cảnh (không tải file) và bù độ tươi cho vật liệu.
import * as THREE from 'three';
import { damp } from '../math.ts';
import { Shader, rawTexture, takeOver } from './gl.ts';

export interface SkyLight {
  sky: THREE.ColorRepresentation; horizon: THREE.ColorRepresentation; ground: THREE.ColorRepresentation;
  sunColor: THREE.ColorRepresentation; sunDir: readonly [number, number, number];
}
export interface EnvMap { /** đổi sau khi mất context: đọc lại mỗi lần cần, đừng chép ra */ readonly texture: THREE.Texture; dispose(): void }

export interface SkyProbe {
  /** vẽ lại theo màu trời mới, vào đúng texture cũ */ update(o: SkyLight): THREE.Texture;
  /** kết quả lần dựng cuối */ readonly texture: THREE.Texture | null;
  dispose(): void;
}

/** cạnh mỗi mặt, số bậc nhỏ dần tới 8 điểm ảnh: trời chỉ là chuyển màu mượt nên không cần lớn */ const SIZE = 64, LODS = 4;
/** trục phải, trục xuống, hướng nhìn của sáu mặt theo quy ước WebGL */
const FACES = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]] as const;
/** Trời chuyển màu theo độ cao, có một quầng sáng phía nắng để mép bo bắt sáng; mỗi hướng lấy trung bình theo thuỳ GGX của độ nhám. */
const SKY = `uniform vec3 uSky, uHorizon, uGround, uSun, uDir, uX, uY, uZ; uniform float uRough; out vec4 o;
vec3 sky(vec3 d) {
  vec3 c = mix(uHorizon, uSky, smoothstep(0., .7, d.y));
  return mix(uGround, c, smoothstep(-.25, 0., d.y)) + uSun * 2. * smoothstep(.8, .98, dot(d, uDir));
}
void main() {
  vec2 p = uv * 2. - 1.; vec3 n = normalize(uZ + p.x * uX + p.y * uY);
  if (uRough < .001) { o = vec4(sky(n), 1.); return; }
  float a = uRough * uRough, a2 = a * a, w = 0.; vec3 t = normalize(cross(abs(n.z) < .999 ? vec3(0, 0, 1) : vec3(1, 0, 0), n)), b = cross(n, t), sum = vec3(0);
  for (int i = 0; i < 96; i++) {
    float x = (float(i) + .5) / 96., q = 1. / (1. - x + a2 * x), k = (1. - x - a2 * x) * q, r = float(i) * 2.39996323;
    if (k > 0.) { sum += sky(n * k + (t * cos(r) + b * sin(r)) * 2. * a * sqrt(x * (1. - x)) * q) * k; w += k; }
  }
  o = vec4(sum / w, 1.);
}`;

/** Dịch sẵn từ lúc tạo renderer: tới khi cảnh cần thì không phải chờ. */
export const warmSky = (renderer: THREE.WebGLRenderer): Shader => new Shader(renderer.getContext() as WebGL2RenderingContext, 'sky', SKY);
/**
 * Ánh sáng trời đã lọc sẵn theo độ nhám, thay cho `PMREMGenerator` của three: trời là một công thức nên tính thẳng ra từng bậc, một shader, vài chục nghìn điểm ảnh.
 * Bản của three tô ảnh 256 điểm rồi lọc từ ảnh đó: bốn shader, hơn năm chục triệu lượt đọc mỗi lần trời đổi.
 */
export function skyProbe(renderer: THREE.WebGLRenderer): SkyProbe {
  const gl = renderer.getContext() as WebGL2RenderingContext, sh = warmSky(renderer), c = new THREE.Color(), v = new THREE.Vector3();
  let rt: THREE.WebGLCubeRenderTarget | null = null, fbo: WebGLFramebuffer | null = null, vao: WebGLVertexArrayObject | null = null;
  const free = () => { rt?.dispose(); gl.deleteFramebuffer(fbo); gl.deleteVertexArray(vao); rt = null; };
  return {
    update(o) {
      if (!rt) {
        rt = new THREE.WebGLCubeRenderTarget(SIZE, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
        for (let i = 0; i < LODS; i++) rt.texture.mipmaps!.push({ width: SIZE >> i, height: SIZE >> i } as never);
        Object.assign(rt.texture, { isPMREMTexture: true }); // three đọc số bậc từ `mipmaps`, và không tự lọc lại
        renderer.initRenderTarget(rt); fbo = gl.createFramebuffer(); vao = gl.createVertexArray();
      }
      const was = renderer.getRenderTarget(), tex = rawTexture(renderer, rt.texture);
      takeOver(gl, vao); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      sh.use().set('uSky', c.set(o.sky)).set('uHorizon', c.set(o.horizon)).set('uGround', c.set(o.ground)).set('uSun', c.set(o.sunColor)).set('uDir', v.set(...o.sunDir).normalize());
      for (let lod = 0; lod < LODS; lod++) {
        gl.viewport(0, 0, SIZE >> lod, SIZE >> lod); sh.num('uRough', 1 - Math.sqrt(1 - lod / (LODS - 1))); // nghịch đảo của `roughnessToMip` trong three
        FACES.forEach((f, i) => {
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, tex, lod);
          sh.num('uX', f[0], f[1], f[2]).num('uY', f[3], f[4], f[5]).num('uZ', f[6], f[7], f[8]); gl.drawArrays(gl.TRIANGLES, 0, 3);
        });
      }
      renderer.resetState(); renderer.setRenderTarget(was);
      return rt.texture;
    },
    get texture() { return rt?.texture ?? null; },
    dispose: free,
  };
}

/** Dựng một lần. Gán vào `scene.environment` hoặc `material.envMap`; đổi cảnh thì `dispose()` bản cũ. */
export function createEnvMap(renderer: THREE.WebGLRenderer, o: SkyLight): EnvMap {
  const build = () => { const p = skyProbe(renderer); p.update(o); return p; };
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

/** Trời nằm giữa hai trời: `k` = 0 là `a`, 1 là `b`. Hướng nắng đi theo đường ngắn nhất, hai hướng ngược hẳn nhau thì giữ của bên gần hơn. */
export function mixSky(a: SkyLight, b: SkyLight, k: number): SkyLight {
  const c = (x: THREE.ColorRepresentation, y: THREE.ColorRepresentation) => new THREE.Color(x).lerp(new THREE.Color(y), k), d = new THREE.Vector3(...a.sunDir).normalize().lerp(new THREE.Vector3(...b.sunDir).normalize(), k);
  if (d.lengthSq() < 1e-4) d.set(...(k < 0.5 ? a : b).sunDir);
  return { sky: c(a.sky, b.sky), horizon: c(a.horizon, b.horizon), ground: c(a.ground, b.ground), sunColor: c(a.sunColor, b.sunColor), sunDir: d.normalize().toArray() };
}
/** số nấc giữa hai trời: dựng lại ánh sáng trời là vẽ lại 24 mặt nhỏ, mà lệch dưới một nấc thì mắt không thấy */ const SHADES = 24;
/**
 * Ánh sáng môi trường của chỗ người chơi đang đứng, chuyển êm giữa hai vùng (ngoài trời và trong nhà, hang, tầng đã đổi trời).
 * Ghi vào đúng một texture nên không vật liệu nào phải dịch lại. `k` là chỗ đang đứng giữa hai vùng lúc này: nhân cường độ của game theo nó để màu và độ sáng đi cùng nhau.
 */
export class SkyBlend {
  /** 0 = vùng đầu, 1 = vùng sau */ k = 0;
  private probe: SkyProbe; private sec: number; private at = ''; private fresh = true;
  constructor(probe: SkyProbe, /** giây để đi chừng hai phần ba quãng */ sec = 0.6) { this.probe = probe; this.sec = sec; }
  /** Mỗi khung. `key`: đổi khi chính hai trời đổi (giờ, thời tiết, map). `snap`: sang cảnh khác, đừng chuyển dần. Trả texture để gán vào `scene.environment`. */
  update(a: SkyLight, b: SkyLight, want: number, dt: number, key = '', snap = false): THREE.Texture {
    this.k = this.fresh || snap ? want : this.k + (want - this.k) * damp(1 / this.sec, dt); this.fresh = false;
    if (Math.abs(want - this.k) < 0.5 / SHADES) this.k = want;
    const step = Math.round(this.k * SHADES), at = `${key}|${step}`;
    if (at !== this.at || !this.probe.texture) { this.at = at; this.probe.update(mixSky(a, b, step / SHADES)); }
    return this.probe.texture!;
  }
  /** mất context: bản đang giữ trống rỗng, lần `update` tới dựng lại từ đầu */
  reset(): void { this.probe.dispose(); this.at = ''; }
  dispose(): void { this.probe.dispose(); }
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
