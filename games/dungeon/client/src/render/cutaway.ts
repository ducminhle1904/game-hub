// Tường che nhân vật: tường và đồ treo nằm về phía camera thì hạ thấp (chỉ ở lượt vẽ màu, bóng vẫn đổ đủ), phần còn lọt vào giữa camera và người thì khoét chấm.
import * as THREE from 'three';

/** Uniform dùng chung cho mọi vật liệu của cảnh, Stage cập nhật mỗi khung. */
export const U = {
  time: { value: 0 },
  /** 0..1 đang ở cõi âm: bụi bay ngược lên */ rev: { value: 0 },
  me: { value: new THREE.Vector3() },
  /** me trong view-space */ meView: { value: new THREE.Vector3(0, 0, -30) },
  /** tâm các món đang được ôm hay đang bay, xa hẳn khi không có: không khoét chúng */ hold: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, -99, 0)) },
  /** hướng ngang từ tiêu điểm về camera */ camDir: { value: new THREE.Vector2(0.707, 0.707) },
  /** r = độ sáng phòng, g = tối chân tường */ field: { value: null as THREE.Texture | null },
  fieldBox: { value: new THREE.Vector4(0, 0, 1, 1) },
};
export const LOW_WALL = 1.05;

export const LOWER_PARS = /* glsl */ `
uniform vec3 uMe; uniform vec2 uCamDir;
float lowerK(vec3 o){ vec2 d = o.xz - uMe.xz; float fwd = dot(d, uCamDir), lat = abs(d.x * uCamDir.y - d.y * uCamDir.x);
  return smoothstep(-.9, 1.1, fwd) * (1. - smoothstep(19., 25., lat)); }`;
/** Thay project_vertex: hạ theo gốc của từng món nên cả đoạn tường đổi cùng nhau. */
export const LOWER_VERT = /* glsl */ `
mat4 cutM = modelMatrix;
#ifdef USE_BATCHING
cutM = modelMatrix * batchingMatrix;
#endif
vec3 cutO = cutM[3].xyz;
vec4 cutW = cutM * vec4(transformed, 1.0);
float cutK = lowerK(cutO);
if (cutO.y < .5) { vCap = cutK * step(${LOW_WALL}, cutW.y); cutW.y = mix(cutW.y, min(cutW.y, ${LOW_WALL}), cutK); }
else { cutW.xyz = mix(cutW.xyz, cutO, cutK); }
vWp = cutW.xyz;
vec4 mvPosition = viewMatrix * cutW;
gl_Position = projectionMatrix * mvPosition;`;

export const DITHER_PARS = /* glsl */ `
uniform vec3 uHold[4], uMeView;
bool held(vec3 p){ for (int i = 0; i < 4; i++) if (distance(p, uHold[i]) < 1.) return true; return false; }
float bayer4(vec2 p){ ivec2 i = ivec2(mod(p, 4.0)); int k = i.x + i.y * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[k] + .5) / 16.; }`;
export const DITHER_MAIN = /* glsl */ `
{ vec3 fv = -vViewPosition;
  if (fv.z > uMeView.z + 1.0 && vWp.y > .35 && !held(vWp)) {
    float dd = length((fv.xy * (uMeView.z / fv.z) - uMeView.xy) * vec2(1.25, .85));
    if (smoothstep(1.1, 2.2, dd) * .86 + .14 < bayer4(gl_FragCoord.xy)) discard;
  } }`;
