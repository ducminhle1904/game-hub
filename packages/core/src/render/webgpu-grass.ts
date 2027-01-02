// Cỏ của bản WebGPU: compute shader lo cả gió lẫn việc bỏ khóm ngoài khung hình, rồi tự ghi số khóm phải vẽ vào lệnh vẽ gián tiếp. CPU không đụng tới khóm nào sau lúc rải.
// Rải và hình khóm lấy từ grass.ts nên mọc đúng chỗ như bản WebGL2. Khác ở gió: mỗi khóm là một lò xo, luồng gió qua rồi còn đung đưa. Chỉ nạp cùng `webgpu-pipeline.ts`.
import * as THREE from 'three/webgpu';
import { Fn, If, atomicAdd, atomicStore, attribute, cos, dot, float, fract, instanceIndex, instancedArray, mix, normalize, sin, smoothstep, storage, uint, uniform, uniformArray, varying, vec2, vec3, vec4, cameraViewMatrix, positionGeometry } from 'three/tsl';
import { scatter, type GrassOptions } from './grass.ts';
import { glsl, veil } from './webgpu-material.ts';

/** độ cứng, độ hãm của lò xo: lắc chừng 0,9 giây một nhịp, tắt sau vài nhịp */ const STIFF = 48, DRAG = 5;

export class GpuGrass {
  readonly mesh: THREE.Mesh; readonly count: number; private r: THREE.WebGPURenderer; private wind; private reset; private args: THREE.IndirectStorageBufferAttribute; private planes = Array.from({ length: 6 }, () => new THREE.Vector4()); private u = { t: uniform(0), dt: uniform(0), share: uniform(1) }; private all; private f = new THREE.Frustum(); private m = new THREE.Matrix4(); private lean;
  constructor(r: THREE.WebGPURenderer, o: GrassOptions) {
    const { place, look, count, tuft } = scatter(o), n = Math.max(1, count); this.r = r; this.count = count;
    const P = instancedArray(count ? place : new Float32Array(4), 'vec4'), L = instancedArray(count ? look : new Float32Array(4), 'vec4'), lean = (this.lean = instancedArray(n, 'vec4')), seen = instancedArray(n, 'uint'), { t, dt, share } = this.u;
    this.args = new THREE.IndirectStorageBufferAttribute(new Uint32Array([tuft.tip.length, 0, 0, 0]), 1); const args = storage(this.args, 'uint', 4).toAtomic(), planes = uniformArray(this.planes as never, 'vec4'); this.all = planes;
    this.reset = Fn(() => { atomicStore(args.element(uint(1)), uint(0)); })().compute(1);
    const tall = o.height * 1.6;
    this.wind = Fn(() => {
      const p = P.element(instanceIndex), s = lean.element(instanceIndex), g = smoothstep(0.2, 1, sin(dot(p.xz, vec2(0.31, 0.19)).sub(t.mul(1.1))).mul(0.6).add(sin(dot(p.xz, vec2(-0.17, 0.27)).add(t.mul(0.5))).mul(0.5)));
      const to = vec2(sin(t.mul(1.9).add(p.x.mul(1.3)).add(p.z)), cos(t.mul(1.6).add(p.z.mul(1.1)))).mul(0.14).add(vec2(0.8, 0.5).mul(g).mul(0.5));
      // giải ngầm: bước dài mấy cũng không nổ
      const v = s.zw.add(to.sub(s.xy).mul(dt).mul(STIFF)).div(float(1).add(dt.mul(DRAG)).add(dt.mul(dt).mul(STIFF))).toVar(); s.assign(vec4(s.xy.add(v.mul(dt)), v));
      const ok = float(instanceIndex).lessThan(share.mul(count)).toVar();
      for (let i = 0; i < 6; i++) { const q = planes.element(i) as unknown as THREE.Node<'vec4'>; ok.assign(ok.and(dot(q.xyz, p.xyz).add(q.w).greaterThan(-tall))); }
      If(ok, () => { seen.element(atomicAdd(args.element(uint(1)), uint(1))).assign(instanceIndex); });
    })().compute(n);

    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tuft.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(tuft.tip.flatMap(() => [0, 1, 0]), 3)); g.setAttribute('aTip', new THREE.Float32BufferAttribute(tuft.tip, 1)); g.instanceCount = n; g.setIndirect(this.args);
    const mat = veil(new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide, transparent: true, depthWrite: false })), id = seen.element(instanceIndex), p = P.element(id), l = L.element(id), w = lean.element(id), tip = attribute('aTip', 'float');
    mat.positionNode = Fn(() => { const c = cos(p.w), s = sin(p.w), q = positionGeometry, v = vec3(c.mul(q.x).sub(s.mul(q.z)), q.y, s.mul(q.x).add(c.mul(q.z))).mul(l.w).toVar(); v.xz.addAssign(w.xy.mul(tip).mul(q.y)); return v.add(p.xyz); })() as never;
    const root = varying(p.xyz), base = varying(l.rgb), lit = varying(vec4(tip, fract(p.w.mul(5.3)), dot(w.xy, vec2(0.85, 0.53)), 0));
    const soil = o.look ? (glsl({ pars: o.look.pars, body: `vec4 diffuseColor = vec4(inC, 1.); { ${o.look.color} } outC = diffuseColor.rgb;`, out: ['outC', 'vec3'], take: { vWp: { type: 'vec3', node: root as never }, inC: { type: 'vec3', node: base as never } } }) as unknown as THREE.Node<'vec3'>) : base;
    const c = vec3(soil).mul(mix(vec3(0.8), vec3(1.62, 1.5, 1.2).mul(lit.z.mul(0.44).add(1)), lit.x)).mul(lit.y.mul(0.24).add(0.88)).toVar();
    mat.colorNode = vec4(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, o.vivid).max(0), 1) as never; mat.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz) as never;
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = -1; this.mesh.visible = count > 0;
  }
  /** vẽ bớt đi: 1 = đủ, 0 = không có cỏ */ amount(k: number): void { this.u.share.value = k; this.mesh.visible = this.count > 0 && k > 0; }
  /** Gọi mỗi khung, trước khi vẽ. */
  update(dt: number, camera: THREE.Camera): void {
    if (!this.mesh.visible) return;
    const { u, f, m, planes, r } = this; u.t.value += dt; u.dt.value = Math.min(dt, 0.1);
    f.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem); f.planes.forEach((p, i) => planes[i].set(p.normal.x, p.normal.y, p.normal.z, p.constant));
    (this.all as unknown as { needsUpdate?: boolean }).needsUpdate = true; r.compute(this.reset); r.compute(this.wind);
  }
  /** Đọc ngược về CPU, chỉ để kiểm tra: số khóm GPU giữ lại, số khóm CPU tính là thấy được, và độ nghiêng của từng khóm. */
  async read(): Promise<{ drawn: number; lean: Float32Array }> { const [a, b] = await Promise.all([this.r.getArrayBufferAsync(this.args), this.r.getArrayBufferAsync(this.lean.value)]); return { drawn: new Uint32Array(a as ArrayBuffer)[1], lean: new Float32Array(b as ArrayBuffer) }; }
  get view(): readonly THREE.Vector4[] { return this.planes; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.wind.dispose(); this.reset.dispose(); }
}
