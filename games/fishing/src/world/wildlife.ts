// Khách ghé qua: cá heo đi đàn, cá voi thở rồi quẫy đuôi lặn, rùa biển, sứa, phù du.
// Giờ giấc gieo theo đảo và giờ trong game nên các máy cùng phòng thấy gần giống nhau.
import * as THREE from 'three';
import type { Actor, Assets, Env } from '../contracts.ts';
import { habitat } from '../sim/habitat.ts';
import { depthAt, heightAt, ISLE, ISLE_IDS } from '../sim/island.ts';
import { clamp, rng } from '@hub/core/math.ts';
import { makeActor } from './actors.ts';
import { inView } from './bait.ts';
import { ATMOS } from './atmos.ts';
import { sink } from './undersea.ts';
import { surfaceY } from './fx.ts';

const POD = 4, JELLY = 16, MOTES = 240;
/** một lượt xét khách ghé, tính bằng giờ game (0,75 giờ ≈ 22 giây thật) */
const SLOT = 0.75;

export function buildWildlife(assets: Assets, splash: (x: number, z: number, p: number) => void, ripple: (x: number, z: number, size: number) => void, raid: (x: number, z: number) => void) {
  const group = new THREE.Group();
  const actor = (name: string, size: number, keep: number) => {
    const a = makeActor(assets, name, size, keep, 'Swimming_Normal');
    a.root.traverse((o) => { o.castShadow = false; }); a.root.visible = false; group.add(a.root);
    return a;
  };
  const pod: Actor[] = [...Array(POD)].map(() => actor('dolphin', 1.2, 0.4));
  const whale = actor('whale', 4.5, 0.6);
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4, 7, 1, true).rotateX(Math.PI).translate(0, 2, 0), new THREE.MeshBasicMaterial({ color: 0xe8fbff, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
  spout.renderOrder = 4; spout.visible = false; group.add(spout);

  const lit = (m: THREE.MeshStandardMaterial, key: string, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void) => {
    m.onBeforeCompile = (s) => { extra?.(s); sink(s); };
    m.customProgramCacheKey = () => key;
    return m;
  };
  // rùa
  const turtle = new THREE.Mesh(assets.prop('seaTurtle'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), 'turtle', (s) => {
    s.uniforms.uT = time;
    // chân chèo quạt: càng xa thân càng vung nhiều
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float fin = max(0., abs(position.x) - .24);
transformed.y += sin(uT * 2.2 - fin * 2.) * fin * .45;
transformed.z += cos(uT * 2.2) * fin * .2;`);
  }));
  const time = { value: 0 }, glow = { value: 0 };
  group.add(turtle);
  // sứa: co bóp chuông, trôi theo dòng, đêm phát sáng nhẹ
  const jelly = new THREE.InstancedMesh(assets.prop('seaJelly'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), 'jelly', (s) => {
    s.uniforms.uT = time; s.uniforms.uGlow = glow;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float beat = sin(uT * 2.4 + float(gl_InstanceID) * 1.7);
transformed.xz *= 1. + beat * .16 * smoothstep(0., .4, position.y);
transformed.y *= 1. - beat * .1;
if (position.y < .3) transformed.x += sin(uT * 2. + position.y * 14. + float(gl_InstanceID)) * (.3 - position.y) * .12;`);
    s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  }), JELLY);
  jelly.frustumCulled = false; jelly.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(jelly);
  // phù du lấp lánh trong nước đêm, quanh người nhìn
  const mg = new THREE.BufferGeometry(), mp = new Float32Array(MOTES * 3), mr = rng(19);
  for (let i = 0; i < MOTES; i++) { mp[i * 3] = mr() * 16; mp[i * 3 + 1] = -0.05 - mr() * 0.6; mp[i * 3 + 2] = mr() * 16; }
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: time, uGlow: glow, uEye: { value: new THREE.Vector3() } },
    vertexShader: `uniform float uT; uniform vec3 uEye; varying float vA;
void main(){
  vec3 p = position; float n = float(gl_VertexID);
  p.x += sin(uT * .2 + n) * .4; p.z += uT * .08;
  p.xz = mod(p.xz - uEye.xz + 8., 16.) - 8. + uEye.xz;
  vec4 v = viewMatrix * vec4(p, 1.);
  vA = pow(.5 + .5 * sin(uT * (1. + fract(n * .37)) + n * 7.), 6.) * (1. - smoothstep(5., 8., length(p.xz - uEye.xz)));
  gl_PointSize = clamp(22. / -v.z, 1., 4.); gl_Position = projectionMatrix * v;
}`,
    fragmentShader: `uniform float uGlow; varying float vA;
void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(.45, 1., .85, vA * min(1., uGlow * 3.) * (1. - d * 2.)); }`,
  }));
  motes.frustumCulled = false; motes.renderOrder = 3; group.add(motes);

  const dummy = new THREE.Object3D();
  const seats: { x: number; z: number; y: number; a: number; r: number }[] = [];
  let home = { x: 0, z: -34 };
  let podAge = -1, whaleAge = -1, wait = 20, slot = -1, breathing = false;
  const run = { x: 0, z: 0, dir: 1, n: 3 }, big = { x: 0, z: 0, dir: 1 }, wet = [false, false, false, false];

  function rebuild() {
    const r = rng(505 + ISLE_IDS.indexOf(ISLE));
    seats.length = 0;
    for (let tries = 0; seats.length < JELLY && tries < 2000; tries++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.4, d = 14 + r() * 24, x = Math.cos(a) * d, z = Math.sin(a) * d, h = depthAt(x, z);
      if (h > 1.2) seats.push({ x, z, y: h, a: r() * 6.283, r: 0.6 + r() * 1.6 });
    }
    jelly.count = seats.length;
    // rùa ở bãi cỏ nông gần cầu nhất
    const g = habitat().filter((s) => s.y < -1.4).sort((a, b) => Math.hypot(a.x, a.z + 24) - Math.hypot(b.x, b.z + 24))[0];
    home = g ?? { x: 12, z: -28 };
    podAge = whaleAge = -1; slot = -1;
    for (const a of pod) a.root.visible = false;
    whale.root.visible = spout.visible = false;
  }

  function startPod(r: () => number) {
    run.dir = r() < 0.5 ? -1 : 1; run.n = 3 + Math.floor(r() * 2);
    // thỉnh thoảng đàn lượn sát bờ, rượt cá mồi
    run.x = (r() - 0.5) * 30; run.z = r() < 0.4 ? -34 - r() * 6 : -58 - r() * 22; podAge = 0;
  }
  function startWhale(r: () => number) { big.dir = r() < 0.5 ? -1 : 1; big.x = (r() - 0.5) * 60; big.z = -95 - r() * 15; whaleAge = 0; }

  return {
    group, rebuild,
    start(kind: 'dolphin' | 'whale') { if (kind === 'dolphin') startPod(Math.random); else startWhale(Math.random); },
    update(dt: number, now: number, env: Env, eye: THREE.Vector3, look: THREE.Vector3, hidden: boolean) {
      group.visible = !hidden;
      if (hidden) return;
      time.value = now % 3600;
      const night = ATMOS.night, low = ATMOS.lowFx;
      glow.value = night * 0.55;

      const s = Math.floor(env.hour / SLOT);
      if (s !== slot) {
        const first = slot < 0;
        slot = s;
        const r = rng(9000 + s * 17 + ISLE_IDS.indexOf(ISLE) * 401 + env.day * 7919), roll = r();
        if (!first && env.rain < 0.8) {
          if (roll < 0.3 && podAge < 0) startPod(r);
          else if (roll < 0.42 && whaleAge < 0) startWhale(r);
        }
      }
      if ((wait -= dt) <= 0 && podAge < 0 && whaleAge < 0) { startPod(Math.random); wait = 1e9; }

      // cá heo: cả đàn bơi ngang, mỗi con nhảy trễ nhau một chút, nhảy hai cú
      if (podAge >= 0) {
        podAge += dt;
        for (let i = 0; i < POD; i++) {
          const a = pod[i], t = podAge - i * 0.55, k = t / 2.1, jump = k % 1.5, on = i < run.n && t > 0 && k < 2.6;
          a.root.visible = on;
          if (!on) continue;
          a.mixer.update(dt);
          const x = run.x + run.dir * (t * 5 - 13 - i * 0.4), z = run.z + (i % 2 ? 1.6 : -1.2) * i * 0.8, up = jump < 1;
          a.root.position.set(x, up ? Math.sin(Math.PI * jump) * 2.6 - 1 : -1, z);
          a.root.rotation.set(up ? -Math.cos(Math.PI * jump) * 0.95 : 0, (run.dir * Math.PI) / 2, 0, 'YXZ');
          const under = a.root.position.y < -0.25;
          if (under !== wet[i]) { wet[i] = under; splash(x, z, 0.6); if (under && run.z > -45) raid(x, z); }
        }
        if (podAge > 9) { podAge = -1; for (const a of pod) a.root.visible = false; }
      }
      // cá voi: nổi lên, phun hơi, rồi chúc đầu lặn cho đuôi vểnh khỏi nước
      if (whaleAge >= 0) {
        const t = (whaleAge += dt), r = whale.root;
        r.visible = true; whale.mixer.update(dt);
        const up = Math.min(1, t / 2.5), dive = clamp((t - 7) / 3, 0, 1);
        r.position.set(big.x + big.dir * t * 0.8, -5 + up * 4.3 + Math.sin(Math.PI * Math.min(1, dive * 1.4)) * 1.1 - dive * dive * 6, big.z);
        r.rotation.set(Math.sin(Math.min(1, dive * 1.3) * Math.PI * 0.5) * 0.85, (big.dir * Math.PI) / 2, 0, 'YXZ');
        const p = (t - 3) / 1.6;
        spout.visible = p > 0 && p < 1;
        if (spout.visible) { spout.position.set(r.position.x + big.dir * 2.5, 0.4, big.z); spout.scale.set(0.4 + p, Math.sin(Math.PI * Math.min(1, p * 0.8 + 0.1)), 0.4 + p); }
        if (t >= 10.5) { whaleAge = -1; r.visible = false; splash(r.position.x, big.z, 1); }
      }

      // rùa: lượn chậm quanh bãi cỏ, chừng một phút ngoi lên thở năm giây
      {
        const a = now * 0.07, x = home.x + Math.cos(a) * 3, z = home.z + Math.sin(a) * 2, floor = heightAt(x, z);
        const breath = clamp(Math.sin((Math.PI * ((now + 20) % 60)) / 9) * 1.4, 0, 1) * ((now + 20) % 60 < 9 ? 1 : 0);
        const deep = Math.max(floor + 0.3, -1.1);
        turtle.position.set(x, Math.min(-0.16, deep + (-0.12 - deep) * breath), z);
        turtle.rotation.set(-breath * 0.25, Math.atan2(-Math.sin(a) * 3, Math.cos(a) * 2), Math.sin(now * 1.1) * 0.06, 'YXZ');
        turtle.scale.setScalar(0.85);
        // ngoi lên thở: chỉ một vòng gợn nhẹ
        if (breath > 0.9 && !breathing) ripple(x, z, 0.35);
        breathing = breath > 0.9;
      }
      // sứa: đêm đông và lên cao hơn
      const many = Math.min(seats.length, low ? (night > 0.5 ? 8 : 3) : night > 0.5 ? JELLY : 6);
      let shown = 0;
      for (let i = 0; i < many; i++) {
        const q = seats[i], x = q.x + Math.sin(now * 0.05 + q.a) * q.r, z = q.z + Math.cos(now * 0.04 + q.a * 2) * q.r;
        const y = -Math.min(q.y - 0.5, night > 0.5 ? 0.62 : 1.5) + Math.sin(now * 0.45 + q.a) * 0.14 - 0.3;
        if (!inView(x, z, 2, eye, look)) continue;
        dummy.position.set(x, Math.min(surfaceY(x, z, now) - 0.45, y), z);
        dummy.rotation.set(Math.sin(now * 0.3 + q.a) * 0.2, q.a, Math.cos(now * 0.27 + q.a) * 0.2);
        dummy.scale.setScalar(0.8 + (i % 4) * 0.16);
        dummy.updateMatrix(); jelly.setMatrixAt(shown++, dummy.matrix);
      }
      jelly.count = shown; jelly.visible = shown > 0;
      jelly.instanceMatrix.needsUpdate = true;
      motes.visible = night > 0.3 && !low;
      (motes.material as THREE.ShaderMaterial).uniforms.uEye.value.copy(eye);
    },
  };
}
