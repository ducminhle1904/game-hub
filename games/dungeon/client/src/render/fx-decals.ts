// Mọi hình vẽ trên sàn: vết cháy, vết nứt, vòng phép, vũng dầu, lửa, suối, sương giá, sóng xung kích, vòng ngắm.
// Một lô instanced cho lớp trộn thường, một cho lớp cộng sáng.
import * as THREE from 'three';
import type { Drift } from '@hub/core/render/motion.ts';

/** vòng và dải ngắm của chính mình: sẵn sàng thì lam, đang hồi thì xám và đứng yên. Không đỏ, không cam: hai màu đó là vùng nguy hiểm */
export const AIM_INK = { ok: 0x70d8ff, wait: 0x9aa4b4 };
export const DE = { SCORCH: 0, CRACK: 1, RUNE: 2, OIL: 3, FIRE: 4, WATER: 5, FROST: 6, SHOCK: 7, AIM: 8, RAYS: 9, BLOB: 10, RING: 11, RAIN: 12, CONE: 13, MIST: 14 } as const;

const VERT = /* glsl */ `
attribute vec4 iA, iB, iC;
varying vec2 q; varying vec4 vColor; varying float vType, vAge, vSeed, vR;
void main(){
  q = position.xz; vColor = iC; vType = iB.x; vAge = iB.y; vSeed = iB.z; vR = iA.w;
  float c = cos(iB.w), s = sin(iB.w);
  vec2 p = mat2(c, s, -s, c) * position.xz * iA.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(iA.x + p.x, iA.y, iA.z + p.y, 1.);
}`;
const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 q; varying vec4 vColor; varying float vType, vAge, vSeed, vR;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float px = 0.; // một điểm ảnh rộng bao nhiêu trong hình này
// nét mảnh hơn một điểm ảnh thì vẽ rộng ra và nhạt đi, không thì đứt thành chấm
float line(float d, float w){ float k = max(w, px*2.2); return smoothstep(k, k*.35, abs(d)) * w/k; }
float rune(float i){ return step(.55, noise(vec2(mod(i, 48.), 19.)*.83 + 3.)); }
void main(){
  float r = length(q), an = atan(q.y, q.x), t = uTime, a = 0.; px = fwidth(r); float turn = max(fwidth(q.x), fwidth(q.y)) / max(r, .05); vec3 c = vColor.rgb; int k = int(vType + .5);
  vec2 w = q * vR; float n = noise(w*2.2 + vSeed*37.), n2 = noise(w*5.5 - vSeed*11.);
  float edge = r + (n - .5)*.32 + (n2 - .5)*.12;
  if (k == 0) { a = smoothstep(1., .25, edge) * (.75 + .25*n2); }
  else if (k == 1) { float s = an*1.6 + (n - .5)*1.6 + (n2-.5)*.5; float spokes = line(sin(s*3.5 + vSeed*9.), .16*(1.15 - r));
    a = max(spokes * smoothstep(1., .5, r), line(r - .38 - (n-.5)*.35, .045)*step(.45, n2)); a = max(a, smoothstep(.3, .05, edge)*.8); }
  else if (k == 2) { float spin = an + t*.9 + vSeed; a = line(r - .95, .028) + line(r - .82, .014) + line(r - .42, .018);
    float s = spin*7.6394, f = fract(s), g = mix(rune(floor(s)), rune(floor(s) + (f < .5 ? -1. : 1.)), clamp(.5 - min(f, 1. - f) / (turn*7.6394 + 1e-4), 0., .5)) * smoothstep(.045 + px, .045 - px, abs(r - .885)); a += g;
    float tri = max(line(r*cos(mod(an - t*.7, 2.0944) - 1.0472) - .36, .012), line(r*cos(mod(an + t*.5 + 1.0472, 2.0944) - 1.0472) - .36, .012)) * step(r, .82); a += tri;
    a = clamp(a, 0., 1.) + .1*smoothstep(1., .2, r); c += .35*g; }
  else if (k == 3) { a = smoothstep(1., .93, edge) * .94; vec2 p = w*1.4 + vec2(sin(t*.5 + w.y), cos(t*.4 + w.x))*.35; float m = noise(p);
    c = vec3(.035, .026, .045) + .18*smoothstep(.5, .9, noise(p*1.7 + 4.)) * vec3(.45 + .4*sin(m*9.), .35, .55 + .35*cos(m*11.)) + vec3(.2)*smoothstep(.8, .86, noise(p*2.6 - t*.15));
    c += vec3(.16, .11, .2) * smoothstep(.13, 0., abs(edge - .88)); }
  else if (k == 4) { float f = noise(w*1.8 + vec2(0., -t*2.2)) * .6 + noise(w*4.3 + vec2(t*1.3, t*.7)) * .4;
    a = smoothstep(1., .55, edge) * (.3 + .7*smoothstep(.2, .9, f)); c = mix(vec3(.8, .1, .01), vec3(1., .66, .14), smoothstep(.3, .9, f)); }
  else if (k == 5) { float rip = sin(r*vR*7. - t*4.) * .5 + .5; float rip2 = sin(length(q - vec2(.35, -.2))*vR*9. - t*5.);
    a = smoothstep(1., .9, edge) * (.34 + .3*pow(rip, 6.) + .14*max(0., rip2)) + line(r - .96 - (n-.5)*.05, .03);
    c += vec3(.5)*pow(rip, 8.) + .25*smoothstep(.72, .9, noise(w*3. + t*.8)); }
  else if (k == 6) { float v = abs(noise(w*1.7 + vSeed*5.) - noise(w*1.7 + 19.));
    a = smoothstep(1.05, .55, edge) * (.42 + .5*smoothstep(.07, 0., v) + .22*smoothstep(.65, .95, noise(mat2(.8, -.6, .6, .8)*w*9.))); c += .35*smoothstep(.07, 0., v); }
  else if (k == 7) { a = smoothstep(.3, 0., abs(r - .84)) * smoothstep(.5, .86, r) + line(r - .86, .05); a *= smoothstep(1., .93, r); c += .4*line(r - .86, .03); }
  else if (k == 8) { a = line(r - .96, .035) + smoothstep(.25 + turn*3.8197, .25 - turn*3.8197, abs(fract(an*3.8197 + t*.6 - .25) - .5)) * line(r - .84, .034) + .1*step(r, .96);
    a += line(min(abs(q.x), abs(q.y)), .034) * step(.62, r) * step(r, 1.); }
  else if (k == 9) { float ray = pow(abs(sin(an*9. + t*.6)), 5.) * .7 + pow(abs(sin(an*5. - t*.4)), 9.);
    a = ray * smoothstep(1., .15, r) + smoothstep(.45, 0., r)*.8 + line(r - .94, .04); }
  else if (k == 10) { a = smoothstep(1., .1, r); }
  else if (k == 11) { a = line(r - .9, .09); }
  else if (k == 14) { float m = noise(w*1.3 + vSeed*23. - q*vAge*1.5)*.65 + noise(w*3.1 + vec2(uTime*.4, 0.))*.35;
    a = smoothstep(1., .2, edge) * smoothstep(.22, .8, m); }
  else if (k == 13) { float h = abs(atan(q.x, q.y)); float e = line((h - vAge)*r*vR, .16);
    a = step(h, vAge) * ((vSeed < 0. ? 0. : .14 + .16*smoothstep(.2, 1., r)) + line(r - .93, .03) + max(vSeed, 0.)*pow(.5 + .5*sin(r*vR*4. - t*9.), 6.)*.7) + e*step(r, .96); a *= smoothstep(.04, .16, r); }
  else { a = line(r - .96, .03)*.8 + .12*smoothstep(1., .6, r);
    vec2 g = w*1.6; vec2 id = floor(g); float ph = fract(hash(id) - t*1.7); vec2 o = fract(g) - .5 - (vec2(hash(id+3.), hash(id+7.)) - .5)*.5;
    a += line(length(o) - ph*.45, .07) * (1. - ph) * step(r, .95); }
  a = clamp(a, 0., 1.) * vColor.a * smoothstep(1., .93, r);
  if (a < .004) discard;
  gl_FragColor = vec4(c, a);
}`;

/** vòng bám nhân vật đi theo nhân vật chứ không theo sàn: RING, AIM chỉ phần viền, RUNE gần cả hình. Vòng đang nở thì thôi */
const DRIFT: Drift = {
  vertex: /* glsl */ `
attribute vec4 iA, iB; attribute vec2 iGo; varying vec2 q; varying float vType;
void main(){ q = position.xz; vType = iB.x; float c = cos(iB.w), s = sin(iB.w); vec2 p = mat2(c, s, -s, c) * position.xz * iA.w; vec4 w = vec4(iA.x + p.x, iA.y, iA.z + p.y, 1.);
  gl_Position = projectionMatrix * viewMatrix * w; vNow = uEye * w; vOld = uEyeWas * (w - vec4(iGo.x, 0., iGo.y, 0.)); }`,
  on: 'varying vec2 q; varying float vType; bool on(){ float r = length(q); int k = int(vType + .5); return r < 1. && r > (k == 11 ? .8 : k == 8 ? .78 : k == 2 ? .38 : 9.); }',
};
/** mét; xa hơn là vòng của người khác */ const NEXT = 1.5;

export class Decals {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute;
  private n = 0; private cap: number; private tmp = new THREE.Color();
  readonly time = { value: 0 };
  /** quãng mỗi hình đi từ khung trước; khung trước có gì: x, z, loại */ private go: THREE.InstancedBufferAttribute | null = null; private was = new Float32Array(0); private had = 0;
  /** `follow`: lô này bám theo nhân vật */
  constructor(cap: number, additive: boolean, order: number, follow = false) {
    this.cap = cap;
    const q = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    const make = (name: string) => { const x = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); x.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(name, x); return x; };
    this.a = make('iA'); this.b = make('iB'); this.c = make('iC');
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: this.time }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    if (follow) { this.go = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); this.go.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute('iGo', this.go); this.was = new Float32Array(cap * 3); this.mesh.userData.drift = DRIFT; }
  }
  begin(): void { this.n = 0; }
  push(x: number, y: number, z: number, r: number, type: number, color: number, alpha: number, seed = 0, rot = 0, age = 0): void {
    if (this.n >= this.cap || alpha <= 0) return;
    const k = this.n++ * 4, a = this.a.array, b = this.b.array, c = this.c.array;
    a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = r;
    b[k] = type; b[k + 1] = age; b[k + 2] = seed; b[k + 3] = rot;
    this.tmp.setHex(color); c[k] = this.tmp.r; c[k + 1] = this.tmp.g; c[k + 2] = this.tmp.b; c[k + 3] = alpha;
  }
  /** Hình cùng loại gần nhất ở khung trước là chính nó. */
  private follow(go: THREE.InstancedBufferAttribute): void {
    const { was, n } = this, a = this.a.array, b = this.b.array;
    for (let i = 0; i < n; i++) {
      let near = NEXT * NEXT, x = 0, z = 0;
      for (let j = 0; j < this.had; j++) { const dx = a[i * 4] - was[j * 3], dz = a[i * 4 + 2] - was[j * 3 + 1], d = dx * dx + dz * dz; if (d < near && was[j * 3 + 2] === b[i * 4]) { near = d; x = dx; z = dz; } }
      go.setXY(i, x, z);
    }
    for (let i = 0; i < n; i++) { was[i * 3] = a[i * 4]; was[i * 3 + 1] = a[i * 4 + 2]; was[i * 3 + 2] = b[i * 4]; }
    this.had = n; go.needsUpdate = true;
  }
  end(): void {
    this.geo.instanceCount = this.n;
    if (this.go) this.follow(this.go);
    for (const x of [this.a, this.b, this.c]) { x.clearUpdateRanges(); x.addUpdateRange(0, this.n * 4); x.needsUpdate = true; }
  }
}
