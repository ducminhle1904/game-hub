// Hậu kỳ chung. Cảnh vẽ vào bộ đệm HDR ở mật độ của mức; che khuất, ánh sáng dội, bloom, không khí tính ở nửa độ phân giải trở xuống;
// mọi bước chỉnh hình gộp vào một lượt; cuối cùng phóng nét lên đúng cỡ canvas. Công thức ở shaders.ts.
import * as THREE from 'three';
import { Shader, Target, hasFloat, rawTexture, samplesFor, takeOver, type Format, type Value } from './gl.ts';
import { HIZ, PAST } from './mirror.ts';
import { BURSTS, Flare } from './flare.ts';
import * as S from './shaders.ts';
import { LIT } from './particles.ts';
import { LampMaps, MAP_FAR, MAP_NEAR, MAP_TAN, type LampMapOptions } from './lampmap.ts';
import { CLOUD } from './shadow.ts';
import { farOf } from './cascade.ts';
import type { Job, Stream } from './stream.ts';
import { SIFT, Temporal, TILE, siftAt } from './temporal.ts';

export interface Ao {
  /** màu của chỗ khuất hẳn */ color: number;
  /** tầm che khuất, mét */ radius: number; /** số mũ: lớn là đậm */ power: number;
  /** bề dày đoán cho mọi vật (mét): mỏng thì chân bàn, cành cây không che cả mảng sau lưng */ thickness: number;
  /** tầm ánh sáng dội, mét */ reach: number; /** cường độ ánh sáng dội từ bề mặt và chỗ tự sáng bên cạnh, 0 = tắt */ bounce: number;
  /** độ sáng của mép lồi, 0 = tắt */ edge: number;
  /** bóng đổ từ đèn điểm (đuốc, lửa, phép), 0 = tắt. Đèn lấy tự động từ cảnh và từ `air.extra` */ lamps?: number;
  /** vài ngọn đầu có bóng thật, dài và mềm dần; không có thì bóng chỉ dò trên màn hình nên ngắn. Cần `lamps` */ maps?: Omit<LampMapOptions, 'size'> & { /** bề rộng ngọn lửa, mét: lớn thì bóng mềm */ flame: number };
  /** bóng chạm của nắng hay trăng (đèn `DirectionalLight` sáng nhất): vài bước dò ngắn trên màn hình, nối chân vật với bóng đổ của nó */
  contact?: { /** tia dài chừng này, mét */ length: number; /** độ đậm 0..1 */ strength: number; /** xa hơn chừng này thì thôi, mét */ far: number; /** bề dày đoán cho vật che, mét */ thickness: number };
  /** mặt nước ở độ cao này: vật chìm bên dưới nhạt dần bóng khuất theo độ sâu */ water?: number;
}
export interface Bloom { intensity: number; threshold: number; smoothing: number; /** 0..1: phần của các tầng rộng */ radius: number }
/** Đèn có quầng sáng. `PointLight` của cảnh được tự lấy, đây là cho đèn mà game tự tính trong shader. */
export interface Lamp { position: THREE.Vector3; color: THREE.Color; intensity: number; /** tầm, mét */ distance: number }
/** Không khí có bụi, sương: đèn có quầng, nắng xuyên kẽ thành vệt. */
export interface Air {
  /** độ sáng của quầng quanh đèn, 0 = tắt. Đèn phụ không có thân đèn thì đặt `light.userData.halo = 0`, số khác là hệ số riêng */ lamps: number; extra?: readonly Lamp[];
  /** sương bị vật che nắng thành vệt, theo bản đồ bóng của `light` */
  sun?: {
    light: THREE.DirectionalLight; /** đặc mỗi mét */ density: number; /** tầm xa, mét */ far: number;
    /** cao hơn mức này thì loãng dần, mỗi mét bớt `thin` */ top: number; thin: number;
    /** 0..1: càng lớn càng chỉ thấy khi nhìn về phía nắng */ focus: number; /** viền sáng của vệt nắng */ glow: number;
  };
  /** sương là là mặt đất, trôi theo gió của `CLOUD`, bắt màu đèn ở gần. Đọc lại mỗi khung nên đổi theo giờ, theo map được; `density` 0 = không có */
  mist?: { /** đáy lớp sương, mét */ base: number; /** bề dày, mét */ height: number; /** đặc mỗi mét */ density: number; color: THREE.Color; /** cỡ một cuộn sương, mét */ size: number; /** 0..1 phần sương trải đều, còn lại mới cuộn thành đám. Nhìn xuống vực thấy loang lổ thì tăng */ even?: number };
}
/** Mắt quen dần với sáng tối (`EYE` ở shaders.ts): khung tối thì tự nâng độ phơi sáng, khung chói thì hạ. Nhân thêm vào `toneMappingExposure` của game. */
export interface Eye {
  /** độ sáng trung bình của khung (màu tuyến tính, trước khi nén sáng) được coi là vừa mắt: hệ số ở đó bằng 1 */ key: number;
  /** 0..1: bù chừng nào phần lệch. 1 = khung nào cũng sáng như nhau, mất hẳn ngày và đêm */ amount: number;
  /** hệ số không ra ngoài khoảng này */ min: number; max: number;
  /** giây để đi được chừng hai phần ba quãng: mắt quen chỗ tối chậm hơn quen chỗ sáng */ brighten: number; darken: number;
}
/** phần quãng đi được trong `dt` giây khi cần `sec` giây cho hai phần ba quãng; không phụ thuộc số khung mỗi giây */
export const pace = (dt: number, sec: number): number => (sec <= 0 ? 1 : 1 - Math.exp(-Math.max(0, dt) / sec));
/** hệ số mà khung sáng `l` cần, cùng công thức với `EYE` */
export const eyeWant = (e: Eye, l: number): number => Math.min(e.max, Math.max(e.min, (e.key / Math.max(l, 1e-3)) ** e.amount));
/** Chỉnh màu của game. `glsl` có hàm `void mainImage(const in vec4 i, const in vec2 uv, out vec4 o)` chạy trên màu sRGB, tự khai báo uniform. */
export interface Grade { glsl: string; uniforms?: Record<string, { value: Value }> }
export interface PostOptions {
  /** số mẫu khử răng cưa */ msaa: number;
  /** `steps`: số bước dò mỗi phía, `mapSize`: cạnh bản đồ bóng của đuốc, 0 = không có */ ao: (Ao & { steps: number; mapSize: number }) | null; bloom: Bloom | null; air: Air | null; /** tự chỉnh độ phơi sáng, null = tắt */ eye: Eye | null;
  /** độ nổi khối: chỗ sáng hơn vùng quanh nó thì sáng thêm, 0 = tắt */ clarity: number; /** mờ mép trên và dưới như chụp mô hình */ tilt: boolean; /** giữ màu và độ sâu cho `mirror.ts` */ mirror: boolean; grade: Grade;
  /** gộp khung theo thời gian, xem `temporal.ts` */ taa: boolean; /** nhoè chuyển động: màn trập mở bao nhiêu giây, 0 = tắt. Cần `taa` */ shutter: number;
  /** mặt đất uốn cong lúc vẽ, xem `PipelineOptions.bend` */ bend: number;
}

/** độ nét của bước phóng hình */ const SHARP = 0.7; /** độ nét lấy lại sau khi gộp khung */ const CRISP = 0.5;
/** số mẫu nhoè nhiều nhất của một điểm */ const SMEAR = 16; /** camera dời thì cảnh đứng yên chỉ nhoè chừng này phần */ const PAN = 0.4;
/** số đèn có quầng cùng lúc */ const LAMPS = 8;
/** số bước dò bóng chạm */ const CONTACT = 5; /** gộp bóng khuất theo thời gian: phần của khung mới */ const KEEP = 0.14;
/** bề rộng của mép lồi, mét */ const RIM = 0.09;
const LEVELS = 6, L = Array.from({ length: LAMPS }, (_, i) => `uL${i}`), C = L.map((_, i) => `uC${i}`);
const SPOT = ['uS0', 'uS1', 'uS2', 'uS3'], MAP = ['tM0', 'tM1', 'tM2'], MAT = ['uM0', 'uM1', 'uM2'], B = Array.from({ length: BURSTS }, (_, i) => `uB${i}`), BC = B.map((_, i) => `uC${i}`);
interface Near { /** độ đáng kể */ k: number; at: THREE.Vector3; c: THREE.Color; power: number; far: number; halo: number }
const MUTE: Near = { k: 0, at: new THREE.Vector3(), c: new THREE.Color(0), power: 0, far: 1, halo: 0 };
const WHITE = new THREE.Color(1, 1, 1);
type Name = 'eye' | 'color' | 'depth' | 'minz' | 'ao' | 'blur' | 'gi' | 'keep' | 'pick' | 'down' | 'up' | 'air' | 'soft' | 'light' | 'resolve' | 'flow' | 'tile' | 'spread' | 'final' | 'scale';

export class Post {
  private r: THREE.WebGLRenderer; private gl: WebGL2RenderingContext; private scene: THREE.Scene; private camera: THREE.PerspectiveCamera; private o: PostOptions;
  private rt: THREE.WebGLRenderTarget | null = null; private vao: WebGLVertexArrayObject; private sh: Record<Name, Shader>;
  /** nửa độ phân giải: màu, độ sâu, AO thô và đã lọc */ private half: Target; private z: Target; private ao: Target; private soft: Target;
  /** bóng khuất đã gộp qua các khung, hai bộ thay phiên; lớp kèm = (bóng đèn, độ sâu) */ private kept: [Target, Target]; /** bộ nào là hình cũ, -1 = chưa có */ private old = -1; /** lớp đem đắp lên cảnh */ private shown: Target;
  /** nắng hay trăng sáng nhất */ private key: THREE.DirectionalLight | null = null;
  private down: Target[]; private up: Target[]; /** một phần tư: không khí thô và đã lọc */ private dust: Target; private air: Target; /** lớp không khí đang trống */ private clear = false;
  /** đã chỉnh màu, chưa phóng */ private flat: Target; /** cảnh đã đủ ánh sáng, chờ gộp khung; kèm vận tốc từng điểm */ private lit: Target; private time: Temporal | null = null; private maps: LampMaps | null = null;
  /** hệ số phơi sáng, hai bộ thay phiên, một điểm ảnh */ private eyes: [Target, Target]; private seenBy = -1;
  private tint = new THREE.Color(); private v = new THREE.Vector3(); private w = new THREE.Vector3(); private m = new THREE.Matrix4();
  private lamps: THREE.PointLight[] = []; private seek = 0; private wide: THREE.Light[] = []; private ambient = 0; private sum = new THREE.Color(); private near: Near[] = Array.from({ length: LAMPS + 1 }, () => ({ k: 0, at: new THREE.Vector3(), c: new THREE.Color(), power: 0, far: 1, halo: 1 })); private four: Near[] = [MUTE, MUTE, MUTE, MUTE];
  /** ma trận chiếu của khung trước, và đã có khung trước chưa */ private past = new THREE.Matrix4(); private seen = false;
  /** shader hậu kỳ chưa vẽ lần nào */ private cold: Job[];
  /** có lớp luôn cần độ sâu */ private deep: boolean;

  constructor(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, o: PostOptions) {
    const gl = this.gl = r.getContext() as WebGL2RenderingContext, make = (f: Format, mips = 1, also: Format | null = null) => new Target(gl, f, mips, also);
    this.o = o = hasFloat(gl) ? o : { ...o, ao: null, air: null, mirror: false, taa: false, eye: null };
    this.r = r; this.scene = scene; this.camera = camera; this.vao = gl.createVertexArray();
    this.deep = o.ao !== null || o.air !== null || o.mirror || o.taa;
    const dim = o.ao?.lamps || o.ao?.contact ? 'one' : null;
    this.half = make('hdr', 12); this.z = make('z', o.mirror ? HIZ : 1); this.ao = make('rgba', 1, dim); this.soft = make('rgba', 1, dim); this.kept = [make('rgba', 1, 'flow'), make('rgba', 1, 'flow')]; this.shown = this.ao;
    this.down = Array.from({ length: LEVELS }, () => make('hdr')); this.up = Array.from({ length: LEVELS - 1 }, () => make('hdr'));
    this.dust = make('rgba'); this.air = make('rgba'); this.flat = make('ldr'); this.eyes = [make('z'), make('z')]; if (o.eye) for (const t of this.eyes) t.size(1, 1); this.lit = make('hdr', 1, 'flow');
    const on: Record<string, number | string> = {};
    if (o.ao) on.AO_ON = 1; if (o.bloom) on.BLOOM_ON = 1; if (o.air) on.AIR_ON = 1; if (o.tilt) on.TILT = 1; if (o.eye) on.EYE_ON = 1; if (o.clarity > 0) on.CLARITY = o.clarity.toFixed(3);
    const lit: Record<string, number | string> = dim ? { SHADE_ON: 1 } : {}, far: Record<string, number | string> = {}, m = o.ao?.maps;
    Object.assign(on, lit);
    if (o.ao?.lamps) far.LAMPS_ON = o.ao.lamps.toFixed(3);
    if (o.ao?.contact) far.CONTACT = CONTACT; if (o.bend) far.BEND = o.bend.toFixed(6);
    if (o.ao?.lamps && m && o.ao.mapSize) {
      this.maps = new LampMaps(r, scene, { ...m, size: o.ao.mapSize });
      Object.assign(far, { MAPS: this.maps.slots.length, MAP_SIZE: o.ao.mapSize.toFixed(1), MAP_NEAR: MAP_NEAR.toFixed(2), MAP_FAR: MAP_FAR.toFixed(1), MAP_TAN: MAP_TAN.toFixed(4), LAMP_SIZE: m.flame.toFixed(3) });
    }
    // shader của thứ đang tắt thì không dựng: máy yếu chạy mức thấp khỏi dịch thừa
    const sh = {} as Record<Name, Shader>; this.sh = sh; this.cold = [];
    const add = (name: Name, into: () => Target, frag: string, def?: Record<string, number | string>) => {
      const s = sh[name] = new Shader(gl, name, frag, def);
      if (!s.drawn) this.cold.push({ get ready() { return s.ready; }, wake: () => { s.use(); r.resetState(); }, run: () => { takeOver(gl, this.vao); into().bind(); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); s.use().blank(); this.draw(); gl.disable(gl.SCISSOR_TEST); r.resetState(); } });
    };
    add('color', () => this.half, S.HALF_COLOR);
    if (o.ao || o.air || o.mirror || o.taa) add('depth', () => this.z, S.HALF_DEPTH);
    if (o.eye) add('eye', () => this.eyes[0], S.EYE);
    if (o.mirror) add('minz', () => this.half, S.MIN_Z);
    if (o.ao) { const turns: Record<string, number> = o.taa ? { CHECKER: 1 } : {}; add('ao', () => this.ao, S.AO, { STEPS: o.ao.steps, ...lit, ...far, ...turns }); add('blur', () => this.soft, S.AO_BLUR, { ...lit, ...turns }); add('gi', () => this.ao, S.GI_BLUR, { ...lit, ...turns }); if (o.taa) add('keep', () => this.kept[0], S.AO_KEEP, turns); }
    if (o.bloom) { add('pick', () => this.down[0], S.BLOOM_PICK); add('down', () => this.down[1], S.BLOOM_DOWN); add('up', () => this.up[0], S.BLOOM_UP); }
    if (o.air) { add('air', () => this.dust, S.AIR(o.air.lamps ? LAMPS : 0, !!o.air.sun, !!o.air.mist), o.bend ? { BEND: o.bend.toFixed(6) } : {}); add('soft', () => this.air, S.SOFT); }
    // vẽ thử vào canvas là xoá hình đang hiện: mượn bộ đệm cùng kiểu
    const some = (t: Target) => () => { if (!t.tex) t.size(4, 4); return t; }, flat = some(this.flat);
    if (o.taa) {
      const t = this.time = new Temporal(r, camera, (name) => sh[name], () => this.draw(), o.bend);
      add('light', () => this.lit, S.FINAL(''), { ...on, PART: 1 }); add('resolve', some(t.kept[0]), S.RESOLVE);
      on.SHARP = CRISP.toFixed(3);
      if (o.shutter > 0) { on.BLUR_ON = SMEAR; on.TILE = TILE; add('flow', some(t.flow), S.FLOW); add('tile', some(t.tile), S.TILES, { TILE }); add('spread', some(t.spread), S.SPREAD); }
      add('final', flat, S.FINAL(o.grade.glsl), { ...on, PART: 2 });
    } else { add('final', flat, S.FINAL(o.grade.glsl), { ...on, PART: 0 }); add('scale', flat, S.UPSCALE); }
  }
  /** Cỡ bộ đệm vẽ. Canvas lớn hơn thì bước cuối phóng hình. */
  size(w: number, h: number): void {
    const { o, gl, deep } = this;
    if (this.rt?.width !== w || this.rt.height !== h) {
      this.drop(); this.seen = false; this.forget();
      // bản 32 bit nhẹ một nửa; máy không khử răng cưa được trên nó thì dùng bản 64 bit
      const small = samplesFor(gl, gl.R11F_G11F_B10F, o.msaa) >= Math.min(o.msaa, 2);
      this.rt = new THREE.WebGLRenderTarget(w, h, {
        type: small ? THREE.UnsignedInt101111Type : THREE.HalfFloatType, format: small ? THREE.RGBFormat : THREE.RGBAFormat,
        samples: o.msaa, stencilBuffer: false, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType), resolveDepthBuffer: deep,
      });
      const hw = (w + 1) >> 1, hh = (h + 1) >> 1;
      this.half.size(hw, hh);
      if (deep) this.z.size(hw, hh);
      if (this.time) { this.lit.size(w, h); this.time.size(w, h, o.shutter > 0); }
      if (o.ao) { const aw = o.taa ? (hw + 1) >> 1 : hw; this.ao.size(aw, hh); this.soft.size(aw, hh); /* gộp khung: mỗi khung tính nửa số điểm */ this.old = -1; if (o.taa) for (const t of this.kept) t.size(hw, hh); }
      if (o.air) { this.dust.size(hw >> 1, hh >> 1); this.air.size(hw >> 1, hh >> 1); this.clear = false; }
      if (o.bloom) this.down.forEach((t, i) => { const a = Math.max(2, hw >> (i + 1)), b = Math.max(2, hh >> (i + 1)); t.size(a, b); this.up[i]?.size(a, b); });
    }
    if (this.grows) this.flat.size(w, h);
    this.r.resetState();
  }
  /** bộ đệm vẽ nhỏ hơn canvas: còn một bước phóng nét. Gộp khung thì tự phóng rồi */
  private get grows(): boolean { return !this.time && this.rt!.width < this.gl.drawingBufferWidth; }
  private drop(): void { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = null; }
  /** Mặt bóng đang cầm hình khung trước. Hình đó sắp bị xoá mà còn vật nào vẽ trước khung sau (mồi shader) thì nó đọc trúng texture đã xoá. */
  private forget(): void { PAST.uPastOn.value = PAST.uDeepOn.value = 0; PAST.tPast.value.sourceTexture = PAST.tPastZ.value.sourceTexture = PAST.tGlow.value.sourceTexture = null; }
  private draw(): void { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  private canvas(): void { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); }

  /** mọi shader hậu kỳ đã sẵn sàng */
  get ready(): boolean { return !this.cold.length; }
  /** Chuẩn bị riêng shader hậu kỳ, lúc chưa có cảnh. */
  warm(stream: Stream): void { stream.work(this.cold); }
  /** Một bước chuẩn bị shader mà không vẽ ra canvas, xem `Stream.prime`. Trả số việc còn lại. */
  prime(stream: Stream, all: boolean): number { return stream.prime(this.rt!, all, this.cold); }
  /** Trả false khi shader hậu kỳ chưa xong: khung này không vẽ gì, canvas giữ hình cũ. `dt`: khung này dài bao lâu, `calm`: người chơi không muốn nhoè. */
  render(stream: Stream, flare: Flare, dt: number, calm: boolean): boolean {
    if (!this.ready) { this.prime(stream, false); return false; }
    const { r, gl, camera, sh, half, z, o, time } = this, rt = this.rt!, P = camera.projectionMatrix.elements;
    // mức thấp không cần độ sâu nên bình thường không chép; đang có chớp thì chép
    rt.resolveDepthBuffer = this.deep || flare.on;
    r.setRenderTarget(rt);
    if (time) siftAt(time.frame, SIFT.value); else SIFT.value.set(0, 0);
    time?.hold(rt.width, rt.height); this.maps?.aim(dt);
    if (!stream.begin(rt)) { time?.release(); return false; }
    if (o.mirror) { PAST.tPast.value.sourceTexture = half.tex; PAST.tGlow.value.sourceTexture = o.bloom ? this.up[2].tex : null; }
    if (this.deep) {
      camera.updateMatrixWorld(); PAST.tPastZ.value.sourceTexture = z.tex;
      PAST.uEyeW.value.copy(camera.matrixWorld); PAST.uPast.value.multiplyMatrices(this.past, camera.matrixWorld);
    }
    PAST.uPastOn.value = o.mirror && this.seen ? 1 : 0; PAST.uDeepOn.value = this.deep && this.seen ? 1 : 0; PAST.uStir.value = time ? (time.frame * 0.618034) % 1 : 0;
    r.render(this.scene, camera); stream.end();
    time?.measure(this.scene, rt.depthTexture!);
    this.past.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.seen = true;

    takeOver(gl, this.vao);
    const color = rawTexture(r, rt.texture), depth = rawTexture(r, rt.depthTexture), n = camera.near, f = camera.far;
    const mips = o.ao || o.tilt || o.mirror || o.clarity > 0 || o.air?.lamps || o.eye;
    if (mips || o.bloom) { half.bind(); sh.color.use().tex('tCol', color); this.draw(); if (mips) half.shrink(); }
    if (o.ao || o.air || o.mirror || time) { z.bind(); sh.depth.use().tex('tDepth', depth).num('uNF', n * f, f, f - n); this.draw(); }
    if (o.eye) this.adapt(o.eye, dt);
    if (o.mirror) z.reduce((from) => { sh.minz.use().tex('tZ', z.tex).num('uLod', from); this.draw(); });
    if (LIT.used || o.ao?.lamps || o.ao?.contact || o.air?.lamps) this.findLamps(o.air?.extra ?? []);
    if (LIT.used) this.glowOn();
    if (o.ao) this.shade(o.ao, P, f);
    if (o.air) this.dusty(o.air, P);
    const glow = o.bloom ? this.bloom(o.bloom) : null, grow = this.grows;
    const put = (s: Shader, src: WebGLTexture | null) => { s.use().tex('tCol', src).tex('tDepth', depth).tex('tZ', z.tex).tex('tAo', this.shown.tex).tex('tShade', this.shown.side).tex('tBloom', glow).tex('tHalf', half.tex).tex('tAir', this.air.tex).tex('tEye', this.seenBy < 0 ? null : this.eyes[this.seenBy].tex)
      .num('uNF', n * f, f, f - n).num('uExposure', r.toneMappingExposure).set('uTint', this.tint.set(o.ao?.color ?? 0)).num('uMix', o.ao?.power ?? 1, o.ao?.bounce ?? 0, o.bloom?.intensity ?? 0, o.ao?.edge ?? 0); this.react(s, flare, P); };

    let base = color;
    if (time) {
      this.lit.bind(); put(sh.light, color); time.trail(sh.light); this.draw();
      base = time.resolve(this.lit);
      if (o.shutter > 0) time.smear(z.tex!, this.lit.side!, calm ? 0 : o.shutter / Math.max(dt, 1 / 240), PAN);
    }
    if (grow) this.flat.bind(); else this.canvas();
    put(sh.final, base);
    if (time) sh.final.tex('tFlow', time.flow.tex).tex('tSpread', time.spread.tex).num('uNudge', time.nudge.x, time.nudge.y);
    for (const k in o.grade.uniforms) sh.final.set(k, o.grade.uniforms[k].value);
    this.draw();
    time?.release();
    if (grow) {
      this.canvas(); sh.scale.use().tex('tSrc', this.flat.tex).num('uSharp', SHARP); this.draw();
    }
    gl.bindVertexArray(null); r.resetState(); stream.seal();
    return true;
  }
  private adapt(e: Eye, dt: number): void {
    const i = this.seenBy === 0 ? 1 : 0; this.eyes[i].bind();
    this.sh.eye.use().tex('tHalf', this.half.tex).tex('tOld', this.eyes[1 - i].tex).num('uEye', e.key, e.amount, e.min, e.max).num('uPace', pace(dt, e.brighten), pace(dt, e.darken), this.seenBy < 0 ? 0 : 1);
    this.draw(); this.seenBy = i;
  }
  /** ánh chớp và sóng ép của khung này */
  private react(u: Shader, flare: Flare, P: readonly number[]): void {
    const { v, camera } = this, { ring } = flare, lit = flare.lit;
    let aspect = P[5] / P[0], front = 0, k = 0;
    if (lit) {
      u.num('uBox', 1 / P[0], 1 / P[5], P[8], P[9]);
      flare.lights.forEach((l, i) => {
        const p = Flare.power(l);
        v.copy(l.at).applyMatrix4(camera.matrixWorldInverse);
        u.num(B[i], v.x, v.y, v.z, p > 0 ? l.r : 0).num(BC[i], l.color.r * p, l.color.g * p, l.color.b * p);
      });
    }
    if (flare.waving) {
      const t = ring.t / ring.sec, r = ring.r * (0.25 + 0.75 * (1 - (1 - t) ** 2.5));
      v.copy(ring.at).applyMatrix4(camera.matrixWorldInverse);
      const z = -v.z;
      if (z > camera.near) { k = ring.k * (1 - t) ** 1.5; front = z - r; v.applyMatrix4(camera.projectionMatrix); u.num('uWave', v.x / 2 + 0.5, v.y / 2 + 0.5, (r * P[5]) / (2 * z), k); }
    }
    if (!k) u.num('uWave', 0);
    u.num('uReact', lit ? 1 : 0, aspect, front);
  }
  private shade(a: Ao, P: readonly number[], far: number): void {
    const { sh, half, z, ao, soft } = this, phase = this.time ? this.time.frame & 1 : 0, E = this.camera.matrixWorld.elements;
    ao.bind();
    sh.ao.use().tex('tZ', z.tex).tex('tCol', half.tex).num('uOff', P[8], P[9]).num('uPx', 1 / half.w, 1 / half.h).num('uProj', 1 / P[0], 1 / P[5], P[5] * half.h * 0.5, half.h * 0.35)
      .num('uAo', Math.max(a.reach, a.radius), a.thickness, 6, far * 0.98).num('uNear', a.radius, RIM).num('uUp', E[1], E[5], E[9], E[13] - (a.water ?? -1e6)).num('uTurn', this.time ? (this.time.frame * 0.618034) % 1 : 0).num('uPhase', phase);
    const sun = a.contact ? this.key : null, lux = sun ? sun.intensity * (sun.color.r * 0.2126 + sun.color.g * 0.7152 + sun.color.b * 0.0722) : 0;
    if (a.contact) {
      const { v, w, m, camera } = this, c = a.contact, map = sun?.castShadow ? sun.shadow.map?.depthTexture ?? null : null;
      if (sun) { v.setFromMatrixPosition(sun.matrixWorld).sub(w.setFromMatrixPosition(sun.target.matrixWorld)).transformDirection(camera.matrixWorldInverse); sh.ao.set('uKeyMap', m.multiplyMatrices(sun.shadow.matrix, camera.matrixWorld)); }
      sh.ao.tex('tKey', rawTexture(this.r, map)).num('uKeyOn', map ? 1 : 0).num('uKeyAt', v.x, v.y, v.z, lux).num('uKey', c.length, c.strength, c.far, c.thickness);
    }
    // phần của nắng trong `ambient` (một nửa) đã tính riêng ở `KEY_LUX`
    sh.ao.num('uAmb', this.ambient - lux * 0.5);
    if (a.lamps) {
      const [i, j, k, l] = this.four, lum = (n: Near) => n.k > 0 ? n.power * (n.c.r * 0.2126 + n.c.g * 0.7152 + n.c.b * 0.0722) : 0;
      for (let q = 0; q < 4; q++) { const n = this.four[q]; sh.ao.num(SPOT[q], n.at.x, n.at.y, n.at.z, n.far); }
      sh.ao.num('uI', lum(i), lum(j), lum(k), lum(l));
      this.maps?.slots.forEach(({ spot: { shadow } }, q) => { sh.ao.tex(MAP[q], rawTexture(this.r, shadow.map!.depthTexture)).set(MAT[q], this.m.multiplyMatrices(shadow.matrix, this.camera.matrixWorld)); });
      if (this.maps) { const [a0, a1, a2] = this.maps.slots; sh.ao.num('uFade', a0.k, a1?.k ?? 0, a2?.k ?? 0); }
    }
    this.draw();
    soft.bind(); sh.blur.use().num('uPhase', phase).tex('tZ', z.tex).tex('tAo', ao.tex).tex('tShade', ao.side); this.draw();
    ao.bind(); sh.gi.use().num('uPhase', phase).tex('tZ', z.tex).tex('tAo', soft.tex).tex('tShade', soft.side); this.draw();
    this.shown = ao;
    if (this.time) {
      const i = this.old === 0 ? 1 : 0, now = this.kept[i], old = this.kept[1 - i]; now.bind();
      sh.keep.use().num('uPhase', phase).tex('tZ', z.tex).tex('tAo', ao.tex).tex('tShade', ao.side).tex('tOld', old.tex).tex('tOldS', old.side).num('uKeep', KEEP, this.old < 0 || this.time.fresh ? 0 : 1);
      this.time.track(sh.keep); this.draw(); this.old = i; this.shown = now;
    }
  }
  private dusty(a: Air, P: readonly number[]): void {
    const { gl, sh, dust, air, v, w, m, camera } = this, s = a.sun, up = camera.matrixWorld.elements;
    // không đèn, không sương, không nắng: để sẵn lớp trống, khỏi vẽ
    if (!(a.lamps > 0 && this.near[0].k > 0) && !(a.mist && a.mist.density > 0) && !(s && s.light.intensity > 0)) {
      if (!this.clear) { this.clear = true; air.bind(); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      return;
    }
    this.clear = false; dust.bind();
    const u = sh.air.use().tex('tZ', this.z.tex).tex('tHalf', this.half.tex).num('uProj', 1 / P[0], 1 / P[5]).num('uOff', P[8], P[9]);
    if (a.lamps > 0) this.halos(a.lamps);
    if (a.mist) { const { base, height, density, color, size, even } = a.mist; u.set('uEye', camera.matrixWorld).num('uEven', even ?? 0).num('uMist', base, height, density, 1 / size).num('uMistC', color.r, color.g, color.b, (CLOUD.x + CLOUD.y) / size); }
    if (s) {
      const { light } = s, by = farOf(light) ?? light, map = by.shadow.map?.depthTexture ?? null, k = map ? light.intensity * s.glow : 0;
      v.setFromMatrixPosition(light.matrixWorld).sub(w.setFromMatrixPosition(light.target.matrixWorld)).transformDirection(camera.matrixWorldInverse);
      u.tex('tSun', rawTexture(this.r, map)).set('uShadow', m.multiplyMatrices(by.shadow.matrix, camera.matrixWorld)).set('uSunAt', v).num('uUp', up[1], up[5], up[9], up[13])
        .num('uFog', map && light.intensity > 0 ? s.density : 0, s.far, s.top, s.thin).num('uSun', light.color.r * k, light.color.g * k, light.color.b * k, s.focus);
    }
    this.draw();
    air.bind(); sh.soft.use().tex('tSrc', dust.tex).tex('tZ', this.z.tex); this.draw();
  }
  /** Xếp hạng đèn theo độ đáng kể với mắt người xem, giữ chín đèn đầu trong `near`, toạ độ không gian camera. */
  private findLamps(extra: readonly Lamp[]): void {
    const { near, v, camera } = this;
    // dò lại đèn mỗi giây: số đèn của cảnh hầu như không đổi
    if (this.seek-- <= 0) {
      this.seek = 60; this.lamps.length = this.wide.length = 0;
      this.scene.traverse((o) => { const l = o as THREE.Light; if ((l as THREE.PointLight).isPointLight) this.lamps.push(l as THREE.PointLight); else if (l.isLight) this.wide.push(l); });
    }
    // phần sáng không do đèn điểm: bóng của đuốc nhạt đi khi trăng, nắng, trời góp nhiều
    let sum = this.scene.environment ? this.scene.environmentIntensity * 1.5 : 0, best = 0;
    this.key = null; this.sum.setScalar(sum);
    for (const l of this.wide) if (l.visible) {
      const beam = (l as THREE.DirectionalLight).isDirectionalLight, k = l.intensity * (beam ? 0.5 : 0.8);
      this.sum.r += l.color.r * k; this.sum.g += l.color.g * k; this.sum.b += l.color.b * k;
      if (beam && l.intensity > best) { best = l.intensity; this.key = l as THREE.DirectionalLight; }
      sum += l.intensity * (l.color.r * 0.2126 + l.color.g * 0.7152 + l.color.b * 0.0722) * (beam ? 0.5 : 0.8);
    }
    this.ambient = sum;
    for (const n of near) n.k = 0;
    const put = (c: THREE.Color, power: number, far: number, halo: number) => {
      v.applyMatrix4(camera.matrixWorldInverse);
      const k = power * Math.max(c.r, c.g, c.b) / (1 + v.lengthSq() * 0.004);
      if (k <= near[LAMPS].k || v.z > far) return;
      let i = LAMPS;
      const slot = near[i];
      for (; i > 0 && near[i - 1].k < k; i--) near[i] = near[i - 1];
      near[i] = slot; slot.k = k; slot.at.copy(v); slot.c.copy(c); slot.power = power; slot.far = far; slot.halo = halo;
    };
    for (const l of this.lamps) if (l.intensity > 0 && l.visible) { v.setFromMatrixPosition(l.matrixWorld); put(l.color, l.intensity, l.distance || 20, (l.userData.halo as number | undefined) ?? 1); }
    for (const l of extra) if (l.intensity > 0) { v.copy(l.position); put(l.color, l.intensity, l.distance, 1); }
    this.maps?.pick(this.lamps, camera);
    this.cast();
  }
  /** Đèn cho khói, bụi (`LIT` ở particles.ts): cùng bảng xếp hạng với quầng đèn, đổi về toạ độ thế giới. */
  private glowOn(): void {
    const { near, camera, sum } = this, floor = near[LAMPS].k, top = Math.max(sum.r, sum.g, sum.b, 1e-3), lum = Math.min(1, 0.45 + 0.5 * this.ambient);
    for (let i = 0; i < LAMPS; i++) {
      const n = near[i], k = n.k > 0 ? (floor > 0 ? Math.min(1, (n.k / floor - 1) * 2) : 1) * n.power : 0;
      LIT.at[i].value.set(n.at.x, n.at.y, n.at.z, 1).applyMatrix4(camera.matrixWorld).setW(n.far); LIT.color[i].value.copy(n.c).multiplyScalar(k);
    }
    LIT.sky.value.copy(sum).multiplyScalar(1 / top).lerp(WHITE, 0.65).multiplyScalar(lum);
  }
  /** Bốn đèn cho bước bóng khuất: đèn có bản đồ bóng đứng đầu, đúng chỗ của nó, chỗ trống là đèn câm; còn lại là các đèn mạnh nhất. */
  private cast(): void {
    const { near, four, v, camera } = this, slots = this.maps?.slots ?? []; let n = 0;
    for (const { lamp } of slots) {
      four[n] = MUTE;
      if (lamp) { v.setFromMatrixPosition(lamp.matrixWorld).applyMatrix4(camera.matrixWorldInverse); for (const q of near) if (q.k > 0 && q.at.distanceToSquared(v) < 1e-4) { four[n] = q; break; } }
      n++;
    }
    four.fill(MUTE, n);
    for (const q of near) if (n < 4 && !four.includes(q)) four[n++] = q;
  }
  /** Quầng của tám đèn đầu. Đèn thứ chín là mốc: đèn sát mốc thì mờ sẵn, nên đổi chỗ không thấy bật tắt. */
  private halos(gain: number): void {
    const { near, sh } = this, floor = near[LAMPS].k;
    for (let i = 0; i < LAMPS; i++) {
      const n = near[i], k = n.k > 0 ? (floor > 0 ? Math.min(1, (n.k / floor - 1) * 2) : 1) * n.power * n.halo * gain : 0;
      // quầng gọn quanh đèn: để rộng bằng tầm của đèn thì phủ sang phòng bên
      sh.air.num(L[i], n.at.x, n.at.y, n.at.z, Math.min(n.far * 0.5, 5)).num(C[i], n.c.r * k, n.c.g * k, n.c.b * k);
    }
  }
  private bloom(b: Bloom): WebGLTexture | null {
    const { sh, half, down, up } = this;
    down[0].bind(); sh.pick.use().tex('tSrc', half.tex).num('uPx', 0.5 / half.w, 0.5 / half.h).num('uCut', b.threshold, b.smoothing); this.draw();
    sh.down.use();
    for (let i = 1; i < LEVELS; i++) { const s = down[i - 1]; down[i].bind(); sh.down.tex('tSrc', s.tex).num('uPx', 1 / s.w, 1 / s.h); this.draw(); }
    sh.up.use().num('uMix', b.radius);
    let s = down[LEVELS - 1];
    for (let i = LEVELS - 2; i >= 0; i--) { up[i].bind(); sh.up.tex('tSrc', s.tex).tex('tBase', down[i].tex).num('uPx', 1 / s.w, 1 / s.h); this.draw(); s = up[i]; }
    return s.tex;
  }
  dispose(): void {
    this.forget(); this.drop(); this.gl.deleteVertexArray(this.vao);
    this.time?.dispose(); this.maps?.dispose();
    for (const t of [...this.eyes, this.half, this.z, this.ao, this.soft, ...this.kept, this.dust, this.air, this.flat, this.lit, ...this.down, ...this.up]) t.dispose();
  }
}
