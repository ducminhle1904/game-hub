// Đảo Hỏa Sơn: bazan tối, hồ dung nham và các dòng chảy xuống biển, khói, tàn lửa, tượng thổ dân lơ lửng.
import * as THREE from 'three';
import { ISLES, POI, heightAt } from '../../sim/island.ts';
import { V, scyl, stone, type IsleBuild, type Palette } from '../kit.ts';
import { beam, cyl, merge, paint, place } from '@hub/core/render/geometry.ts';
import { deadTree, particles, shard } from './parts.ts';
import { wrap } from '@hub/core/math.ts';

const CR = ISLES.ember.poi.crater;
/** hướng các dòng dung nham, tính từ miệng núi */
const FLOWS = [-0.62, 1.35, 2.75];
const flowAt = (a: number, d: number) => {
  const w = a + Math.sin(d * 0.55 + a * 3) * 0.13 * Math.min(1, d / 6);
  return [CR.x + Math.cos(w) * d, CR.z + Math.sin(w) * d] as const;
};

export const palette: Palette = {
  grass: [0x56494f, 0x473c44, 0x695359], sand: 0x48434f, sand2: 0x57505c, wet: 0x24222b, rock: 0x4d3b40, dirt: 0x5e423d, path: 0x8a6e64,
  shoal: 0x8c9a86, mid: 0x46908a, deep: 0x236c6a,
  layers: [0x3b3742, 0x6a3b34, 0x3f282e, 0xa8451f],
  water: [0x74d0b8, 0x2f9c92, 0x1f807a, 0x166864],
  tint: 0xe08a6a, tintK: 0.45,
  paths: [[0, -8, 0.4, -4.8], [0.4, -4.8, 5, -6], [0.4, -4.8, -2.4, -5.8], [-2.4, -5.8, -6.6, -3.6], [-6.6, -3.6, -11, 1.5], [0.4, -4.8, 0.8, -1]],
  crabs: [-1.95, -1.15],
  islet: [0x40333a, 0x2d272e, 0x241f26], isletTrees: false,
  color(x, y, z, _ny, c) {
    const d = Math.hypot(x - CR.x, z - CR.z), a = Math.atan2(z - CR.z, x - CR.x);
    if (d < 3.6 && y > 6) c.setHex(0x8a2f1c);
    else if (y > 7.5) c.setHex(0x5e3330);
    if (y > 0) for (const f of FLOWS) { // đá nung đỏ hai bên dòng chảy
      const off = Math.abs(wrap(a - f)) * d;
      if (off < 1.9 && d > 3) c.lerp(EMBER_TINT, 0.55 * (1 - off / 1.9));
    }
  },
};
const EMBER_TINT = new THREE.Color(0xc2401a);

/** dung nham: màu đỉnh nhân độ sáng, vân nóng nguội trôi theo thời gian */
const lavaTime = { value: 0 };
const lavaMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
lavaMat.onBeforeCompile = (s) => {
  s.uniforms.uT = lavaTime;
  s.vertexShader = 'varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
  s.fragmentShader = 'uniform float uT; varying vec3 vP;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float lr = length(vP.xz - vec2(${CR.x}., ${CR.z}.));
float n = sin(lr * 3.1 - uT * 2.2 + sin(vP.x * 2.3) * 1.6) * sin(vP.z * 2.7 + vP.x * 1.1 + uT * .5);
diffuseColor.rgb *= mix(.55, 1.5, smoothstep(-.6, .8, n));`);
};

export const build: IsleBuild = (assets, time, kit) => {
  const { rand, add, prop, block, scatter, coast } = kit;
  kit.dock(); kit.shop();
  const fire = kit.campfire(-5.8, 0.6, [[0.6, 'log'], [2.8, 'log']]);
  block(-5.8, 0.6, 0.8);
  prop('crate1', -4.95, -25.5, 0.4, 0.75, 1); prop('barrel1', -4.2, -25.4, 0, 0.8, 1); prop('bucketFish', -3.5, -25.35, 2, 0.8, 1);

  // ── hồ dung nham + dòng chảy ──
  const lava: THREE.BufferGeometry[] = [];
  const lakeY = heightAt(CR.x, CR.z) + 0.55;
  lava.push(place(paint(new THREE.CircleGeometry(3.05, 22).rotateX(-Math.PI / 2), 0xff8a1e, 0.45, rand), CR.x, lakeY, CR.z));
  for (const a of FLOWS) {
    const P: number[] = [], C: number[] = [];
    const hot = new THREE.Color(0xffb22e), edge = new THREE.Color(0xd8320c);
    let prev: number[][] | null = null;
    for (let d = 2.7; d < 34; d += 0.55) {
      const [x, z] = flowAt(a, d), [x2, z2] = flowAt(a, d + 0.1), l = Math.hypot(x2 - x, z2 - z), sx = -(z2 - z) / l, sz = (x2 - x) / l;
      const w = 0.38 + Math.min(0.65, d * 0.045) + Math.sin(d * 1.7) * 0.1;
      const row = [-1, 0, 1].map((k) => { const px = x + sx * k * w, pz = z + sz * k * w; return [px, Math.max(-0.05, heightAt(px, pz)) + (k ? 0.12 : 0.34), pz]; });
      if (prev) for (let k = 0; k < 2; k++) {
        const q = [prev[k], prev[k + 1], row[k], prev[k + 1], row[k + 1], row[k]], mid = [k, k + 1, k, k + 1, k + 1, k];
        for (let i = 0; i < 6; i++) { P.push(...q[i]); const c = mid[i] === 1 ? hot : edge; C.push(c.r, c.g, c.b); }
      }
      prev = row;
      if (heightAt(x, z) > 0.2 && d > 4) block(x, z, w);
      if (heightAt(x, z) < -0.25) { // đá nguội nơi dung nham chạm biển
        for (let i = 0; i < 5; i++) { const px = x + (rand() - 0.5) * 3, pz = z + (rand() - 0.5) * 3; add(place(stone(0.3 + rand() * 0.35, 0x2a252e, rand), px, -0.05, pz, rand() * 6)); }
        break;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    lava.push(g);
  }
  // vành đá quanh miệng núi, chừa khe cho dòng chảy
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * 6.283, x = CR.x + Math.cos(a) * 3.55, z = CR.z + Math.sin(a) * 3.55;
    if (FLOWS.some((f) => Math.abs(wrap(a - f)) < 0.27)) continue;
    add(place(shard(0.6 + rand() * 0.35, 0.8 + rand() * 1.3, 5, 0x3a2c32, 0x7a3a2c, rand), x, heightAt(x, z) - 0.4, z, rand() * 6, 1, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.3));
  }
  // vệt nứt cháy rải quanh chân núi
  scatter(46, 1.2, 9, 0.3, (x, y, z) => lava.push(place(paint(new THREE.PlaneGeometry(0.09, 0.5 + rand() * 0.8).rotateX(-Math.PI / 2), 0xe8480f), x, y + 0.06, z, rand() * 6)));
  const lavaMesh = new THREE.Mesh(merge(lava), lavaMat);
  kit.extra.push(lavaMesh);

  // ── cột bazan lục giác ở bờ và sườn núi ──
  const columns = (x: number, z: number, n: number, h: number) => {
    for (let i = 0; i < n; i++) {
      const px = x + Math.cos(i * 2.4) * 0.36 * Math.sqrt(i) * 1.5, pz = z + Math.sin(i * 2.4) * 0.36 * Math.sqrt(i) * 1.5, k = h * (0.35 + rand() * 0.65) * (1 - i / (n * 1.8));
      const base = heightAt(px, pz) - 0.5;
      add(place(cyl(0.38, 0.4, k + 0.5, 6, [0x342c36, 0x453a44, 0x2c2730][i % 3], 0.12), px, base + (k + 0.5) / 2, pz));
    }
    block(x, z, 0.9);
  };
  for (const [a, inset, n, h] of [[-2.5, 0.6, 9, 2.6], [-2.85, 1, 6, 1.8], [-0.55, 0.3, 10, 3], [-0.25, 1.4, 6, 2], [0.85, 0.2, 8, 2.4], [2.0, 0.4, 9, 2.8], [3.1, 1, 5, 1.6]] as const) {
    const [x, z] = coast(a, inset); columns(x, z, n, h);
  }
  for (const [x, z] of [[14.5, 7], [-9, 13], [9, 17]]) columns(x, z, 7, 2.6);
  scatter(36, 0.3, 8, 0.7, (x, y, z) => { if (Math.hypot(x - CR.x, z - CR.z) > 4.5) kit.rock(x, z, 0.25 + rand() * 0.6, [0x2f2932, 0x453840, 0x54403c][(rand() * 3) | 0], y); });
  for (const [a, inset] of [[-1.05, -2.5], [-2.1, -2.2], [0.25, -2], [1.7, -2.4], [2.5, -1.8], [3.45, -2.2]] as const) {
    const [x, z] = coast(a, inset); add(place(shard(1 + rand() * 0.5, 2 + rand() * 1.8, 5, 0x1f1b25, 0x54434c, rand), x, -0.9, z, rand() * 6, 1, 0.12, -0.1)); block(x, z, 1);
  }

  // ── cây lửa và cây khô ──
  for (const [x, z, s, n] of [[-12, -5, 1, 1], [13.5, -3, 0.85, 2], [-15.5, -0.5, 0.8, 2], [11.5, 3.5, 1.05, 1], [-7, 8, 0.9, 1], [-10.5, 9, 0.7, 2], [16.5, 1, 0.7, 1], [9.5, 15, 0.9, 2], [-2, 19, 0.8, 1]] as const) {
    prop(`lavaTree${n}`, x, z, rand() * 6, s, heightAt(x, z) - 0.1, 0, 0, true); block(x, z, 0.35);
  }
  for (const [x, z, h] of [[-13, -7.5, 3], [12.5, -6.5, 2.4], [-5, 4.5, 3.4], [7, 1.5, 2.8], [-17.5, 2, 2.6], [18, 7, 3], [4, 19, 3.2], [-12, 13, 2.8]] as const) { add(deadTree(x, heightAt(x, z), z, h, 0x241d24, rand)); block(x, z, 0.3); }

  // ── xương, sọ ──
  const B = POI.bones;
  prop('bone', B.x, B.z, B.ry, 0.8, heightAt(B.x, B.z) - 0.1, 0, 0, true);
  const fx = Math.sin(B.ry), fz = Math.cos(B.ry);
  prop('skull', B.x + fx * 2.6, B.z + fz * 2.6, B.ry, 1.5, heightAt(B.x + fx * 2.6, B.z + fz * 2.6) - 0.15, -0.1, 0.1, true);
  block(B.x + fx * 2.6, B.z + fz * 2.6, 0.7);
  for (const [x, z, s] of [[-2.8, -3, 0.45], [10.5, -8, 0.5], [-9.6, -5.6, 0.55]] as const) { prop('skull', x, z, Math.PI + rand(), s, heightAt(x, z) - 0.04, -0.15, rand() * 0.3); block(x, z, 0.25); }
  for (let i = 0; i < 16; i++) { // xương vụn
    const x = B.x + (rand() - 0.5) * 7, z = B.z + (rand() - 0.5) * 7, y = heightAt(x, z) + 0.07, a = rand() * 6;
    kit.small.push(beam(V(x, y, z), V(x + Math.cos(a) * 0.55, y + 0.03, z + Math.sin(a) * 0.55), 0.045, 0xd9c7a8, 4));
  }

  prop('skull2', -12.2, 3.4, 2.4, 0.9);

  // ── đuốc ──
  const torch = (x: number, z: number, y = heightAt(x, z), h = 1.5) => {
    add(place(scyl(0.05, 0.08, h, 8, 0x5a3d34), x, y + h / 2, z));
    add(place(scyl(0.13, 0.07, 0.2, 10, 0x2a222c), x, y + h, z));
    kit.glow.push(place(paint(new THREE.OctahedronGeometry(0.14), 0xff8a22), x, y + h + 0.25, z, rand() * 3, [0.8, 1.7, 0.8]));
    kit.lamps.push([x, y + h + 0.3, z, 4.6]);
  };
  for (const [x, z] of [[-1.9, -5], [2.2, -6.4], [-4.2, -6.4], [2.2, -0.6], [-9.2, -0.4]]) { torch(x, z); block(x, z, 0.18); }
  torch(-1.6, -14, 1); torch(1.6, -19, 1);

  // ── tượng thổ dân lơ lửng ──
  const T = POI.totem, ty = heightAt(T.x, T.z);
  add(place(scyl(1.05, 1.25, 0.5, 14, 0x4a3d47), T.x, ty + 0.1, T.z));
  add(place(scyl(0.75, 0.9, 0.3, 14, 0x5c4a52), T.x, ty + 0.45, T.z));
  kit.glow.push(place(paint(new THREE.TorusGeometry(0.62, 0.045, 4, 16).rotateX(Math.PI / 2), 0xff7a1a), T.x, ty + 0.63, T.z));
  for (let i = 0; i < 6; i++) { const a = i * 1.047; add(place(shard(0.22, 0.9, 5, 0x2c2430, 0x7a5044, rand), T.x + Math.cos(a) * 1.45, ty - 0.1, T.z + Math.sin(a) * 1.45, a)); }
  const idol = new THREE.Mesh(assets.prop('tribal~far').clone().translate(0, -1.3, 0).scale(0.62, 0.62, 0.62), assets.solid);
  idol.castShadow = true; idol.position.set(T.x, ty + 1.9, T.z); idol.rotation.y = T.ry;
  kit.extra.push(idol);

  // ── cỏ cháy ──
  let tufts = 0;
  scatter(60, 1, 5, 0.3, (x, _y, z) => { rand(); rand(); kit.burn(20); if (tufts++ % 2 === 0) kit.clump(x, z, 3, 0.35, [0x8a5a3c, 0x6d4a44, 0xa8672e], 0.75, 0.15); });

  // ── khói + tàn lửa ──
  const N = 24, top = lakeY + 1;
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0x9a858a, emissive: 0x3a1c1c, transparent: true, opacity: 0.55, depthWrite: false });
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), smokeMat, N);
  smoke.frustumCulled = false;
  kit.extra.push(smoke);
  const embers = particles(90, 0.17);
  const seed = Array.from({ length: 90 }, () => [rand(), rand() * 6.283, rand()]);
  kit.extra.push(embers.points);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();

  const glow = new THREE.PointLight(0xff5a14, 60, 20, 1.6);
  glow.position.set(CR.x, lakeY + 2, CR.z);
  // một đèn thấp ở dòng chảy phía bờ bắc
  const [lx, lz] = flowAt(FLOWS[0], 11);
  const flowLight = new THREE.PointLight(0xff6a1c, 8, 10, 1.6);
  flowLight.position.set(lx, heightAt(lx, lz) + 1.2, lz);

  const update: NonNullable<ReturnType<IsleBuild>['update']> = (_dt, now, env) => {
    lavaTime.value = now % 3600;
    lavaMat.color.setScalar(1.45 + env.night * 0.9 + Math.sin(now * 1.3) * 0.08);
    glow.intensity = 40 + env.night * 90 + Math.sin(now * 3.1) * 6;
    flowLight.intensity = 6 + env.night * 18;
    idol.position.y = ty + 1.95 + Math.sin(now * 1.2) * 0.2;
    idol.rotation.y = T.ry + Math.sin(now * 0.45) * 0.35;
    for (let i = 0; i < N; i++) {
      const k = (now * 0.055 + i / N) % 1, s = 1 + k * 1.7 - smoothEnd(k) * 2.4;
      P3.set(CR.x + k * k * 6 + Math.sin(i * 7 + now * 0.3) * 0.7, top + k * 10, CR.z + k * k * 4 + Math.cos(i * 4 + now * 0.25) * 0.7);
      smoke.setMatrixAt(i, M.compose(P3, Q.setFromEuler(E.set(i + now * 0.1, i * 2 + now * 0.07, 0)), S3.setScalar(Math.max(0.01, s))));
    }
    smoke.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < seed.length; i++) {
      const [ph, a, r] = seed[i], k = (now * (0.1 + r * 0.12) + ph) % 1, d = r * 2.6 + k * 2.5;
      embers.pos[i * 3] = CR.x + Math.cos(a + k * 2) * d; embers.pos[i * 3 + 1] = lakeY + k * (4 + r * 6); embers.pos[i * 3 + 2] = CR.z + Math.sin(a + k * 2) * d;
    }
    embers.dirty();
    embers.mat.color.set(0xff8a2a).multiplyScalar(1.6 + env.night * 1.8);
  };

  return { ...kit.finish(), fire, update, lights: [glow, flowLight] };
};
/** khói teo dần ở cuối đời hạt */
const smoothEnd = (k: number) => Math.max(0, k - 0.7) / 0.3;
