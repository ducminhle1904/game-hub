// Khoe cá: vọt khỏi nước ở chỗ bắt, bay về trước camera, rồi bay vào xô hoặc bị quăng về biển.
import * as THREE from 'three';
import { SPECIES } from './sim/data.ts';
import { waveY } from './sim/island.ts';
import { clamp, smooth } from '@hub/core/math.ts';
import type { Catch } from './contracts.ts';
import type { Kind } from './fishview.ts';

export interface CatchDeps {
  /** dựng và làm tròn model */ make(id: Catch['species']): Kind;
  dress(k: Kind, show: boolean): void;
  /** clip quẫy cạn */ flop(k: Kind): void;
  animate(k: Kind, dt: number, phase: number, amp: number): void;
  motes(mesh: THREE.InstancedMesh, i: number, k: Kind, c: THREE.Vector3, r: number, size: number, t: number): number;
  glowMesh(n: number): THREE.InstancedMesh;
  put(m: THREE.InstancedMesh, i: number, at: THREE.Vector3, size: number, c: THREE.Color, k?: number): void;
  commit(m: THREE.InstancedMesh, n: number): void;
  /** chiều dài cá ngoài biển (m) */ worldLen(k: Kind, cm: number): number;
}

/** khoảng cách tới camera lúc khoe; góc nhìn lúc đó là 62° */
const DIST = 1.1, FRAME_H = 2 * DIST * Math.tan(THREE.MathUtils.degToRad(31));
const SPARKS = 14, DROPS = 14, STOW = 0.45, THROW = 0.65;
/** [cm, phần bề ngang khung]: cỡ tăng theo log chiều dài để hai con cạnh nhau thấy ngay con nào to */
const WIDTHS = [[5, 0.125], [10, 0.165], [30, 0.29], [100, 0.49], [200, 0.66], [700, 0.68]];
function widthOf(cm: number): number {
  let i = 1;
  while (i < WIDTHS.length - 1 && cm > WIDTHS[i][0]) i++;
  const [a, x] = WIDTHS[i - 1], [b, y] = WIDTHS[i];
  return x + (y - x) * clamp(Math.log(cm / a) / Math.log(b / a), 0, 1);
}
const GOLD = new THREE.Color(1, 0.78, 0.25), UP = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

export function createCatchView(group: THREE.Group, d: CatchDeps) {
  const stage = new THREE.Group(), body = new THREE.Group(); // body: tâm, hướng, cỡ con cá trong hệ camera
  // quầng sáng mềm sau lưng để cá bé vẫn đọc được trên nền đảo, tàu
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { k: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){ p = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 p; uniform float k; void main(){ float a = smoothstep(1.0, 0.15, length(p)) * k; if (a <= 0.0) discard;
      gl_FragColor = vec4(1.0, 0.94, 0.8, a);
      #include <colorspace_fragment>
    }`,
  }));
  halo.renderOrder = 3;
  // tia sáng xoay sau lưng cá huyền thoại
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color() }, time: { value: 0 }, k: { value: 0 } },
    vertexShader: `varying vec2 p; void main(){ p = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 p; uniform vec3 color; uniform float time, k;
      void main(){ float d = length(p), a = atan(p.y, p.x); if (d > 1.0) discard;
        float ray = smoothstep(0.2, 0.9, sin(a * 11.0 + time * 0.5)) * 0.7 + smoothstep(0.5, 1.0, sin(a * 7.0 - time * 0.8)) * 0.5;
        float v = (ray * (1.0 - d) + pow(1.0 - d, 2.0) * 0.8) * k;
        gl_FragColor = vec4(mix(color, vec3(1.0), pow(1.0 - d, 3.0) * 0.6), min(0.85, v));
        #include <colorspace_fragment>
      }`,
  }));
  rays.renderOrder = 3;
  const sparks = d.glowMesh(SPARKS), heroFx = d.glowMesh(18);
  sparks.renderOrder = heroFx.renderOrder = 5;
  stage.add(body, halo, rays, sparks, heroFx);

  // giọt nước rỏ từ thân cá, nằm trong thế giới
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xd4f4ff, transparent: true, opacity: 0.8, depthWrite: false }), DROPS);
  drops.frustumCulled = false; drops.renderOrder = 3; drops.visible = false; group.add(drops);
  const drop = Array.from({ length: DROPS }, () => ({ p: new THREE.Vector3(), v: 0, r: 0, t: 0 }));
  let dropNext = 0, dropWait = 0;

  let shown: Kind | null = null, cam: THREE.Camera, mode: 'fly' | 'hold' | 'stow' | 'throw' = 'hold';
  let age = 0, dur = 1, scale = 1, sparkN = 0, width = 0.3, ph = 0, s0 = 1;
  const from = new THREE.Vector3(), hold = new THREE.Vector3(), mid = new THREE.Vector2(), p0 = new THREE.Vector3(), goal = new THREE.Vector3();
  const q0 = new THREE.Quaternion(), pose = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), inv = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), m = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3(), prev = new THREE.Vector3(), next = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3();

  const poseOf = (k: Kind) => k.conf.pose ?? [0.08, -1.18];

  /** chọn cỡ và chỗ đứng theo hình chiếu thật ở góc khoe: phần bề ngang khung đúng như bảng cỡ, mọi loài */
  function layout(k: Kind, cm: number, aspect: number): void {
    const pos = k.inst.geometry.getAttribute('position'), [rx, ry] = poseOf(k), frameW = FRAME_H * aspect;
    qa.setFromEuler(e.set(rx, ry, -0.06));
    const pts = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) v.fromBufferAttribute(pos, i).applyQuaternion(qa).toArray(pts, i * 3);
    width = widthOf(cm);
    let s = width * frameW, x0 = 0, x1 = 0, y0 = 0, y1 = 0;
    for (let it = 0; it < 5; it++) {
      x0 = y0 = Infinity; x1 = y1 = -Infinity;
      for (let i = 0; i < pts.length; i += 3) {
        const f = DIST / Math.max(0.3, DIST - pts[i + 2] * s), x = pts[i] * s * f, y = pts[i + 1] * s * f;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      // loài cao (đuối, mực, cá mặt trăng) tính theo chiều cao để không to vống
      s *= Math.min((width * frameW) / Math.max(x1 - x0, y1 - y0), (FRAME_H * 0.66) / (y1 - y0));
    }
    scale = s * (k.conf.fit ?? 1);
    mid.set((x0 + x1) / 2, (y0 + y1) / 2).multiplyScalar(k.conf.fit ?? 1);
    // cá to lệch trái để chừa thẻ cá góc phải
    const cx = Math.min(0.47, 0.69 - width / 2);
    hold.set((cx - 0.5) * frameW - mid.x, FRAME_H * 0.03 - mid.y, -DIST);
  }

  function clearShown(): void {
    if (!shown) return;
    d.dress(shown, false); shown = null; body.clear(); stage.removeFromParent();
  }

  function present(c: Catch, camera: THREE.Camera, at_: { x: number; z: number }, t: number): number {
    clearShown();
    const k = d.make(c.species), sp = SPECIES[c.species];
    shown = k; cam = camera; mode = 'fly'; age = 0;
    layout(k, c.cm, (camera as THREE.PerspectiveCamera).aspect);
    from.set(at_.x, waveY(at_.x, at_.z, t), at_.z);
    s0 = d.worldLen(k, c.cm);
    dur = sp.legend ? 1.2 : 0.65 + 0.15 * smooth(10, 200, c.cm);
    // độ đáng ăn mừng như main.ts: cá thường gần như không có lấp lánh
    const g = sp.legend ? 1 : (sp.rarity - 1) * 0.16 + Math.log(Math.max(1, c.cm / 10)) * 0.13;
    sparkN = sp.legend ? 0 : Math.round(SPARKS * clamp((g - 0.25) / 0.6, 0, 1));
    d.dress(k, true); body.add(k.holder); k.holder.position.set(0, 0, 0); k.holder.rotation.set(0, 0, 0); k.holder.scale.setScalar(1);
    d.flop(k);
    rays.visible = !!k.legend; halo.visible = !k.legend;
    if (k.legend) (rays.material as THREE.ShaderMaterial).uniforms.color.value.copy(k.legend.color);
    d.commit(sparks, 0); d.commit(heroFx, 0);
    for (const x of drop) x.t = 0;
    camera.add(stage);
    pose.setFromEuler(e.set(poseOf(k)[0], poseOf(k)[1], -0.06));
    fly(0, pose); // khung đầu đã đứng đúng chỗ dưới nước
    return dur;
  }

  function stow(to: { x: number; y: number } | null): number {
    const time = to ? STOW : THROW;
    if (!shown) return time;
    mode = to ? 'stow' : 'throw'; age = 0; dur = time;
    p0.copy(body.position); q0.copy(body.quaternion); s0 = body.scale.x;
    if (to) {
      const frameW = FRAME_H * (cam as THREE.PerspectiveCamera).aspect;
      goal.set((to.x - 0.5) * frameW, (0.5 - to.y) * FRAME_H, -DIST);
    }
    rays.visible = halo.visible = false; d.commit(sparks, 0); d.commit(heroFx, 0);
    return time;
  }

  /** điểm trên đường bay giữa chỗ a (dưới biển) và chỗ b (trên tay), hệ camera. Nội suy riêng hướng và khoảng cách: cá to dần đều, không lao xuyên mắt */
  function path(out: THREE.Vector3, u: number): THREE.Vector3 {
    const la = Math.max(0.3, a.length()), lb = Math.max(0.3, b.length()), dist = la * Math.pow(lb / la, u);
    qa.setFromUnitVectors(v.copy(a).divideScalar(la), w.copy(b).divideScalar(lb));
    qb.identity().slerp(qa, u);
    out.copy(v).applyQuaternion(qb).multiplyScalar(dist);
    // cung cao tính theo góc nhìn nên xa hay gần đều nằm trong khung
    return out.addScaledVector(up, Math.sin(Math.PI * u) * dist * (shown!.legend ? 0.3 : 0.24));
  }

  /** quay đầu (+Z) theo hướng bay */
  function aim(out: THREE.Quaternion, u: number, sign: number): THREE.Quaternion {
    path(prev, Math.max(0, u - 0.03)); path(next, Math.min(1, u + 0.03));
    v.subVectors(next, prev).multiplyScalar(sign);
    return out.setFromRotationMatrix(m.lookAt(v, ZERO, up));
  }

  /** cập nhật hệ camera: điểm đầu đường bay đứng yên trong thế giới dù người chơi quay đầu */
  function frameOfCamera(): void {
    cam.updateWorldMatrix(true, false);
    cam.getWorldQuaternion(inv).invert();
    up.copy(UP).applyQuaternion(inv);
    cam.worldToLocal(a.copy(from));
  }

  /** bay về tay; u = 0..1 */
  function fly(u: number, target: THREE.Quaternion): void {
    frameOfCamera(); b.copy(hold);
    const k = 1 - Math.pow(1 - u, 1.5);
    path(body.position, k);
    // cỡ nhìn thấy tăng đều từ cỡ ngoài biển tới cỡ trên tay
    const seen1 = scale / hold.length(), seen0 = clamp(s0 / Math.max(0.3, a.length()), seen1 * 0.3, seen1);
    body.scale.setScalar(THREE.MathUtils.lerp(seen0, seen1, smooth(0, 1, k)) * body.position.length());
    aim(body.quaternion, k, 1).multiply(qa.setFromAxisAngle(Z, Math.PI * 2 * smooth(0.05, 0.8, u))); // một vòng gọn
    body.quaternion.slerp(target, smooth(0.5, 1, u));
  }

  function updateDrops(dt: number): void {
    let n = 0;
    for (let i = 0; i < DROPS; i++) {
      const x = drop[i];
      if (x.t <= 0) continue;
      x.t -= dt; x.v += 9.8 * dt * 0.5; x.p.y -= x.v * dt;
      const r = x.r * Math.min(1, x.t * 4);
      m.makeScale(r, r * 1.5, r).setPosition(x.p);
      drops.setMatrixAt(n++, m);
    }
    drops.count = n; drops.visible = n > 0;
    if (n) drops.instanceMatrix.needsUpdate = true;
  }

  function update(dt: number, t: number): void {
    updateDrops(dt);
    if (!shown) return;
    const k = shown;
    age += dt;
    const u = Math.min(1, age / dur), tau = mode === 'hold' ? age : 0;
    // quẫy mạnh lúc bay, dịu dần khi đã trên tay; pha cộng dồn nên không giật
    const lively = mode === 'hold' ? Math.exp(-tau * 3) : 1;
    ph = (ph + dt * (8 + 14 * lively)) % (Math.PI * 4);
    d.animate(k, dt * (0.7 + 0.9 * lively), ph, k.conf.shadow === 3 ? 0 : 0.045 + 0.08 * lively);

    if (mode === 'fly' || mode === 'hold') {
      const [rx, ry] = poseOf(k);
      // huyền thoại: xoay chậm trọn một vòng rồi dừng ở góc khoe
      const turn = k.legend && mode === 'hold' ? Math.PI * 2 * Math.pow(1 - Math.min(1, age / 3), 3) : 0;
      const in_ = mode === 'hold' ? smooth(0, 0.6, age) : 0;
      // đáp vào tay: nhún xuống rồi lắng
      const bob = mode === 'hold' ? Math.sin(age * 17) * Math.exp(-age * 7) : 0;
      pose.setFromEuler(e.set(rx + Math.sin(t * 1.3) * 0.05 * in_ + bob * 0.22, ry + turn + Math.sin(t * 0.9) * 0.2 * in_, -0.06 + Math.sin(t * 2.1) * 0.05 * in_, 'YXZ'));
      if (mode === 'fly') {
        fly(u, pose);
        if (u >= 1) { mode = 'hold'; age = 0; }
      } else {
        body.position.copy(hold); body.position.y -= bob * FRAME_H * 0.06;
        body.quaternion.copy(pose); body.scale.setScalar(scale);
      }
    } else if (mode === 'stow') {
      // vào xô: cung vồng lên, thu nhỏ, cong mình chúc đầu theo đường bay
      const k1 = u * u * (2 - u), o = 1 - k1;
      v.copy(p0).lerp(goal, 0.5); v.y += FRAME_H * 0.28;
      body.position.copy(p0).multiplyScalar(o * o).addScaledVector(v, 2 * o * k1).addScaledVector(goal, k1 * k1);
      body.scale.setScalar(s0 * (1 - 0.94 * smooth(0, 1, k1)));
      body.quaternion.copy(q0).multiply(qa.setFromEuler(e.set(Math.sin(u * Math.PI) * 0.8, 0, k1 * 2.4, 'YXZ')));
    } else {
      // quăng về biển: đi ngược đường bay, chúi đầu xuống nước
      frameOfCamera(); b.copy(p0);
      const k1 = 1 - smooth(0, 1, u * 0.5 + u * u * 0.5);
      path(body.position, k1);
      const seen1 = s0 / b.length();
      body.scale.setScalar(THREE.MathUtils.lerp(seen1 * 0.3, seen1, k1) * body.position.length());
      aim(body.quaternion, k1, -1);
      body.quaternion.slerp(q0, 1 - smooth(0, 0.4, u));
    }

    // rỏ nước trong giây đầu
    if ((mode === 'fly' || (mode === 'hold' && age < 0.5)) && (dropWait -= dt) <= 0) {
      dropWait = 0.06;
      cam.updateWorldMatrix(true, false);
      const x = drop[dropNext++ % DROPS];
      at.set(Math.sin(dropNext * 2.4) * 0.3, -0.08, Math.cos(dropNext * 1.7) * 0.4).multiplyScalar(body.scale.x).applyQuaternion(qa.setFromAxisAngle(UP, -1)).add(body.position);
      x.p.copy(at).applyMatrix4(cam.matrixWorld);
      x.r = at.length() * 0.0045; x.v = 0; x.t = 0.6;
    }

    if ((mode === 'stow' || mode === 'throw') && u >= 1) { clearShown(); return; }
    if (mode !== 'fly' && mode !== 'hold') return;

    const frameW = FRAME_H * (cam as THREE.PerspectiveCamera).aspect, size = width * frameW;
    const show = mode === 'hold' ? 1 : smooth(0.6, 1, u);
    at.copy(body.position); at.x += mid.x; at.y += mid.y;
    halo.position.set(at.x, at.y, at.z - 0.5); halo.scale.set(size * 2.6 + 0.25, size * 1.8 + 0.3, 1);
    (halo.material as THREE.ShaderMaterial).uniforms.k.value = 0.34 * show * (1 - 0.6 * smooth(0.25, 0.6, width));
    if (k.legend) {
      const un = (rays.material as THREE.ShaderMaterial).uniforms;
      un.time.value = t; un.k.value = show;
      rays.position.set(at.x, at.y, at.z - 0.5); rays.scale.setScalar(FRAME_H * 2.1);
      heroFx.visible = mode === 'hold';
      if (mode === 'hold') d.commit(heroFx, d.motes(heroFx, 0, k, at, size * 0.55, FRAME_H * 0.035, t));
    }
    if (mode === 'hold' && sparkN) {
      const pop = smooth(0, 0.4, age);
      for (let i = 0; i < sparkN; i++) {
        const ang = (i / sparkN) * Math.PI * 2 + t * 0.35, r = (i % 2 ? 1 : 0.82) * pop;
        const tw = 0.5 + 0.5 * Math.sin(t * 4 + i * 2.4);
        v.set(at.x + Math.cos(ang) * r * (size * 0.62 + 0.06), at.y + Math.sin(ang) * r * (size * 0.38 + 0.08), at.z - 0.15);
        d.put(sparks, i, v, FRAME_H * (i % 2 ? 0.055 : 0.035) * (0.4 + 0.6 * tw), GOLD);
      }
      d.commit(sparks, sparkN);
    }
  }

  /** Gắn sẵn quầng, tia và thân cá lúc khoe vào camera để biên dịch shader trước; gọi hàm trả về để dọn. */
  function warmStage(camera: THREE.Camera, kinds: readonly Kind[], dressed: boolean): () => void {
    if (shown) return () => {};
    // con đang mắc câu có chỗ đứng sẵn: mồi xong trả về đúng chỗ (mất context giữa trận cũng mồi lại)
    const homes = kinds.map((k) => k.holder.parent);
    for (const k of kinds) { d.dress(k, dressed); body.add(k.holder); }
    camera.add(stage);
    return () => { kinds.forEach((k, i) => { d.dress(k, false); k.holder.removeFromParent(); homes[i]?.add(k.holder); }); stage.removeFromParent(); };
  }

  return { present, stow, update, stage: warmStage, /** model đang bận khoe */ get kind() { return shown; } };
}
