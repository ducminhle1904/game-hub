// Vân và độ bóng của mọi thứ trong nhà, vẽ bằng shader nên không tốn tam giác hay ảnh: gỗ, vải, da, đan cói, gạch, ván sàn, giấy dán tường... Mã chất liệu ở `_tag.x`, toạ độ dọc và ngang vân ở `color.a` và `_tag.yz` (xem build/trong.ts).
// Ghép vào vật liệu của roof.ts: `pars`, `vertex`, `fragPars`, `frag`, `cut`, `glow` nối sau đoạn có sẵn cùng tên.
import * as THREE from 'three';

const anh = (d: Uint8Array, w: number, h: number): THREE.DataTexture => { const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export const TRONG = {
  /** ảnh bóng sàn của tầng đang mở: gán vào uniform của vật liệu; `dat` thay ảnh mỗi khi mở tầng khác */
  dung: { uSan: { value: anh(new Uint8Array(1), 1, 1) as THREE.Texture }, /** góc nhỏ nhất, 1 / cỡ (mét) */ uSanO: { value: new THREE.Vector4(0, 0, 0, 0) }, uSanY: { value: -99 } },
  dat(s?: { w: number; h: number; x: number; z: number; y: number; d: Uint8Array }): void { if (!s) { TRONG.dung.uSanY.value = -99; return; } TRONG.dung.uSan.value.dispose(); TRONG.dung.uSan.value = anh(s.d, s.w, s.h); TRONG.dung.uSanO.value.set(s.x, s.z, 10 / s.w, 10 / s.h); TRONG.dung.uSanY.value = s.y; },
  pars: 'varying vec2 vVan; flat varying float vChat;',
  vertex: `vChat = _tag.w > 7.5 ? _tag.x : 0.; { vec2 q = vec2(color.a * 65535., _tag.y + _tag.z * 256.) - 32768.; vVan = q / (vChat > 31.5 ? 800. : 4000.); }`,
  fragPars: 'varying vec2 vVan; flat varying float vChat; uniform sampler2D uSan; uniform vec4 uSanO; uniform float uSanY;',
  frag: `float bong_ = 0., kim_ = 0., loe_ = 0., mem_ = 0., dac_ = 0.; if (vChat > .5) { vec2 q = vVan; float px = length(fwidth(q)) + 1e-5; vec3 C = diffuseColor.rgb;
#define GAN(a, b) (1. - smoothstep(a, b, px))
#define KE(d, w) clamp(((w) - (d)) / px + .5, 0., 1.)
  if (vChat < 31.5) { // đồ đạc
    if (vChat < 1.5) { float a = soft(vec2(q.x * 1.6, q.y * 34.) + 3.), b = soft(vec2(q.x * .7, q.y * 9.) + 17.); C *= 1. + GAN(.006, .03) * (a - .5) * .3 + (b - .5) * .26; bong_ = .22; }
    else if (vChat < 2.5) { float a = soft(q * 7.) - .5, t = sin(q.x * 900.) * sin(q.y * 900.); C *= 1. + a * .1 + GAN(.0015, .004) * t * .12; mem_ = .5; }
    else if (vChat < 3.5) { C *= .92 + .16 * soft(vec2(q.x * 3., q.y * 60.)); bong_ = .62; kim_ = .75; }
    else if (vChat < 4.5) bong_ = .72;
    else if (vChat < 5.5) loe_ = .22 + 2.1 * uNight;
    else if (vChat < 6.5) { float l = step(.35, fract(q.y * 26.)) * step(hash1(vec2(floor(q.y * 26.), 3.)) * .8, 1. - fract(q.x * 2.1)); C *= mix(.9, .55 + .9 * l, GAN(.006, .02)); loe_ = .85 - .3 * uNight; bong_ = .6; }
    else if (vChat < 7.5) { vec2 s = vec2(.21, .07), g = q / s; g.x += .5 * mod(floor(g.y), 2.); vec2 e = min(fract(g), 1. - fract(g)) * s; float n = hash1(floor(g) + 5.); C = mix(C * (.8 + .42 * n), vec3(.42, .38, .33) * .7, KE(min(e.x, e.y), .006) * GAN(.02, .06) * .8); }
    else if (vChat < 8.5) C *= .9 + .2 * soft(q * 11.);
    else if (vChat < 9.5) { C *= .86 + .28 * soft(q * 24.); mem_ = .3; }
    else if (vChat < 10.5) C *= 1. - GAN(.003, .012) * .1 * step(.6, fract(q.y * 90.));
    else if (vChat < 11.5) { C *= .94 + .12 * soft(q * 14.); bong_ = .5; mem_ = .15; }
    else if (vChat < 12.5) { vec2 g = q / .034; float h = mod(floor(g.x) + floor(g.y), 2.); C *= 1. + GAN(.008, .022) * ((h > .5 ? sin(fract(g.x) * 3.14) : sin(fract(g.y) * 3.14)) * .36 - .22); }
    else if (vChat < 13.5) { float f = soft(vec2(q.x * 9., q.y * 6. - uTime * 2.6)); C = mix(vec3(.9, .2, .03), vec3(1., .72, .22), f); loe_ = 1.1 + .9 * f; }
    else if (vChat < 14.5) bong_ = .85;
    else if (vChat < 15.5) { float t = fract((q.x - .13) / .34) * .34, i = floor(q.y / .06), n = hash1(vec2(i, floor((q.x - .13) / .34) + 3.)), a = .05 + .03 * n, nhan = step(a - .01, t) * step(t, a + .1), chu = step(a + .02, t) * step(t, a + .042) + step(a + .056, t) * step(t, a + .066), xa_ = GAN(.03, .09); vec3 N = mix(vec3(.74, .7, .58), C * vec3(.5, .9, 1.3) + .05, step(.62, n)); C = mix(mix(C, N, .3), mix(C, mix(N, C * .3, chu * step(.25, fract(q.y * 31.)) * GAN(.006, .02)), nhan), xa_); C *= 1. - .25 * step(.2, t) * step(t, .208) * xa_; bong_ = .25; } // hàng trên kệ: nhãn có chữ
  } else { // sàn và tường
    float S = vChat - 32.;
    if (S < 2.5) { float w = S < .5 ? .3 : S < 1.5 ? .085 : .16, r = q.y / w, k = floor(r), L = S < .5 ? 3.4 : 1.5, u = q.x / L + hash1(vec2(k, 7.)) * 3., n = hash1(vec2(k, floor(u))); vec2 e = vec2(min(fract(u), 1. - fract(u)) * L, min(fract(r), 1. - fract(r)) * w);
      C *= mix(1., (.78 + .4 * n) * (1. + (soft(vec2(q.x * 1.8, q.y * 42.) + n * 40.) - .5) * .3 * GAN(.006, .03)) * (1. - .55 * KE(min(e.x, e.y), .004)), GAN(w * .35, w * .9)) * (.92 + .16 * soft(q * .9)); bong_ = S < .5 ? .1 : .34; }
    else if (S < 3.5) { vec2 g = q / .33; float h = mod(floor(g.x) + floor(g.y), 2.); vec2 e = min(fract(g), 1. - fract(g)) * .33; C *= mix(.72, h > .5 ? 1.12 : .3, GAN(.1, .3)) * (1. - .3 * KE(min(e.x, e.y), .003)); bong_ = .5; }
    else if (S < 4.5) { vec2 g = q / .6; vec2 e = min(fract(g), 1. - fract(g)) * .6; C *= (.95 + .1 * hash1(floor(g) + 2.)) * (1. - .28 * KE(min(e.x, e.y), .005) * GAN(.02, .08)); bong_ = .5; }
    else if (S < 5.5) { vec2 s = vec2(.21, .1), g = q / s; g.x += .5 * mod(floor(g.y), 2.); vec2 e = min(fract(g), 1. - fract(g)) * s; C = mix(C * (.78 + .44 * hash1(floor(g) + 5.)), vec3(.36, .32, .27), KE(min(e.x, e.y), .006) * GAN(.02, .07) * .75); }
    else if (S < 6.5) { vec2 s = vec2(.95, .62), g = q / s; g.x += .5 * mod(floor(g.y), 2.); vec2 e = min(fract(g), 1. - fract(g)) * s; C *= (.86 + .26 * hash1(floor(g) + 5.)) * (.94 + .12 * soft(q * 5.)) * (1. - .42 * KE(min(e.x, e.y), .01) * GAN(.03, .1)); bong_ = .12; }
    else if (S < 7.5) { C *= .93 + .14 * soft(q * 26.) * GAN(.01, .04) + .06 * soft(q * 1.3); mem_ = .25; }
    else if (S < 8.5) { float a = soft(q * .8), b = soft(q * 4.); C *= .84 + .2 * a + .1 * b; vec2 e = min(fract(q / 3.), 1. - fract(q / 3.)) * 3.; C *= 1. - .35 * KE(min(e.x, e.y), .008) * GAN(.03, .1); bong_ = .2; }
    else if (S < 9.5) { float n = hash1(floor(q * 62.)), k = GAN(.008, .03); C *= mix(.97, n > .82 ? .62 : n < .1 ? 1.25 : 1., k); bong_ = .52; }
    else if (S < 10.5) C *= .965 + .07 * soft(q * 2.2); // vữa
    else if (S < 11.5) { vec2 g = vec2(q.x / .3, q.y / .42); g.x += .5 * mod(floor(g.y), 2.); vec2 f = fract(g) - .5; float d = abs(length(f * vec2(1.25, 1.)) - .32 - .07 * cos(atan(f.y, f.x) * 4.)), e = length(f) - .1; C *= mix(1., 1. + .2 * smoothstep(.05, .0, d) + .24 * smoothstep(.04, 0., e), GAN(.02, .07)); } // giấy dán tường hoa văn
    else if (S < 12.5) { float g = fract(q.x / .17); C *= mix(1., g < .5 ? 1.05 : .94, GAN(.05, .16)); } // giấy sọc
    else if (S < 13.5) { vec2 s = vec2(.15, .075), g = q / s; g.x += .5 * mod(floor(g.y), 2.); vec2 e = min(fract(g), 1. - fract(g)) * s; C *= 1. - .3 * KE(min(e.x, e.y), .003) * GAN(.01, .035); bong_ = .62; } // gạch men
    else if (S < 14.5) { vec2 s = vec2(.21, .07), g = q / s; g.x += .5 * mod(floor(g.y), 2.); vec2 e = min(fract(g), 1. - fract(g)) * s; C *= (.84 + .32 * hash1(floor(g) + 5.)) * (1. - .24 * KE(min(e.x, e.y), .006) * GAN(.02, .06)); } // tường gạch
    else if (S < 15.5) { vec2 f = vec2(fract(q.x / .56) * .56, q.y); float a = min(f.x, .56 - f.x), b = min(f.y - .14, .78 - f.y), e = min(a - .05, b); C *= 1. - .3 * smoothstep(.022, .0, abs(e)) * GAN(.012, .04) + .1 * smoothstep(.03, .05, e); bong_ = .25; } // ô pa-nô chân tường
    else if (S < 16.5) { float g = fract(q.x / .11); C *= 1. - .5 * KE(min(g, 1. - g) * .11, .012) * GAN(.02, .06); C *= .92 + .16 * hash1(vec2(floor(q.x / .11), 4.)); bong_ = .2; } // ván đứng, nan gỗ
    else if (S < 17.5) { vec3 D = mix(vec3(.3, .36, .3), vec3(.42, .58, .78), smoothstep(.9, 1.5, q.y + .2 * soft(q * 3.))); C = mix(D, vec3(.012, .015, .026), uNight); loe_ = mix(.34, .25, uNight); bong_ = .7 * uNight; } // kính cửa sổ nhìn từ trong: trời
    else if (S < 18.5) { float f = soft(vec2(q.x * 16., q.y * .6)); C *= .8 + .36 * f; mem_ = .4; } // rèm
    else if (S > 19.5) { float h = hash1(floor(C.rg * 900.)), z = floor(h * 50.), k3 = fract(h * 7.31), a = soft(vec2(q.x * 3.5 + z, h * 9.)), b = soft(vec2(q.x * 8. + z * 3., 2.)), hz = .38 + .2 * fract(h * 3.7); vec3 D; // tranh, mỗi bức một hạt: cảnh đồng, thuyền buồm, bình hoa
      if (k3 < .4) { vec3 sky_ = mix(vec3(.62, .56, .42), vec3(.36, .44, .5), q.y); D = mix(sky_, mix(vec3(.3, .36, .36), sky_, .35), smoothstep(-.01, .01, hz + .2 * a - q.y)); D = mix(D, vec3(.13, .17, .09) * (.8 + .6 * b), smoothstep(-.012, .012, hz - .06 + .1 * b - q.y)); D = mix(D, mix(vec3(.34, .3, .14), vec3(.3, .24, .14), h) * (.8 + .5 * soft(q * vec2(4., 22.) + z)), smoothstep(-.01, .01, hz - .12 - q.y)); }
      else if (k3 < .72) { vec2 p = q - vec2(.55 + .5 * h, hz); D = mix(vec3(.6, .5, .38), vec3(.3, .4, .48), smoothstep(hz, 1., q.y + .12 * a)); D = mix(D, mix(vec3(.12, .2, .24), vec3(.28, .36, .36), soft(q * vec2(5., 40.) + z)), smoothstep(-.006, .006, -p.y)); float buom = step(0., p.y - .02) * step(abs(p.x - .02) , .17 * (1. - p.y / .42)) * step(.012, abs(p.x)); D = mix(D, vec3(.66, .6, .48) * (.8 + .3 * step(p.x, 0.)), buom); D = mix(D, vec3(.16, .09, .05), step(abs(p.x), .15 - .3 * max(0., -p.y)) * step(-.07, p.y) * step(p.y, .012)); }
      else { vec2 p = q - vec2(.5 + .12 * h, .3); D = mix(vec3(.16, .13, .1), vec3(.3, .25, .18), q.y * (.7 + .5 * a)); D = mix(D, vec3(.34, .22, .13), step(q.y, .2)); D = mix(D, mix(vec3(.16, .26, .32), vec3(.5, .46, .38), step(.5, h)), step(length(p * vec2(1., .8)), .12)); for (int i = 0; i < 7; i++) { float t = float(i), e = hash1(vec2(z, t)); vec2 c = vec2(.5 + .12 * h, .58) + vec2(cos(t * 2.4), sin(t * 2.4)) * (.07 + .13 * e); D = mix(D, mix(vec3(.55, .22, .16), vec3(.6, .5, .3), hash1(vec2(t, z))) * (.75 + .5 * e), step(length(q - c), .05 + .035 * e)); } }
      C = D * (.9 + .2 * soft(q * 30.)); }
    else if (S < 19.5) { vec2 a = abs(q); float e = min(a.x, a.y); C *= .9 + .2 * soft(q * 30.) * GAN(.01, .04); vec2 g = fract(q / .24) - .5; float d = abs(g.x) + abs(g.y); C *= mix(1., d < .2 ? 1.3 : d < .32 ? .72 : 1., GAN(.02, .07)); mem_ = .35; } // thảm hoa văn
  }
  if (vIn.w > 8.5 && vIn.w < 9.5 && abs(vIn.y - uSanY) < .03) C *= 1. - .66 * texture2D(uSan, (vIn.xz - uSanO.xy) * uSanO.zw).r; // bóng quanh chân đồ và sát vách
  C *= 1. - .34 * uNight * smoothstep(.35, .85, max(C.r, max(C.g, C.b))); /* đêm: mặt sáng màu ngay dưới đèn không cháy trắng */
  diffuseColor.rgb = C; }`,
  cut: `if (bong_ > 0.) { roughnessFactor = mix(roughnessFactor, .24, bong_); metalnessFactor = kim_ * .55; }`,
  glow: `if (dac_ > .5) totalEmissiveRadiance = vec3(.40, .36, .31) * mix(.62, .3, uNight); else if (vChat > .5) totalEmissiveRadiance += diffuseColor.rgb * (.2 + .34 * (1. - smoothstep(.02, .22, dot(diffuseColor.rgb, vec3(.3, .59, .11))))) * (1. - uNight); /* ban ngày: sáng dội từ cửa sổ, để phòng trong bóng râm không chìm */ if (loe_ > 0.) totalEmissiveRadiance += diffuseColor.rgb * loe_; if (mem_ > 0.) { float f = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5); totalEmissiveRadiance += diffuseColor.rgb * f * mem_ * (.35 - .2 * uNight); }`,
};
