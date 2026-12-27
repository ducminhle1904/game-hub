// Đồ chung cho cảnh trong tàu và phim: nạp GLB thành hình gộp, vật liệu ngoài không gian (tự chiếu sáng, không uốn, không sương), sao và hành tinh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadGltf } from '@hub/core/assets/gltf.ts';
import { rng } from '@hub/core/math.ts';
import { bake, block } from './materials.ts';

/** hình theo tên node; at: gốc của vật rời (translation trong file), thiếu thì gốc tàu */
export type Parts = ((name: string) => THREE.BufferGeometry) & { at(name: string): THREE.Vector3 };

/** Nạp một GLB, trả hàm lấy hình theo tên node (toạ độ thật); thiếu file hay node thì khối thay thế. */
export async function loadParts(file: string): Promise<Parts> {
  const gltf = await loadGltf(`/models/homebound/${file}.glb`).catch(() => null);
  const find = (name: string) => gltf?.scene.getObjectByName(name);
  return Object.assign((name: string) => {
    const node = find(name);
    return node ? mergeGeometries(bake(node))! : block(0.6, 0.6, 0xc8bfae);
  }, { at: (name: string) => find(name)?.position.clone() ?? new THREE.Vector3() });
}

/** nắng giả cố định cho vật ngoài không gian: không phụ thuộc đèn của cảnh nên đổi cảnh không biên dịch lại */
export function spaceLit(boost = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexColors: true, side: THREE.DoubleSide, uniforms: { boost: { value: boost } },
    vertexShader: 'varying vec3 vC, vN, vV; void main(){ vC = color; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float boost; varying vec3 vC, vN, vV;
void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.); float k = smoothstep(-.2, .8, dot(n, normalize(vec3(.6, .55, .35))));
  float rim = pow(1. - max(0., dot(n, normalize(vV))), 3.);
  gl_FragColor = vec4(vC * mix(vec3(.2, .2, .42), vec3(1.2, 1.05, .92), k) * boost + vec3(.3, .45, .8) * rim * .25, 1.); }`,
  });
}

/** sao: chấm cố định trong vỏ bán kính r, trôi ngang theo uT */
export function stars(n: number, r: number, seed: number): { points: THREE.Points; t: { value: number } } {
  const rand = rng(seed), P = new Float32Array(n * 3), S = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, y = rand() * 2 - 1, q = Math.sqrt(1 - y * y);
    P.set([Math.cos(a) * q * r, y * r, Math.sin(a) * q * r], i * 3); S[i] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(S, 1));
  const t = { value: 0 };
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uT: t }, transparent: true, depthWrite: false,
    vertexShader: `attribute float s; uniform float uT; varying float vS;
void main(){ vS = s; float a = uT * .006; vec3 p = position; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = 1.5 + 3. * s * s * s; }`,
    fragmentShader: 'varying float vS; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(.7, .8, 1.), vec3(1., .86, .66), step(.8, vS)) * (.5 + vS), smoothstep(1., .2, d)); }',
  }));
  points.frustumCulled = false;
  return { points, t };
}

/** hành tinh: dải màu loang, ngày đêm, viền khí quyển; ring = màu vành */
export function planet(a: number, b: number, air: number, ring?: number): THREE.Group {
  const g = new THREE.Group(), C = (h: number) => ({ value: new THREE.Color(h) });
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
    uniforms: { a: C(a), b: C(b), air: C(air) },
    vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 a, b, air; varying vec3 vP, vN, vV;
void main(){ vec3 p = vP * 3.; float n = sin(p.x * 1.7 + sin(p.y * 2.3)) * sin(p.z * 1.9 + sin(p.x * 3.1)) + .5 * sin(p.y * 6. + sin(p.z * 5.) * 2.);
  vec3 c = mix(a, b, smoothstep(-.15, .25, n)); c = mix(c, vec3(1.), smoothstep(.55, .9, sin(p.y * 4. + sin(p.x * 4. + p.z * 3.) * 2.)) * .35);
  float k = smoothstep(-.25, .7, dot(normalize(vN), normalize(vec3(.6, .55, .35)))), rim = pow(1. - max(0., dot(normalize(vN), normalize(vV))), 2.5);
  gl_FragColor = vec4(c * mix(.1, 1.1, k) + air * rim * (.25 + k), 1.); }`,
  })));
  // quầng khí quyển ngoài mép
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.07, 48, 32), new THREE.ShaderMaterial({
    uniforms: { air: C(air) }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform vec3 air; varying vec3 vN, vV; void main(){ float d = -dot(normalize(vN), normalize(vV)); gl_FragColor = vec4(air * pow(clamp(d * 2.8, 0., 1.), 2.), 1.); }',
  })));
  if (ring !== undefined) {
    const r = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.1, 96), new THREE.ShaderMaterial({
      uniforms: { c: C(ring) }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 c; varying vec2 vP; void main(){ float r = length(vP); float a = (.55 + .45 * sin(r * 38.)) * smoothstep(1.35, 1.45, r) * smoothstep(2.1, 1.95, r); gl_FragColor = vec4(c * (.8 + .3 * sin(r * 17.)), a * .85); }',
    }));
    r.rotation.set(-Math.PI / 2 + 0.38, 0.22, 0);
    g.add(r);
  }
  return g;
}

/** dời và thu hồi mọi hình, vật liệu dưới một nhóm */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    for (const x of [m.material ?? []].flat()) x.dispose();
  });
  root.clear();
}
