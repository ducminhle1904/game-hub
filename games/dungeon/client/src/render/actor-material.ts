// Vật liệu nhân vật: màu nướng ở đỉnh, kênh alpha = tự phát sáng (mắt, đầu gậy).
// Mọi trạng thái (loé trắng, băng, cháy, ướt, dầu, đánh dấu, tan biến) là uniform, không biên dịch lại.
import * as THREE from 'three';

export interface ActorUniforms {
  uTime: { value: number }; uFlash: { value: number }; uFrost: { value: number }; uBurn: { value: number }; uWet: { value: number }; uOil: { value: number };
  uMark: { value: number }; uDissolve: { value: number }; uGlow: { value: THREE.Color }; uRim: { value: THREE.Color }; uGhost: { value: number }; uBlink: { value: number }; uDull: { value: number }; /** đứng ngoài ánh đèn: chỉ còn bóng đen và đôi mắt */ uShade: { value: number }; /** hoá đá tới độ cao này (toạ độ xương), 0 = không */ uStone: { value: number }; /** thưa dần giữa hai mức cao này của hình gốc (x = mất hẳn, y = đặc) */ uFade: { value: THREE.Vector2 };
}
export const makeUniforms = (): ActorUniforms => ({
  uTime: { value: 0 }, uFlash: { value: 0 }, uFrost: { value: 0 }, uBurn: { value: 0 }, uWet: { value: 0 }, uOil: { value: 0 },
  uMark: { value: 0 }, uDissolve: { value: 0 }, uGlow: { value: new THREE.Color(0xffffff) }, uRim: { value: new THREE.Color(0x5566aa) }, uGhost: { value: 0 }, uBlink: { value: 0 }, uDull: { value: 0 }, uShade: { value: 0 }, uStone: { value: 0 }, uFade: { value: new THREE.Vector2(-1e6, -1e5) },
});

export function actorMaterial(u: ActorUniforms, ghost = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, transparent: ghost, depthWrite: !ghost });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vBind;
uniform float uTime, uFlash, uFrost, uBurn, uWet, uOil, uMark, uDissolve, uGhost, uBlink, uDull, uShade, uStone;
uniform vec2 uFade;
uniform vec3 uGlow, uRim;
float h3(vec3 p){ return fract(sin(dot(p, vec3(17.1, 113.5, 61.7))) * 43758.5); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      // alpha của màu đỉnh là độ phát sáng, không phải độ trong
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vColor.rgb;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), uDull) * (1. - uDull * .6);
if (vBind.y < uFade.y && h3(vec3(floor(gl_FragCoord.xy), 1.)) > smoothstep(uFade.x, uFade.y, vBind.y)) discard;
float cut = 0.;
if (uDissolve > 0.) { cut = n3(vBind*7.)*.7 + n3(vBind*19.)*.3; if (cut < uDissolve) discard; }
if (uOil > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02, .014, .03), uOil * smoothstep(.35, .6, n3(vBind*4.5)));
if (uWet > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.45, .65, 1.), uWet);
if (uFrost > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .66, .9) + .3*step(.72, n3(vBind*11.)), uFrost * .82);
float stoneK = uStone > 0. ? 1. - smoothstep(uStone - .12, uStone + .02, vBind.y) : 0.;
if (stoneK > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.4, .39, .34) * (.8 + .4*n3(vBind*9.)) * (1. - .45*step(.9, n3(vBind*17.))), stoneK);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .16, max(max(uWet, uOil), uFrost));\nif (stoneK > 0.) roughnessFactor = mix(roughnessFactor, .95, stoneK);')
      .replace('#include <opaque_fragment>', `
float fres = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
outgoingLight += uRim * fres * .55;
outgoingLight = mix(outgoingLight, outgoingLight * .07 + vec3(.006, .003, .016) + uRim * fres * .16, uShade);
outgoingLight += vColor.rgb * vColor.a * uGlow * (2.6 + uShade * 2.) * (1. - stoneK);
outgoingLight += uFrost * (vec3(.35, .75, 1.) * fres * 1.5 + vec3(1.) * step(.965, n3(vBind*23. + floor(uTime*3.))) * .9);
outgoingLight += uWet * vec3(.25, .55, 1.) * fres * 1.2;
if (uBurn > 0.) { float f = n3(vBind*5. - vec3(0., uTime*6., 0.)); outgoingLight += uBurn * vec3(1., .32, .03) * (smoothstep(.55, .8, f)*1.7 + fres*1.6); }
outgoingLight += uMark * vec3(1., .72, .1) * fres * (1.8 + .8*sin(uTime*9.));
outgoingLight += uBlink * vec3(1., .25, .05) * 1.6;
outgoingLight = mix(outgoingLight, vec3(1.6), uFlash);
if (uDissolve > 0.) outgoingLight += vec3(.45, 1., .85) * smoothstep(.09, 0., cut - uDissolve) * 4.;
// uGhost: 1 hồn ma, 2 đồng đội ở cõi kia, 3 hình trong gương, 4 bóng ẩn
if (uGhost > 3.5) { outgoingLight = vec3(.06, .5, .26) * (.5 + outgoingLight * 2.) + vec3(.35, 1., .6) * fres * 1.5 + vColor.rgb * vColor.a * 3.; diffuseColor.a = .5 + fres * .45; }
else if (uGhost > 2.5) { outgoingLight = mix(outgoingLight, vec3(.18, .42, .9), .72) + vec3(.4, .7, 1.) * fres * .8; diffuseColor.a = .6; }
else if (uGhost > 1.5) { outgoingLight = mix(outgoingLight, vec3(.55, .5, .8), .35) + vec3(.6, .6, 1.) * fres * .6; diffuseColor.a = .36 + fres * .3; }
else if (uGhost > 0.) { outgoingLight = mix(outgoingLight, vec3(.4, .75, 1.), .7) + vec3(.5, .85, 1.) * fres * 1.4; diffuseColor.a = .28 + fres * .6; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `dungeon-actor${ghost ? '-ghost' : ''}`;
  return m;
}
