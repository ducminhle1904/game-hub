// Bể hạt của bản WebGPU: GPU tự tính đường bay bằng compute shader, CPU chỉ gửi hạt mới sinh. Cùng công thức với `Particles` ở particles.ts nên cùng một `Spec` bay như nhau; sửa bên này thì sửa bên kia.
// Chỉ nạp cùng `webgpu-pipeline.ts`.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, attribute, cameraProjectionMatrix, cameraViewMatrix, cos, dot, exp, float, floor, fract, instanceIndex, instancedArray, int, length, max, min, mix, mod, positionGeometry, pow, select, sin, smoothstep, step, uint, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { SH, type Spec } from './particles.ts';
import { veil } from './webgpu-material.ts';

/** mỗi hạt năm vec4: (chỗ, tuổi) (vận tốc, đời) (rơi, cản, cỡ đầu, cỡ cuối) (màu đầu, độ đậm) (màu cuối, kiểu) */ const ROWS = 5;
/** số hạt sinh nhiều nhất trong một khung; dư thì bỏ */ const BURST = 512;
/** gói hình, hạt kéo dài, nảy, tỉ lệ cao ngang và số ngẫu nhiên vào một số thực: còn chỗ vì hình chỉ có 8 */
export const packKind = (p: Pick<Spec, 'shape' | 'stretch' | 'bounce'>): number => p.shape + (p.stretch ? 8 : 0) + (p.bounce ? 16 : 0);

export class GpuParticles {
  readonly mesh: THREE.Mesh;
  readonly p: Spec = { shape: 0, add: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, delay: 0, grav: 0, drag: 0, s0: 0.3, s1: 0, tall: 1, c0: 0xffffff, c1: 0xffffff, a: 1, stretch: false, bounce: false };
  private r: THREE.WebGPURenderer; private n: number; private head = 0; private fresh = 0; private tmp = new THREE.Color();
  private born: Float32Array; private rows; private spawn; private fly; private u = { dt: uniform(0), head: uniform(0, 'uint') };

  constructor(r: THREE.WebGPURenderer, n = 3000, additive = true) {
    this.r = r; this.n = n;
    const pos = instancedArray(n, 'vec4'), vel = instancedArray(n, 'vec4'), form = instancedArray(n, 'vec4'), from = instancedArray(n, 'vec4'), to = instancedArray(n, 'vec4'), born = instancedArray(BURST * ROWS, 'vec4');
    this.rows = { pos, vel, born }; this.born = born.value.array as Float32Array;
    const { dt, head } = this.u;
    this.spawn = Fn(() => {
      const at = mod(head.add(instanceIndex), uint(n)), k = instanceIndex.mul(ROWS);
      pos.element(at).assign(born.element(k)); vel.element(at).assign(born.element(k.add(1))); form.element(at).assign(born.element(k.add(2))); from.element(at).assign(born.element(k.add(3))); to.element(at).assign(born.element(k.add(4)));
    })().compute(BURST);
    this.fly = Fn(() => {
      const p = pos.element(instanceIndex), v = vel.element(instanceIndex), f = form.element(instanceIndex), kind = to.element(instanceIndex).w;
      If(v.w.greaterThan(0), () => {
        p.w.addAssign(dt);
        If(p.w.greaterThanEqual(v.w), () => { v.w.assign(0); }).ElseIf(p.w.greaterThanEqual(0), () => {
          const drag = exp(f.y.negate().mul(dt)).toVar();
          v.x.mulAssign(drag); v.y.assign(v.y.mul(drag).sub(f.x.mul(dt))); v.z.mulAssign(drag);
          p.xyz.addAssign(v.xyz.mul(dt));
          If(fract(kind).lessThan(2).and(floor(kind).greaterThanEqual(16)).and(p.y.lessThan(0.05)).and(v.y.lessThan(0)), () => { p.y.assign(0.05); v.y.mulAssign(-0.4); v.x.mulAssign(0.6); v.z.mulAssign(0.6); });
        });
      });
    })().compute(n);

    const A = pos.toAttribute(), V = vel.toAttribute(), F = form.toAttribute(), C0 = from.toAttribute(), C1 = to.toAttribute();
    const kind = floor(C1.w), seed = fract(C1.w).mul(1.0001), shape = mod(kind, 8), long = mod(floor(kind.div(8)), 2), u = A.w.div(max(V.w, 1e-4)).clamp(0, 1), live = V.w.greaterThan(0).and(A.w.greaterThanEqual(0));
    const q = varying(positionGeometry.xy.mul(2)), s = varying(shape), rnd = varying(seed);
    const mat = veil(new THREE.NodeMaterial()); mat.transparent = true; mat.depthWrite = false; mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending; mat.fog = false; mat.lights = false;
    mat.vertexNode = Fn(() => {
      const size = select(live, mix(F.z, F.w, u), float(0)), corner = positionGeometry.xy.mul(size).mul(vec2(1, attribute('aTall', 'float'))), view = cameraViewMatrix.mul(vec4(A.xyz, 1)).toVar(), d = cameraViewMatrix.mul(vec4(V.xyz, 0)).xy.toVar(), l = length(d).toVar(), a = seed.mul(6.2831), c = cos(a), n_ = sin(a);
      const dir = select(l.greaterThan(1e-4), d.div(max(l, 1e-4)), vec2(0, 1)), run = vec2(dir.y, dir.x.negate()).mul(corner.x).add(dir.mul(corner.y)), spun = vec2(c.mul(corner.x).sub(n_.mul(corner.y)), n_.mul(corner.x).add(c.mul(corner.y)));
      view.xy.addAssign(select(long.greaterThan(0.5), run, select(shape.greaterThan(0.5), spun, corner)));
      return cameraProjectionMatrix.mul(view);
    })();
    const fade = varying(vec4(mix(C0.xyz, C1.xyz, u), C0.w.mul(min(1, u.mul(12))).mul(float(1).sub(u.mul(u)))));
    const hash = (p: THREE.Node<'vec2'>) => fract(sin(dot(p, vec2(41.3, 289.1))).mul(43758.5));
    const noise = Fn(([p]: [THREE.Node<'vec2'>]) => { const i = floor(p), f = fract(p), k = f.mul(f).mul(float(3).sub(f.mul(2))); return mix(mix(hash(i), hash(i.add(vec2(1, 0))), k.x), mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), k.x), k.y); });
    mat.outputNode = Fn(() => {
      const r_ = length(q), a = float(0).toVar(), c = fade.xyz.toVar(), k = int(s.add(0.5)).toVar(), x = abs(q.x), y = abs(q.y);
      If(k.equal(SH.GLOW), () => { a.assign(pow(max(0, float(1).sub(r_)), 2)); })
        .ElseIf(k.equal(SH.SPARK), () => { a.assign(pow(max(0, float(1).sub(x)).mul(max(0, float(1).sub(q.y.mul(q.y)))), 2)); c.addAssign(pow(a, 3).mul(0.6)); })
        .ElseIf(k.equal(SH.SHARD), () => { const d = x.mul(1.9).add(y); a.assign(smoothstep(1, 0.86, d)); c.mulAssign(step(0, q.x).mul(0.7).add(0.75)); c.addAssign(smoothstep(0.55, 1, d).mul(0.5)); })
        .ElseIf(k.equal(SH.SMOKE), () => { const m = noise(q.mul(2.3).add(rnd.mul(31))).mul(0.65).add(noise(q.mul(5).add(rnd.mul(7))).mul(0.35)); a.assign(smoothstep(1, 0.25, r_.add(m.sub(0.5).mul(0.8)))); c.mulAssign(m.mul(0.4).add(0.8)); })
        .ElseIf(k.equal(SH.RING), () => { a.assign(smoothstep(0.16, 0, abs(r_.sub(0.82)))); })
        .ElseIf(k.equal(SH.STAR), () => { const d = pow(x, 0.55).add(pow(y, 0.55)); a.assign(smoothstep(1.05, 0.7, d).add(max(0, float(0.5).sub(r_)))); c.addAssign(max(0, float(0.4).sub(r_)).mul(0.5)); })
        .ElseIf(k.equal(SH.FLAME), () => {
          const m = noise(vec2(q.x.mul(2.5), q.y.mul(2).sub(rnd.mul(9))).add(rnd.mul(13))), p = vec2(q.x.mul(max(0, q.y).mul(1.5).add(1.3)), q.y.mul(0.9).add(0.1));
          a.assign(smoothstep(1, 0.35, length(p).add(m.sub(0.5).mul(0.7)))); c.addAssign(vec3(0.9, 0.65, 0.2).mul(smoothstep(0.6, 0, length(p.add(vec2(0, 0.25))))).mul(step(0.5, c.r)));
        })
        .Else(() => { a.assign(smoothstep(1, 0.75, min(max(x.mul(3), y), max(x, y.mul(3))))); });
      a.mulAssign(smoothstep(1, 0.72, max(x, y)).mul(fade.w));
      return vec4(c, a);
    })();
    const g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1);
    g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.instanceCount = n;
    this.tall = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1); this.tall.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTall', this.tall);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 12 : 11; this.mesh.visible = false;
  }
  private tall: THREE.InstancedBufferAttribute; /** giây cho tới khi hạt cuối cùng tắt */ private busy = 0;
  /** Đặt lại `p` về mặc định rồi trả ra để chỉnh, như `Particles.spec`. */
  spec(shape: number, c0: number, c1 = c0): Spec { return Object.assign(this.p, { shape, c0, c1, add: true, vx: 0, vy: 0, vz: 0, life: 0.5, delay: 0, grav: 0, drag: 0, s0: 0.3, s1: 0, tall: 1, a: 1, stretch: false, bounce: false }); }
  emit(): void {
    const { p, born, tmp } = this;
    if (this.fresh >= Math.min(BURST, this.n)) return;
    const k = this.fresh * ROWS * 4;
    born.set([p.x, p.y, p.z, -p.delay, p.vx, p.vy, p.vz, p.life, p.grav, p.drag, p.s0, p.s1], k);
    tmp.setHex(p.c0); born.set([tmp.r, tmp.g, tmp.b, p.a], k + 12); tmp.setHex(p.c1); born.set([tmp.r, tmp.g, tmp.b, packKind(p) + Math.random() * 0.999], k + 16);
    this.tall.array[(this.head + this.fresh) % this.n] = p.tall; this.fresh++; this.busy = Math.max(this.busy, p.life + p.delay);
  }
  /** Gọi mỗi khung, trước khi vẽ. Không còn hạt nào sống thì không chạy gì trên GPU. */
  update(dt: number): void {
    const { r, u } = this;
    if (this.fresh) {
      u.head.value = this.head; this.spawn.count = this.fresh; this.rows.born.value.needsUpdate = true; this.tall.needsUpdate = true;
      r.compute(this.spawn); this.head = (this.head + this.fresh) % this.n; this.fresh = 0;
    }
    this.mesh.visible = this.busy > 0;
    if (!this.mesh.visible) return;
    u.dt.value = dt; r.compute(this.fly); this.busy -= dt;
  }
  /** Đọc ngược về CPU, chỉ để kiểm tra: (chỗ, tuổi) và (vận tốc, đời) của từng hạt. */
  async read(): Promise<{ pos: Float32Array; vel: Float32Array }> { const { pos, vel } = this.rows, [a, b] = await Promise.all([pos, vel].map((o) => this.r.getArrayBufferAsync(o.value))); return { pos: new Float32Array(a as ArrayBuffer), vel: new Float32Array(b as ArrayBuffer) }; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.spawn.dispose(); this.fly.dispose(); }
}
