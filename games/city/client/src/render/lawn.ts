// Cỏ công viên, sân nhà: `buildGrass` của core rải trên một ô vuông rồi cho ô đó đi theo chỗ đang nhìn, nên cả thành phố chỉ tốn một ô. Chỗ nào mọc thì đọc ở ảnh nhìn từ trên do Worker vẽ.
import * as THREE from 'three';
import { buildGrass } from '@hub/core/render/grass.ts';
import { smooth } from '@hub/core/math.ts';
import { U } from './gfx.ts';

const SIDE = 46, TOP = 0.154;
export function buildLawn(color: THREE.Color) {
  const on = new THREE.PlaneGeometry(SIDE, SIDE).rotateX(-Math.PI / 2); { const c = new Float32Array(12); for (let i = 0; i < 4; i++) color.toArray(c, i * 3); on.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const tex = new THREE.DataTexture(new Uint8Array(1024 * 1024), 1024, 1024, THREE.RedFormat, THREE.UnsignedByteType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const own = { uLawn: { value: tex }, uSpot: { value: new THREE.Vector3() }, uLampMap: U.uLampMap, uLampK: U.uLampK, uNight: U.uNight, uCo: U.uCo };
  const g = buildGrass({ on, density: 9, height: 0.3, width: 0.085, seed: 5, vivid: 1, grow: () => 1, look: {
    pars: `uniform sampler2D uLawn, uLampMap; uniform vec3 uSpot; uniform float uLampK, uNight; uniform vec3 uCo; vec4 seatP, seatL; bool seated = false;
void seat() { if (seated) return; seated = true; seatP = aPlace; seatL = aLook; seatP.xz += ${SIDE}. * floor((uSpot.xy - seatP.xz) / ${SIDE}. + .5); seatP.y = ${TOP}; vec2 o = abs(seatP.xz - uSpot.xy) / ${SIDE}.; float k = textureLod(uLawn, seatP.xz * uLampK + .5, 0.).r; seatL.w *= k * uSpot.z * (1. - smoothstep(.4, .5, max(o.x, o.y))); if (k < .3) seatL.w = 0.; }
vec4 placeOf() { seat(); return seatP; } vec4 lookOf() { seat(); return seatL; }
#define aPlace placeOf()
#define aLook lookOf()`,
    color: 'diffuseColor.rgb *= uCo * .92 + uNight * vec3(3.6, 2.6, 1.5) * textureLod(uLampMap, vWp.xz * uLampK + .5, 0.).r;' /* đèn đường rọi cỏ y như rọi đất ở paint.ts */ } });
  const m = g.mesh.material as THREE.Material, f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, own); f.call(m, s, r); }; (m as THREE.MeshStandardMaterial).forceSinglePass = true; /* trong suốt và hai mặt thì three vẽ hai lượt, cỏ không ghi độ sâu nên một lượt là đủ */ g.mesh.name = 'cỏ'; let part = 1;
  const ROW = 128; let grown: Uint8Array = new Uint8Array(ROW * ROW); // ô nào có cỏ: quanh chỗ đang nhìn không có ô nào thì khỏi gửi cả vạt đi vẽ
  const any = (x: number, z: number) => { const at = (v: number) => Math.min(ROW - 1, Math.max(0, Math.floor((v * U.uLampK.value + 0.5) * ROW))), x1 = at(x + SIDE / 2), z1 = at(z + SIDE / 2); for (let j = at(z - SIDE / 2); j <= z1; j++) for (let i = at(x - SIDE / 2); i <= x1; i++) if (grown[j * ROW + i]) return true; return false; };
  return {
    mesh: g.mesh, count: g.count, mask(d: Uint8Array<ArrayBuffer>, cells: Uint8Array) { (tex.image as { data: Uint8Array<ArrayBuffer> }).data = d; tex.needsUpdate = true; grown = cells; },
    /** phần cỏ theo mức đồ hoạ */ amount(k: number) { part = k; g.amount(k); },
    /** cỏ lùn dần khi lùi ra xa rồi tắt hẳn, nên không thấy lúc nó mất */
    update(x: number, z: number, dist: number, dt: number) { const k = 1 - smooth(34, 62, dist); own.uSpot.value.set(x, z, k); g.mesh.visible = part > 0 && k > 0 && any(x, z); g.time.value += dt; },
  };
}
