// Xoáy nước huyền thoại: vòng xoắn + cột sáng mờ (1 lượt vẽ), hạt sáng (1), chim lượn (1).
import * as THREE from 'three';
import { ATMOS } from './atmos.ts';
import { buildGulls } from './fx.ts';
import { merge } from '@hub/core/render/geometry.ts';
import { WATER_COMMON, type Water } from './water.ts';

export function buildOmen(water: Water, time: { value: number }) {
  const R = 6.5, H = 9;
  const disc = new THREE.RingGeometry(0.05, R, 48, 14).rotateX(-Math.PI / 2);
  const column = new THREE.CylinderGeometry(1.5, 2.4, H, 20, 1, true).translate(0, H / 2, 0);
  const tag = (g: THREE.BufferGeometry, v: number) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return g; };
  const u = { ...water.uniforms, uCol: { value: new THREE.Color() }, uA: { value: 0 }, uNight: { value: 0 }, uAt: { value: new THREE.Vector2() } };
  const vortex = new THREE.Mesh(merge([tag(disc, 0), tag(column, 1)]), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `${WATER_COMMON}
uniform vec2 uAt; uniform float uA; attribute float aB; varying vec3 vL; varying float vB;
void main(){
  vec3 p = position; p.xz *= .4 + .6 * uA; vec2 w = uAt + p.xz;
  vL = position; vB = aB;
  p = vec3(w.x, p.y + waveY(w) + .07, w.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `uniform float uT, uA, uNight; uniform vec3 uCol; varying vec3 vL; varying float vB;
void main(){
  float a = atan(vL.z, vL.x), r = length(vL.xz) / ${R.toFixed(1)};
  if (vB > .5) {
    float y = vL.y / ${H.toFixed(1)}, streak = .6 + .4 * sin(a * 7. + vL.y * 1.3 - uT * 2.2);
    gl_FragColor = vec4(uCol * (1.3 + uNight), pow(max(1. - y, 0.), 1.7) * streak * (.3 + .12 * uNight) * uA);
    return;
  }
  float arm = fract(a * .4775 + r * 2.3 - uT * .28);
  float line = smoothstep(.34, .2, arm) * smoothstep(0., .08, arm);
  float foam = smoothstep(.83, .89, arm) * smoothstep(.2, .5, sin(a * 11. + r * 23. - uT * 2.)) * smoothstep(.23, .27, r);
  float ring = smoothstep(.05, .02, abs(r - .93 - .03 * sin(a * 5. + uT * 1.4)));
  float edge = smoothstep(1., .8, r);
  vec3 col = mix(uCol * .28, uCol * (1.25 + uNight * .9), max(line, smoothstep(.3, 0., r) * (.6 + .4 * sin(uT * 2.))));
  col = mix(col, vec3(1.15, 1.2, 1.2) * (1. - uNight * .35), max(foam, ring));
  float al = max(max(line * .92, foam * .9) * edge, max(ring * .8, .55 * edge));
  gl_FragColor = vec4(col, al * uA);
}`,
  }));
  vortex.frustumCulled = false; vortex.renderOrder = 2;

  const N = 36, motes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial({ fog: false }), N);
  motes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); motes.frustumCulled = false;
  const birds = buildGulls(time, [[0, 0, 4, 6.5, 0.7], [0, 0, 5.5, 8.5, 0.55], [1, 0, 3.2, 10, 0.85], [0, 1, 6.5, 7.5, 0.48], [-1, 0, 4.8, 11.5, 0.62]], 1.7);

  const group = new THREE.Group(), dummy = new THREE.Object3D();
  group.add(vortex, motes, birds.mesh); group.visible = false;
  let cur: { x: number; z: number; k: number; color: number } | null = null, hex = -1;
  return {
    group,
    set(o: typeof cur) { cur = o; if (!o) group.visible = false; },
    update(t: number) {
      group.visible = !!cur && cur.k > 0.01;
      if (!cur || !group.visible) return;
      if (cur.color !== hex) {
        hex = cur.color;
        // màu phủ của cá thường khá tối/nhạt: đẩy cho rực để phát sáng
        const c = u.uCol.value.set(hex), hsl = { h: 0, s: 0, l: 0 };
        c.getHSL(hsl); c.setHSL(hsl.h, Math.max(0.85, hsl.s), 0.6);
        (motes.material as THREE.MeshBasicMaterial).color.copy(c).multiplyScalar(1.8);
      }
      const k = Math.min(1, cur.k);
      u.uA.value = k; u.uNight.value = ATMOS.night; u.uAt.value.set(cur.x, cur.z);
      motes.position.set(cur.x, 0, cur.z); birds.mesh.position.set(cur.x, 0, cur.z);
      birds.tint(1 - ATMOS.night * 0.55);
      birds.update(time.value);
      for (let i = 0; i < N; i++) {
        const life = (t * (0.22 + (i % 5) * 0.035) + i * 0.618) % 1, a = i * 2.4 + t * 0.6 + life * 3, r = 0.5 + ((i * 7) % 11) * 0.38 * (1 - life * 0.45);
        dummy.position.set(Math.cos(a) * r, 0.15 + life * (3 + (i % 4)), Math.sin(a) * r);
        dummy.scale.setScalar(0.11 * Math.sin(Math.PI * life) * k);
        dummy.updateMatrix(); motes.setMatrixAt(i, dummy.matrix);
      }
      motes.instanceMatrix.needsUpdate = true;
    },
  };
}
