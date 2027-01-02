// Vật liệu nhân vật: màu nướng ở đỉnh, kênh alpha: dưới 0,1 là loại bề mặt (MATTER), từ 0,1 là độ tự phát sáng (mắt, đầu gậy).
// Mọi trạng thái (loé trắng, băng, cháy, ướt, dầu, đánh dấu, tan biến) là uniform, không biên dịch lại.
import * as THREE from 'three';
import { U } from './cutaway.ts';
import { moonLit } from './moon.ts';

/** trùng bảng MATTER ở packages/assets/tools/dungeon/polish.mjs; đồ dựng bằng code ghi vào alpha của màu đỉnh */
export const MATTER = { cloth: 0, metal: 0.01, skin: 0.02, bone: 0.03, hair: 0.04, leather: 0.05, eye: 0.06 } as const;

export interface ActorUniforms {
  uTime: { value: number }; uFlash: { value: number }; uFrost: { value: number }; uBurn: { value: number }; uWet: { value: number }; uOil: { value: number };
  uMark: { value: number }; uDissolve: { value: number }; uGlow: { value: THREE.Color }; uRim: { value: THREE.Color }; uGhost: { value: number }; uBlink: { value: number }; uDull: { value: number }; /** đứng ngoài ánh đèn: chỉ còn bóng đen và đôi mắt */ uShade: { value: number }; /** tự ấm lên ngần này, cho thú phe mình đứng dưới ánh đèn lạnh */ uWarm: { value: number }; /** hoá đá tới độ cao này (toạ độ xương), 0 = không */ uStone: { value: number }; /** thưa dần giữa hai mức cao này của hình gốc (x = mất hẳn, y = đặc) */ uFade: { value: THREE.Vector2 };
}
export const makeUniforms = (): ActorUniforms => ({
  uTime: { value: 0 }, uFlash: { value: 0 }, uFrost: { value: 0 }, uBurn: { value: 0 }, uWet: { value: 0 }, uOil: { value: 0 },
  uMark: { value: 0 }, uDissolve: { value: 0 }, uGlow: { value: new THREE.Color(0xffffff) }, uRim: { value: new THREE.Color(0x5566aa) }, uGhost: { value: 0 }, uBlink: { value: 0 }, uDull: { value: 0 }, uShade: { value: 0 }, uWarm: { value: 0 }, uStone: { value: 0 }, uFade: { value: new THREE.Vector2(-1e6, -1e5) },
});

export function actorMaterial(u: ActorUniforms, ghost = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, transparent: ghost, depthWrite: !ghost });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.uniforms.uSift = U.sift;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vBind;
uniform float uTime, uFlash, uFrost, uBurn, uWet, uOil, uMark, uDissolve, uGhost, uBlink, uDull, uShade, uWarm, uStone;
uniform vec2 uFade, uSift;
uniform vec3 uGlow, uRim;
float h3(vec3 p){ return fract(sin(dot(p, vec3(17.1, 113.5, 61.7))) * 43758.5); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      // alpha của màu đỉnh là loại bề mặt, không phải độ trong
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.rgb;
float glowK = vColor.a * step(.09, vColor.a), kind = floor(vColor.a * 100. + .5);
float metalK = float(kind == 1.), skinK = float(kind == 2.), boneK = float(kind == 3.), hairK = float(kind == 4.), hideK = float(kind == 5.), eyeK = float(kind == 6.);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), uDull) * (1. - uDull * .6);
if (vBind.y < uFade.y && h3(vec3(floor(gl_FragCoord.xy) + uSift * 7., 1.)) > smoothstep(uFade.x, uFade.y, vBind.y)) discard;
float cut = 0.;
if (uDissolve > 0.) { cut = n3(vBind*7.)*.7 + n3(vBind*19.)*.3; if (cut < uDissolve) discard; }
if (uOil > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .014, .03), uOil * smoothstep(.35, .6, n3(vBind*4.5)));
if (uWet > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.45, .65, 1.), uWet);
if (uFrost > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .66, .9) + .3*step(.72, n3(vBind*11.)), uFrost * .82);
float stoneK = uStone > 0. ? 1. - smoothstep(uStone - .12, uStone + .02, vBind.y) : 0.;
if (stoneK > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .39, .34) * (.8 + .4*n3(vBind*9.)) * (1. - .45*step(.9, n3(vBind*17.))), stoneK);
// tượng sắp vỡ: uStone 99..100 là mức nứt
if (uStone > 99.) diffuseColor.rgb *= 1. - .85 * step(abs(n3(vBind*4.5) - .5), (uStone - 99.) * .045);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness + .2 * float(kind == 0.) - .26 * metalK - .1 * skinK - .12 * hideK - .4 * eyeK;
roughnessFactor = mix(roughnessFactor, .16, max(max(uWet, uOil), uFrost));
if (stoneK > 0.) { roughnessFactor = mix(roughnessFactor, .95, stoneK); metalK *= 1. - stoneK; skinK *= 1. - stoneK; hairK *= 1. - stoneK; boneK *= 1. - stoneK; }`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalK * .55;')
      .replace('#include <opaque_fragment>', `
vec3 eyeV = normalize(vViewPosition), wn = inverseTransformDirection(normal, viewMatrix);
float fres = pow(1. - saturate(dot(normalize(normal), eyeV)), 2.6);
// kim loại: soi một chân trời vẽ sẵn (đất tối, dải sáng ngang, trời), nên luôn có mảng sáng tối rõ dù phòng ít đèn
if (metalK > 0.) { vec3 r = inverseTransformDirection(reflect(-eyeV, normal), viewMatrix); float sky = smoothstep(-.1, .06, r.y), band = sky * (1. - smoothstep(.1, .62, r.y));
  outgoingLight *= 1. - metalK * .3 * (1. - sky);
  outgoingLight += metalK * vColor.rgb * (.1 + .8 * band + .3 * smoothstep(.55, .95, r.y)) + metalK * sqrt(vColor.rgb) * .7 * smoothstep(.965, .99, dot(r, normalize(vec3(.35, .8, .45)))); }
// da: rìa ngả ấm như ánh sáng lọt qua; tóc: vành sáng vắt ngang; xương: mép ngả vàng nhạt
outgoingLight += skinK * vColor.rgb * vec3(1., .62, .5) * (.24 + .45 * fres) + eyeK * vColor.rgb * .3;
outgoingLight += boneK * vColor.rgb * vec3(1., .82, .55) * fres * .35;
if (hairK > 0.) { outgoingLight += hairK * (vColor.rgb * 1.1 + .03) * smoothstep(.3, 0., abs(wn.y - .55)) * .5; }
outgoingLight += uWarm * vColor.rgb * vec3(1., .42, .1);
outgoingLight += uRim * fres * .55;
outgoingLight = mix(outgoingLight, outgoingLight * .07 + vec3(.006, .003, .016) + uRim * fres * .16, uShade);
outgoingLight += vColor.rgb * glowK * uGlow * (2.6 + uShade * 2.) * (1. - stoneK);
outgoingLight += uFrost * (vec3(.35, .75, 1.) * fres * 1.5 + vec3(1.) * step(.965, n3(vBind*23. + floor(uTime*3.))) * .9);
outgoingLight += uWet * vec3(.25, .55, 1.) * fres * 1.2;
if (uBurn > 0.) { float f = n3(vBind*5. - vec3(0., uTime*6., 0.)); outgoingLight += uBurn * vec3(1., .32, .03) * (smoothstep(.55, .8, f)*1.7 + fres*1.6); }
outgoingLight += uMark * vec3(1., .72, .1) * fres * (1.8 + .8*sin(uTime*9.));
outgoingLight += uBlink * vec3(1., .25, .05) * 1.6;
outgoingLight = mix(outgoingLight, vec3(1.6), uFlash);
if (uDissolve > 0.) outgoingLight += vec3(.45, 1., .85) * smoothstep(.09, 0., cut - uDissolve) * 4.;
// uGhost: 1 hồn ma, 2 đồng đội ở cõi kia, 3 hình trong gương, 4 bóng ẩn
if (uGhost > 3.5) { outgoingLight = vec3(.06, .5, .26) * (.5 + outgoingLight * 2.) + vec3(.35, 1., .6) * fres * 1.5 + vColor.rgb * glowK * 3.; diffuseColor.a = .5 + fres * .45; }
else if (uGhost > 2.5) { outgoingLight = mix(outgoingLight, vec3(.18, .42, .9), .72) + vec3(.4, .7, 1.) * fres * .8; diffuseColor.a = .6; }
else if (uGhost > 1.5) { outgoingLight = mix(outgoingLight, vec3(.55, .5, .8), .35) + vec3(.6, .6, 1.) * fres * .6; diffuseColor.a = .36 + fres * .3; }
else if (uGhost > 0.) { outgoingLight = mix(outgoingLight, vec3(.4, .75, 1.), .7) + vec3(.5, .85, 1.) * fres * 1.4; diffuseColor.a = .28 + fres * .6; }
#include <opaque_fragment>`);
    moonLit(s);
  };
  m.customProgramCacheKey = () => `dungeon-actor${ghost ? '-ghost' : ''}`;
  return m;
}
