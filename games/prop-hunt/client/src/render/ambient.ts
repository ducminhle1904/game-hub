// Hạt không khí chạy hoàn toàn trên GPU, cuộn quanh tiêu điểm camera.
import * as THREE from 'three';
import type { Ambient } from '../../../shared/types.ts';
import { U } from './materials.ts';

interface Look { n: number; color: number[]; size: number; fall: number; sway: number; drift: number; add: boolean; twinkle: boolean }
const LOOKS: Record<Exclude<Ambient, 'none'>, Look> = {
  dust: { n: 220, color: [0xfff0c8], size: 0.07, fall: 0.08, sway: 0.5, drift: 0.12, add: true, twinkle: true },
  snow: { n: 900, color: [0xffffff], size: 0.13, fall: 1.5, sway: 0.7, drift: 0.5, add: false, twinkle: false },
  leaves: { n: 130, color: [0xe8883a, 0xd9552f, 0xf0b93f], size: 0.24, fall: 0.9, sway: 1.5, drift: 0.9, add: false, twinkle: false },
  petals: { n: 150, color: [0xffb7cf, 0xffe1ea], size: 0.17, fall: 0.7, sway: 1.3, drift: 0.8, add: false, twinkle: false },
  fireflies: { n: 90, color: [0xc8ff6a, 0xffe66a], size: 0.16, fall: -0.05, sway: 1.8, drift: 0.1, add: true, twinkle: true },
  embers: { n: 160, color: [0xff8a3a, 0xffc04a], size: 0.09, fall: -0.9, sway: 0.7, drift: 0.2, add: true, twinkle: true },
  stars: { n: 160, color: [0xbfe4ff, 0xffffff], size: 0.08, fall: 0.03, sway: 0.2, drift: 0.05, add: true, twinkle: true },
  rain: { n: 1100, color: [0xa9cbe8], size: 0.09, fall: 17, sway: 0, drift: 1.5, add: false, twinkle: false },
};
export class AmbientFx {
  readonly points: THREE.Points;
  private center = { value: new THREE.Vector3() };
  private px = { value: 1 };
  constructor(kind: Exclude<Ambient, 'none'>) {
    const L = LOOKS[kind], g = new THREE.BufferGeometry();
    const p = new Float32Array(L.n * 3), c = new Float32Array(L.n * 3), s = new Float32Array(L.n), col = new THREE.Color();
    for (let i = 0; i < L.n; i++) {
      p[i * 3] = Math.random() * 44; p[i * 3 + 1] = Math.random() * 14; p[i * 3 + 2] = Math.random() * 44; s[i] = Math.random();
      col.set(L.color[i % L.color.length]).toArray(c, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uCenter: this.center, uPx: this.px }, transparent: true, depthWrite: false, blending: L.add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
      vertexShader: `uniform float uTime, uPx; uniform vec3 uCenter; attribute float seed; varying vec3 vC; varying float vA; varying float vR;
void main(){ vec3 p = position; float t = uTime + seed*60.;
 p.y -= uTime*${L.fall.toFixed(2)}*(.7+seed*.6); p.x += uTime*${L.drift.toFixed(2)} + sin(t*.9+seed*20.)*${L.sway.toFixed(2)}; p.z += cos(t*.7+seed*31.)*${L.sway.toFixed(2)};
 vec3 box = vec3(44.,14.,44.); vec3 o = uCenter - vec3(22.,1.,22.); p = mod(p - o, box) + o;
 vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = ${L.size.toFixed(2)}*(.6+seed*.8)*uPx/-mv.z;
 vec2 e = abs(p.xz-uCenter.xz)/22.; vA = (1.-smoothstep(.7,1.,max(e.x,e.y)))*${L.twinkle ? '(.35+.65*abs(sin(t*1.3)))' : '.92'}; vC = color; vR = t*2.; }`,
      fragmentShader: `varying vec3 vC; varying float vA; varying float vR; void main(){ vec2 q = gl_PointCoord-.5; ${kind === 'leaves' || kind === 'petals'
        ? 'float c=cos(vR),s=sin(vR); q=mat2(c,-s,s,c)*q; if(abs(q.x)*(1.5+.6*sin(vR))+abs(q.y)>.42) discard; gl_FragColor=vec4(vC,vA);'
        : kind === 'rain' ? 'if(abs(q.x)>.05) discard; gl_FragColor=vec4(vC,vA*.5);' : 'float d=length(q); if(d>.5) discard; gl_FragColor=vec4(vC, vA*smoothstep(.5,.12,d));'} 
#include <colorspace_fragment>
}`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5;
    // hạt bay vài điểm ảnh mỗi khung: gộp khung tưởng là nhiễu rồi xoá mất
    this.points.userData.quick = 'true';
  }
  update(focus: THREE.Vector3, cam: THREE.PerspectiveCamera, h: number): void { this.center.value.copy(focus); this.px.value = h / Math.tan((cam.fov * Math.PI) / 360); }
  dispose(): void { this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose(); this.points.removeFromParent(); }
}
