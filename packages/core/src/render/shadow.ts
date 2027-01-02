// Bóng nắng: mềm dần theo khoảng cách tới vật che (sát chân thì sắc, tán cây hay mái cao thì mờ) và bóng mây trôi trên mặt đất.
// Vá đoạn tính nắng của three một lần cho cả trang, nên mọi vật liệu có sẵn đều được hưởng.
import * as THREE from 'three';
import { FAR_SUN } from './cascade.ts';

/**
 * Bóng mây của đèn hướng có đổ bóng. Vật liệu giữ chung đúng object này nên ghi vào là ăn ngay, không biên dịch lại.
 * `x, y`: mây đã trôi tới đâu (mét, `pipeline.ts` đẩy theo gió), `z`: 1 / cỡ đám mây, `w`: phần nắng bị che, 0 = không có mây.
 */
export const CLOUD = { x: 0, y: 0, z: 1 / 14, w: 0, /** gió, mét mỗi giây */ wind: [0.9, 0.5] as [number, number] };

/** Trên mức này `light.shadow.radius` là bề rộng vùng nửa tối lớn nhất (tính bằng ô bản đồ bóng); từ đây trở xuống vẫn là PCF 5 điểm của three. */
export const SOFT_FROM = 4;

const SOFT = `
		// Bản đồ bóng chỉ trả lời "có bị che không", nên đo chiều cao vật che bằng cách hỏi lại ở ba độ cao.
		float softShadow( sampler2DShadow map, vec3 c, vec2 px, float soft, vec2 slope ) {
			#define TAP( x, y, r, up ) texture( map, vec3( c.xy + vec2( x, y ) * px * r, c.z - up + clamp( dot( vec2( x, y ) * px * r, slope ), -0.02, 0.02 ) ) )
			float a = ( TAP( 0., 0., soft, 0. ) + TAP( .95, .3, soft, 0. ) + TAP( -.3, .95, soft, 0. ) + TAP( -.95, -.3, soft, 0. ) + TAP( .3, -.95, soft, 0. ) + TAP( .45, .45, soft, 0. ) + TAP( -.45, -.45, soft, 0. ) ) / 7.;
			if ( a > .999 || a < .001 ) return a; // sáng hẳn hay khuất hẳn thì khỏi dò thêm
			float b = ( TAP( 0., 0., soft, .004 ) + TAP( .75, -.35, soft, .004 ) + TAP( -.65, -.5, soft, .004 ) + TAP( -.1, .8, soft, .004 ) ) * .25;
			float d = ( TAP( 0., 0., soft, .014 ) + TAP( .75, -.35, soft, .014 ) + TAP( -.65, -.5, soft, .014 ) + TAP( -.1, .8, soft, .014 ) ) * .25;
			float r = mix( 1.4, soft * .85, clamp( ( ( 1. - b ) * .4 + ( 1. - d ) * .6 ) / max( 1. - a, .05 ), 0., 1. ) ), s = 0.;
			for ( int i = 0; i < 12; i ++ ) { vec2 v = vogelDiskSample( i, 12, 0.6 ); s += TAP( v.x, v.y, r, 0. ); }
			#undef TAP
			return s / 12.;
		}
`;
/** `cloudShade(at, toSun)`: phần nắng còn lại sau bóng mây, bóng lá */
export const CLOUD_PARS = `
uniform vec4 uCloud; vec3 leafSun;
float cloudHash( vec2 p ) { p = fract( p * vec2( .1031, .1137 ) ); p += dot( p, p.yx + 19.19 ); return fract( ( p.x + p.y ) * p.x ); }
float cloudNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( cloudHash( i ), cloudHash( i + vec2( 1., 0. ) ), f.x ), mix( cloudHash( i + vec2( 0., 1. ) ), cloudHash( i + 1. ), f.x ), f.y ); }
// rọi dọc theo tia nắng xuống mặt y = 0, nên bóng mây leo lên mái nhà và thân cây đúng hướng nắng
float cloudShade( vec3 at, vec3 toSun ) {
	if ( uCloud.w <= 0. ) return 1.;
	vec3 w = ( vec4( at, 0. ) * viewMatrix ).xyz + cameraPosition, l = ( vec4( toSun, 0. ) * viewMatrix ).xyz;
	vec2 p = ( w.xz - l.xz / max( l.y, .15 ) * w.y + uCloud.xy ) * uCloud.z;
	return 1. - uCloud.w * smoothstep( .47, .58, cloudNoise( p ) * .7 + cloudNoise( p * 2.7 + 5.3 ) * .3 );
}
`;
// `m.defines.LEAFY = '0.6'`: lá mỏng cho nắng xuyên qua, sáng rực khi nhìn ngược nắng. Mặt sau của lá bị chính nó che trong bản đồ bóng nên chừa lại nửa phần nắng chưa trừ bóng
const LEAF_OPEN = `		#ifdef LEAFY
			leafSun = directLight.color;
		#endif
		`;
const LEAF_LIT = `		{ float shade = cloudShade( geometryPosition, directLight.direction ); directLight.color *= shade;
		#ifdef LEAFY
			reflectedLight.directDiffuse += ( directLight.color + leafSun * shade ) * .5 * BRDF_Lambert( diffuseColor.rgb ) * float( LEAFY ) * ( .5 * saturate( dot( - geometryNormal, directLight.direction ) ) + 1.5 * pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 4. ) );
		#endif
		}
`;
/** Tầng bóng xa (`cascade.ts`). `near`: kết quả và toạ độ trong bản đồ gần; sát mép bản đồ gần thì chuyển dần sang bản đồ xa, nên không thấy ranh giới. */
const FAR_PARS = `
uniform highp sampler2DShadow tFarSun; uniform mat4 uFarSun; uniform vec4 uFarOn;
float farSun( float near, vec4 coord ) {
	if ( uFarOn.x < .5 ) return near;
	vec3 c = coord.xyz / coord.w, e = abs( c - .5 ) * 2.; float k = c.z > 1. ? 1. : smoothstep( .8, .97, max( e.x, e.y ) );
	if ( k <= 0. ) return near;
	vec3 f = ( uFarSun * vec4( c, 1. ) ).xyz; e = abs( f - .5 ) * 2.;
	if ( f.z > 1. || max( e.x, e.y ) >= 1. ) return mix( near, 1., k );
	float s = 0., px = uFarOn.y * 1.3; f.z -= uFarOn.z;
	s += texture( tFarSun, f ) * 2. + texture( tFarSun, f + vec3( px, px * .4, 0. ) ) + texture( tFarSun, f + vec3( - px * .4, px, 0. ) ) + texture( tFarSun, f - vec3( px, px * .4, 0. ) ) + texture( tFarSun, f - vec3( - px * .4, px, 0. ) );
	return mix( near, mix( s / 6., 1., smoothstep( .9, 1., max( e.x, e.y ) ) ), k );
}
`;
/** chỉ đèn hướng đầu tiên có bóng là nắng; ngoặc riêng vì three trải vòng lặp ra thành nhiều bản liền nhau */
const cascade = (line: string): string => `{ ${line.trim().replace('directLight.color *=', 'float sunIn =')}
		#if UNROLLED_LOOP_INDEX == 0
			if ( receiveShadow ) sunIn = farSun( sunIn, vDirectionalShadowCoord[ i ] );
		#endif
		directLight.color *= sunIn; }
`;
type Chunks = Pick<typeof THREE.ShaderChunk, 'shadowmap_pars_fragment' | 'lights_pars_begin' | 'lights_fragment_begin'>;
/** `far`: trang có tầng bóng xa (`PipelineOptions.farSun`). Trang không có thì không khai bản đồ đó: mỗi vật liệu chỉ được 16 chỗ đọc ảnh. Trả false khi mã nguồn của three đã khác, lúc đó nắng giữ nguyên như cũ. */
export function patchSun(chunks: Chunks = THREE.ShaderChunk, far = false): boolean {
  const src = chunks.shadowmap_pars_fragment, loop = chunks.lights_fragment_begin;
  if (src.includes('softShadow(')) return true;
  const head = 'float getShadow( sampler2DShadow shadowMap', body = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/;
  const sun = /directLight\.color \*= [^\n]*getShadow\( directionalShadowMap\[ i \][^\n]*\n/, lamp = /(getPointLightInfo\([\s\S]*?)(RE_Direct\( directLight,[^\n]*)/;
  if (!src.includes(head) || !body.test(src) || !sun.test(loop) || !lamp.test(loop) || !chunks.lights_pars_begin.includes('uniform vec3 ambientLightColor;')) return false;
  chunks.shadowmap_pars_fragment = src.replace(head, `${SOFT}\n\t\t${head}`).replace(body, (pcf) => `if ( shadowRadius > ${SOFT_FROM.toFixed(1)} ) {
					// độ dốc của mặt nhận bóng trong bản đồ bóng: lấy mẫu rộng trên mặt nghiêng mà không tự che
					vec3 du = dFdx( shadowCoord.xyz ), dv = dFdy( shadowCoord.xyz ); float det = du.x * dv.y - du.y * dv.x;
					vec2 slope = abs( det ) < 1e-14 ? vec2( 0. ) : vec2( dv.y * du.z - du.y * dv.z, du.x * dv.z - dv.x * du.z ) / det;
					shadow = softShadow( shadowMap, shadowCoord.xyz, texelSize, shadowRadius, slope );
				} else ${pcf}`);
  chunks.lights_pars_begin += CLOUD_PARS + (far ? FAR_PARS : '');
  // đèn điểm ngoài tầm: three vẫn tính trọn phần phản xạ rồi nhân với 0. Cảnh nhiều đuốc thì đó là phần lớn công tô
  chunks.lights_fragment_begin = loop.replace(sun, (l) => `\n${LEAF_OPEN}${far ? cascade(l) : l}${LEAF_LIT}`).replace(lamp, '$1if ( directLight.visible ) { $2 }');
  // object thường thì three chỉ chép tham chiếu khi tạo vật liệu: mọi vật liệu cùng đọc một chỗ
  for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon'] as const) Object.assign(THREE.ShaderLib[k].uniforms, { uCloud: { value: CLOUD } }, far ? { tFarSun: { value: FAR_SUN.map }, uFarSun: { value: FAR_SUN.matrix }, uFarOn: { value: FAR_SUN.on } } : {});
  return true;
}
