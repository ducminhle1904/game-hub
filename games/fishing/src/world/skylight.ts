// Màu trời theo hướng nhìn, một công thức cho cả vòm trời lẫn phản chiếu trên nước: hai bên luôn khớp nhau.
import { ATMOS } from './atmos.ts';
import { smooth } from '@hub/core/math.ts';

export const SKY = {
  skA: { value: ATMOS.horizon }, skB: { value: ATMOS.mid }, skC: { value: ATMOS.top },
  skSun: { value: ATMOS.sun }, skMoon: { value: ATMOS.moon }, skSunC: { value: ATMOS.sunColor }, skFogC: { value: ATMOS.fogColor },
  skNight: { value: 0 }, skClear: { value: 1 }, skFog: { value: 0 }, /** phần mặt trăng được chiếu sáng 0..1 */ skLit: { value: 1 },
  /** 0..1: mặt trời sát chân trời; skDip: đã lặn, hiện bóng Trái Đất */ skTw: { value: 0 }, skDip: { value: 0 },
};
/** Gọi mỗi khung sau applyEnv. */
export function syncSky(): void {
  SKY.skNight.value = ATMOS.night; SKY.skClear.value = 1 - ATMOS.overcast; SKY.skFog.value = ATMOS.fog;
  SKY.skLit.value = ATMOS.moonLit; SKY.skTw.value = ATMOS.twilight; SKY.skDip.value = 1 - smooth(-1, 5, ATMOS.sunEl);
}

/** `vec3 skyLight(vec3 d)`: d đã chuẩn hoá, y >= 0. Có quầng nắng, quầng trăng; KHÔNG có đĩa, sao, mây. */
export const SKY_GLSL = `
uniform vec3 skA, skB, skC, skSun, skMoon, skSunC, skFogC; uniform float skNight, skClear, skFog, skLit, skTw, skDip;
vec3 skyLight(vec3 d){
  float y = max(d.y, 0.);
  vec3 col = mix(skA, skB, smoothstep(0., .16, y)); col = mix(col, skC, smoothstep(.12, .55, y));
  // theo phương vị: phía mặt trời ấm, phía đối diện hồng tím, sát chân trời là bóng Trái Đất xanh xám
  float tw = skTw * skClear;
  if (tw > 0.) {
    float az = dot(d.xz, skSun.xz) / max(length(d.xz) * length(skSun.xz), 1e-4);
    float low = 1. - smoothstep(0., .34, y), toSun = max(az, 0.), anti = smoothstep(-.1, 1., -az), back = smoothstep(.1, 1., -az);
    col = mix(col, vec3(1., .46, .17), toSun * toSun * low * tw * .5);
    col = mix(col, vec3(.78, .36, .55), anti * smoothstep(.015, .09, y) * (1. - smoothstep(.09, .28, y)) * tw * .55);
    col = mix(col, vec3(.34, .32, .6), back * back * (1. - smoothstep(0., .17, y)) * tw * skDip * .45); // chuyển mềm, không thành mảng xám
  }
  float s = max(dot(d, skSun), 0.), up = smoothstep(-.08, .02, skSun.y) * skClear;
  col += (skSunC * vec3(1., .72, .5) * pow(s, 9.) * .35 + skSunC * pow(s, 90.) * .55) * up;
  float m = max(dot(d, skMoon), 0.);
  col += (vec3(.35, .45, .8) * pow(m, 60.) + vec3(.6, .7, 1.) * pow(m, 900.)) * .35 * skNight * skClear * skLit;
  return mix(col, skFogC, skFog * (1. - smoothstep(0., .45, y)));
}`;
