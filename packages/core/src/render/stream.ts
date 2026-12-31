// Nạp shader theo luồng. Shader mới qua hai bước: dịch (song song, chạy ngầm) rồi dựng pipeline ở lần vẽ đầu (nối đuôi nhau trong tiến trình GPU, tới 80 ms mỗi cái khi máy chưa có cache).
// Để three tự lo thì luồng chính đứng chờ trọn cả hai: lần đầu mở trang từng đơ gần 5 giây. Ở đây vật chưa có shader thì khung này chưa vẽ:
// dịch ngầm một lượt, xong cái nào vẽ cái đó, mỗi khung vài cái; vật đang ẩn thì mồi dần lúc rảnh, để lúc nó hiện ra là có ngay.
import * as THREE from 'three';

type Mat = THREE.Material | THREE.Material[];
/** mọi thứ vẽ được: Mesh, Points, Line, Sprite và các lớp con */
type Thing = THREE.Mesh & { isInstancedMesh?: boolean; isBatchedMesh?: boolean; count?: number; instanceColor?: unknown; morphTexture?: unknown; _colorsTexture?: unknown; perObjectFrustumCulled?: boolean; boundingSphere?: THREE.Sphere | null };
interface Program { isReady(): boolean; getUniforms(): unknown }
/** Một shader ngoài cảnh (hậu kỳ). `wake` hỏi chỗ đặt uniform, `run` vẽ thử một lần: tách hai bước để không hỏi GPU giữa lúc nó đang dựng cái trước. */
export interface Job { readonly ready: boolean; wake(): void; run(): void }
/** Những gì đã biết ứng với một bộ đèn và một kiểu bộ đệm vẽ: đổi số đèn là mọi shader ra bản khác, đổi số mẫu khử răng cưa là mọi pipeline dựng lại. */
interface Known {
  /** vật -> vật liệu nó đã vẽ được */ seen: WeakMap<THREE.Object3D, Mat>;
  /** vật liệu -> dáng hình đã gửi đi dịch, và gửi lúc nào */ asked: WeakMap<THREE.Material, Map<string, number>>;
  /** vật liệu -> dáng hình đã dựng xong pipeline */ done: WeakMap<THREE.Material, Set<string>>;
}

/** lớp hiển thị riêng của lượt vẽ mồi */ const WARM = 1 << 30;
/** quá chừng này mili giây chưa dịch xong thì cứ vẽ: thà khựng còn hơn mất hình */ const GIVE_UP = 8000;
/** đổi bộ đèn giữa trận: giữ hình cũ nhiều nhất chừng này mili giây */ const HOLD = 3000;
/** sau lượt dựng cuối, chừng này mili giây nữa máy mới chạy đúng sức */ const REST = 200;
const SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as const;
const KINDS = ['isDirectionalLight', 'isPointLight', 'isSpotLight', 'isHemisphereLight', 'isRectAreaLight'] as const;
/** cảnh vẽ vào hai bộ đệm khác kiểu là hai bộ pipeline */
const kindOf = (rt: THREE.WebGLRenderTarget | null) => (rt ? `${rt.samples},${rt.texture.type},${rt.texture.colorSpace},${!!rt.depthTexture}` : 'màn');
const mats = (m: Mat): readonly THREE.Material[] => (Array.isArray(m) ? m : [m]);
/** đang không vẽ ra gì: chưa có ô nào, chưa có đỉnh nào */
const empty = (o: Thing) => (o.isInstancedMesh && o.count === 0) || o.geometry.drawRange.count === 0 || (o.geometry as THREE.InstancedBufferGeometry).instanceCount === 0;

/** Nhịp dựng pipeline, chung cho mọi cảnh vẽ bằng một renderer. */
class Pace {
  /** mọi cảnh của renderer, và bộ đệm mà cảnh phụ vẽ vào */ readonly all = new Map<Stream, THREE.WebGLRenderTarget | null>();
  /** số pipeline được dựng mỗi lượt */ quota = 2;
  /** tới lúc này mới coi là đã yên sau lượt dựng cuối */ until = 0;
  /** hàng rào sau lượt dựng vừa gửi. GPU chưa qua đó mà hỏi nó điều gì (uniform, log) thì luồng chính đứng chờ */ fence: WebGLSync | null = null;
  private sent = 0; private gl: WebGL2RenderingContext;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; }
  /** GPU đã dựng xong lượt trước. Lượt đó nhanh (đã có cache) thì lượt sau gấp đôi, lâu thì bớt nửa. */
  get free(): boolean {
    if (!this.fence) return true;
    const { gl } = this, took = performance.now() - this.sent;
    if (gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED && took < GIVE_UP) return false;
    gl.deleteSync(this.fence); this.fence = null;
    this.quota = took < 24 ? Math.min(64, this.quota * 2) : took > 60 ? Math.max(1, this.quota >> 1) : this.quota;
    return true;
  }
  /** đã gửi hết lệnh của lượt dựng */
  seal(): void {
    const { gl } = this;
    if (this.fence) gl.deleteSync(this.fence);
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); this.sent = performance.now();
  }
}
const paces = new WeakMap<THREE.WebGLRenderer, Pace>();

/** Một cảnh và shader của nó. Cảnh chính do pipeline tạo; cảnh phụ (HUD 3D, chân dung) thì tự tạo rồi vẽ bằng `draw`, chung nhịp với cảnh chính. */
export class Stream {
  /** vật đáng lẽ thấy trong khung vừa rồi mà chưa có shader */ pending = 0;
  /**
   * Đồ chưa có trong cảnh (cá khoe trên tay, nơi sắp tới): `put` bày ra rồi trả hàm dọn, trả null = lúc này chưa bày được.
   * Bày, gửi dịch hay vẽ mồi, dọn đều gọn trong một lần gọi nên không ai thấy.
   */
  readonly guests: { put(): (() => void) | null; done(): void }[] = [];
  private r: THREE.WebGLRenderer; private scene: THREE.Scene; private camera: THREE.Camera;
  private sets = new Map<string, Known>(); private known: Known = { seen: new WeakMap(), asked: new WeakMap(), done: new WeakMap() }; private key = '';
  /** bộ đèn của khung đã vẽ gần nhất, và bắt đầu giữ hình từ lúc nào */ private drawn = ''; private held = 0;
  private now: Thing[] = []; private later: Thing[] = []; private lights: THREE.Light[] = []; private tally = 0; private hiddenLights = 0; private placed = false; private sort = true;
  /** vật chưa có khối bao lúc `settle` chạm tới */ private blank = new Set<{ boundingSphere?: THREE.Sphere | null }>();
  private undo: (() => void)[] = []; /** theo kiểu bộ đệm vẽ */ private tiny = new Map<string, THREE.WebGLRenderTarget>(); /** bản đồ bóng tí hon của từng đèn */ private shades = new Map<THREE.Light, THREE.WebGLRenderTarget>();
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private forms = new WeakMap<THREE.BufferGeometry, string>();
  /** bản sao vật liệu bóng đổ của three theo mặt vẽ và ảnh màu: cùng tham số nên cùng chương trình */ private deep = new Map<string, THREE.Material>();
  /** lượt vẽ bóng của three không có sương, không có trời: mồi bằng cảnh trống này, chỉ mượn đèn của cảnh thật */ private bare = new THREE.Scene();
  private pace: Pace; /** lượt này đã dựng mấy pipeline */ private did = 0; private at = 0;
  /** số khung mượt liền nhau, và cần bấy nhiêu mới mồi tiếp vật ẩn */ private calm = 0; private need = 4;

  /** `rt`: chỉ cảnh phụ cần, bộ đệm nó sẽ vẽ vào; có thì `settle({ all })` mồi luôn cảnh này */
  constructor(r: THREE.WebGLRenderer, scene: THREE.Object3D, camera: THREE.Camera, rt: THREE.WebGLRenderTarget | null = null) {
    this.r = r; this.scene = scene as THREE.Scene; this.camera = camera; this.bare.traverseVisible = (f) => scene.traverseVisible(f);
    let p = paces.get(r); if (!p) paces.set(r, (p = new Pace(r.getContext() as WebGL2RenderingContext)));
    this.pace = p; p.all.set(this, rt);
  }
  /** vừa dựng thêm shader: khung hình chậm lúc này không nói gì về sức máy */
  get busy(): boolean { return this.pending > 0 || performance.now() < this.pace.until; }
  /** Mất context: mọi chương trình cũ đã chết, ở cả các cảnh phụ. */
  reset(): void {
    this.pace.fence = null;
    for (const s of this.pace.all.keys()) { s.sets.clear(); s.key = s.drawn = ''; s.tiny.clear(); s.shades.clear(); s.undo.length = 0; }
  }
  dispose(): void { for (const t of [...this.tiny.values(), ...this.shades.values()]) t.dispose(); this.tiny.clear(); this.shades.clear(); this.pace.all.delete(this); }
  /** Vẽ cảnh phụ vào `rt` (null = thẳng ra canvas), đặt ô vẽ trước ở `rt`. Vật chưa có shader thì khung này chưa thấy. */
  draw(rt: THREE.WebGLRenderTarget | null): void {
    this.pace.all.set(this, rt); this.r.setRenderTarget(rt);
    if (this.begin(rt)) { this.r.render(this.scene, this.camera); this.end(); }
    this.seal();
  }

  /**
   * `settle` gọi trước mỗi bước, xong hết thì gọi `drop`. three nhớ mãi khối bao của lần hỏi đầu, mà lúc này game chưa chạy khung nào nên món gộp còn nằm cả ở gốc:
   * giữ khối bao ấy thì rời gốc là cả nhóm bị cắt bỏ. Song sắt ở Hầm Ngục từng chặn đường mà không hiện hình vì vậy.
   */
  note(): void {
    for (const s of this.pace.all.keys()) s.scene.traverse((o) => {
      const d = o as Thing;
      if (d.boundingSphere === null) this.blank.add(d);
      if (d.geometry?.boundingSphere === null) this.blank.add(d.geometry);
    });
  }
  /** Trả khối bao về trống, khung thật đầu tiên tự tính lại. */
  drop(): void { for (const o of this.blank) o.boundingSphere = null; this.blank.clear(); }
  /** Cảnh phụ: chờ tới khi mọi vật, cả vật đang ẩn, vẽ được ngay. */
  async settle(): Promise<void> {
    const step = () => { this.note(); return this.prime(this.pace.all.get(this)!, true, []); };
    for (const end = performance.now() + GIVE_UP; performance.now() < end && !this.r.getContext().isContextLost() && step() > 0; ) await new Promise((ok) => setTimeout(ok, 16));
    this.drop();
  }

  /** Vẽ thử những shader ngoài cảnh đã dịch xong, xong cái nào bỏ cái đó. */
  work(jobs: Job[]): void {
    this.did = 0;
    if (!jobs.length || !this.pace.free) return;
    const go = jobs.filter((j) => j.ready).slice(0, this.pace.quota);
    for (const j of go) j.wake();
    for (const j of go) { j.run(); jobs.splice(jobs.indexOf(j), 1); this.did++; }
    this.seal();
  }
  /** Gọi khi đã gửi hết lệnh của lượt này. */
  seal(): void { if (this.did) this.pace.seal(); }
  /**
   * Gọi ngay trước khi vẽ cảnh, khi `rt` đã là đích vẽ. Vẽ cảnh xong thì gọi `end`, xong cả khung thì gọi `seal`.
   * Trả false: bộ đèn vừa đổi, gần như mọi vật chưa có shader. Đừng vẽ, canvas giữ hình cũ.
   */
  begin(rt: THREE.WebGLRenderTarget | null): boolean {
    const { now, later, pace } = this, t = performance.now(), gap = t - this.at; this.at = t;
    if (this.did) { this.need = gap < 26 ? 1 : 8; pace.until = t + REST; }
    this.calm = gap < 26 ? this.calm + 1 : 0; this.did = this.pending = 0;
    if (this.scene.overrideMaterial) return true;
    this.scan(rt);
    if (rt && this.drawn && this.key !== this.drawn) { this.held ||= t; if (t - this.held < HOLD && this.prime(rt, false, []) > 0) return false; this.r.setRenderTarget(rt); this.scan(rt); }
    if (this.key !== this.drawn) this.relight();
    this.drawn = this.key; this.held = 0;
    if (!now.length && !later.length && !this.guests.length) return true;
    const { free } = pace;
    this.ask(now); if (!now.length) this.ask(later, 2);
    for (const o of now) if (!this.built(o)) { if (free && this.did < pace.quota && this.ready(o)) this.admit(o); else { this.hide(o); this.pending++; } }
    // vẽ thẳng ra canvas thì không có chỗ nào để mồi vật ẩn mà không ai thấy
    let next = !!rt && free && !this.pending && this.calm >= this.need, rest = 0;
    for (const o of later) if (!this.built(o)) { rest++; if (next && this.ready(o)) { next = false; this.admit(o); this.rehearse([o], rt!); } else this.hide(o); }
    if (next && !rest && this.guests.length) this.host(rt!, 1);
    this.r.setRenderTarget(rt);
    return true;
  }
  /** Trả lại những gì `begin` đã giấu. */
  end(): void {
    for (let i = this.undo.length; i--; ) this.undo[i](); this.undo.length = 0;
    // game không vẽ lại bóng mỗi khung: vật vừa có shader còn thiếu bóng
    if (this.did) this.r.shadowMap.needsUpdate = true;
  }
  /** Một bước mồi im lặng: không đụng tới hình trên canvas. `all`: cả vật ẩn, ngoài tầm nhìn và `guests`. Trả số việc còn lại. */
  prime(rt: THREE.WebGLRenderTarget, all: boolean, jobs: Job[]): number {
    const { now, later } = this, warm: Thing[] = [];
    this.r.setRenderTarget(rt); this.scan(rt); this.ask(now); if (all) this.ask(later);
    this.work(jobs); this.pace.until = performance.now() + REST;
    const { free } = this.pace, most = document.hidden ? Infinity : this.pace.quota;
    let left = jobs.length;
    for (const list of all ? [now, later] : [now]) for (const o of list) if (!this.built(o)) { if (free && this.did < most && this.ready(o)) { this.admit(o); warm.push(o); } else left++; }
    if (warm.length) this.rehearse(warm, rt);
    // đồ chưa bày được lúc này thì để dành, không bắt ai chờ
    else if (free && all && !left && this.guests.length && this.host(rt, most)) left += this.guests.length;
    this.seal(); this.r.setRenderTarget(null);
    // còn hàng rào là GPU còn dựng dở: vẽ khung thật lúc này là phải đợi nó
    return left + (this.pace.fence ? 1 : 0);
  }
  /** Một bước mồi các cảnh phụ, kể cả thứ chưa tới lúc hiện. Trả số việc còn lại. */
  primeSides(): number { let left = 0; for (const [s, rt] of this.pace.all) if (rt && s !== this) left += s.prime(rt, true, []); return left; }
  /** Mồi món đầu hàng của `guests`, xong hẳn thì bỏ khỏi hàng. */
  private host(rt: THREE.WebGLRenderTarget, most: number): boolean {
    const { known: own, scene } = this, [guest] = this.guests, off = guest.put(); if (!off) return false;
    // giữa trận thì gửi dịch từng ít: gửi cả trăm shader một lúc là tiến trình GPU nghẽn theo
    this.r.setRenderTarget(rt); this.scan(rt, false); const sent = this.ask(this.now, most === 1 ? 4 : Infinity);
    const left = this.now.filter((o) => !this.built(o)), warm = left.filter((o) => this.ready(o)).slice(0, most);
    for (const o of warm) this.admit(o);
    if (warm.length) this.rehearse(warm, rt);
    if (warm.length === left.length) { this.guests.shift(); guest.done(); }
    off(); this.relight();
    // Vật liệu không ăn đèn (hạt, vầng sáng) luôn vẽ bằng bản dịch gần nhất, lúc này là bản của cảnh khách: trả lại bản của cảnh đang chiếu
    if (sent.length) {
      const used = new Set(sent.flatMap((o) => mats(o.material)));
      this.compile(scene, (f) => scene.traverse((o) => { const d = o as Thing; if (d.geometry && mats(d.material).every((m) => used.has(m) && own.asked.get(m)?.has(this.form(d)))) f(o); }));
    }
    return true;
  }

  /** Gom vật chưa có shader và đếm đèn. `sort`: tách vật đang thấy với vật ẩn, khuất; không thì tất cả vào `now`. */
  private scan(rt: THREE.WebGLRenderTarget | null, sort = true): void {
    const { scene, camera } = this; this.sort = sort;
    camera.updateWorldMatrix(true, false); this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); this.placed = false;
    for (let i = 0; i < 2; i++) {
      this.now.length = this.later.length = this.lights.length = this.tally = 0;
      this.walk(scene, true);
      const key = `${this.tally},${scene.environment ? 1 : 0},${scene.fog ? 1 : 0},${kindOf(rt)}`;
      if (key === this.key) return;
      this.key = key;
      let k = this.sets.get(key); if (!k) this.sets.set(key, (k = { seen: new WeakMap(), asked: new WeakMap(), done: new WeakMap() }));
      this.known = k;
    }
  }
  private walk(o: THREE.Object3D, shown: boolean): void {
    // nhóm đang ẩn mà có đèn: lúc nó hiện thì bộ đèn đã khác, mồi bây giờ là mồi nhầm bản
    if (shown && !o.visible) { const list = this.sort ? this.later : this.now, had = list.length; this.hiddenLights = 0; this.down(o, false); if (this.hiddenLights) list.length = had; } else this.down(o, shown);
  }
  private down(o: THREE.Object3D, shown: boolean): void {
    const d = o as Thing, l = o as unknown as THREE.Light;
    if (d.material !== undefined) { if (d.geometry && this.known.seen.get(o) !== d.material) (!this.sort || (shown && !empty(d) && this.inView(d)) ? this.now : this.later).push(d); }
    else if (l.isLight) {
      if (!shown) this.hiddenLights++;
      else if (l.layers.test(this.camera.layers)) { this.lights.push(l); const k = KINDS.findIndex((n) => n in l); if (k >= 0) this.tally += 64 ** k + (l.castShadow && k < 3 ? 64 ** (k + 5) : 0); }
    }
    for (let i = 0, c = o.children; i < c.length; i++) this.walk(c[i], shown);
  }
  private inView(o: Thing): boolean {
    if (!o.layers.test(this.camera.layers)) return false;
    if (!o.frustumCulled) return true;
    if (!this.placed) { this.placed = true; this.scene.updateMatrixWorld(); } // vật mới thêm chưa có chỗ đứng
    return (o as unknown as THREE.Sprite).isSprite ? this.frustum.intersectsSprite(o as unknown as THREE.Sprite) : this.frustum.intersectsObject(o);
  }
  /** cùng vật liệu mà khác dáng này thì là chương trình hay pipeline khác */
  private form(o: Thing): string {
    let s = this.forms.get(o.geometry);
    if (s === undefined) { s = ''; for (const k in o.geometry.attributes) { const a = o.geometry.attributes[k]; s += `${k}${a.itemSize}${a.normalized ? 'n' : ''}${(a.array as Float32Array | undefined)?.BYTES_PER_ELEMENT ?? ''} `; } for (const k in o.geometry.morphAttributes) s += k; this.forms.set(o.geometry, s); }
    // InstancedMesh, BatchedMesh cũng mang `type` là Mesh
    return `${s}${o.type}${o.isInstancedMesh ? 'i' : o.isBatchedMesh ? 'b' : ''}${o.instanceColor || o._colorsTexture ? 'c' : ''}${o.morphTexture ? 'm' : ''}${o.castShadow ? 's' : ''}`;
  }
  private depthOf(o: Thing): THREE.Material | null {
    if (!o.castShadow || this.tally < 64 ** 5) return null;
    const m = mats(o.material)[0] as THREE.MeshStandardMaterial, side = m.shadowSide ?? SIDE[m.side], map = m.map ?? null;
    // three chép mấy thứ này từ vật liệu chính sang mỗi lần vẽ bóng
    if (o.customDepthMaterial) return Object.assign(o.customDepthMaterial, { side, map, alphaTest: m.alphaTest });
    const k = `${side}${map ? map.channel : ''}${m.alphaTest > 0}`;
    let d = this.deep.get(k); if (!d) this.deep.set(k, (d = new THREE.MeshDepthMaterial({ side, map, alphaTest: m.alphaTest })));
    return d;
  }
  private programs(m: THREE.Material): Map<string, Program> | undefined { return (this.r.properties.get(m) as { programs?: Map<string, Program> }).programs; }

  /** Vật liệu bị `dispose` mà còn dùng lại: shader của nó đã mất, làm lại từ đầu. */
  private gone = ({ target }: { target: THREE.Material }): void => { for (const k of this.sets.values()) { k.asked.delete(target); k.done.delete(target); k.seen = new WeakMap(); } };
  /** Gửi đi dịch những gì chưa gửi, nhiều nhất `most` vật. Trả những vật vừa gửi. */
  private ask(list: readonly Thing[], most = Infinity): readonly Thing[] {
    const { asked } = this.known, t = performance.now(), fresh: Thing[] = [];
    for (const o of list) {
      if (fresh.length >= most) break;
      const f = this.form(o); let any = false;
      for (const m of mats(o.material)) { let a = asked.get(m); if (!a) { asked.set(m, (a = new Map())); m.addEventListener('dispose', this.gone); } if (!a.has(f)) { a.set(f, t); any = true; } }
      if (any) fresh.push(o);
    }
    if (!fresh.length) return fresh;
    this.pace.until = t + REST;
    // `compile` chỉ cần một thứ duyệt được: đưa đúng danh sách này thì nó không kéo theo vật con, không đếm lặp đèn
    this.compile(this.bare, (f) => { for (const o of fresh) { const d = this.depthOf(o), own = o.material; if (d) { o.material = d; f(o); o.material = own; } } });
    this.compile(this.scene, (f) => { for (const o of fresh) f(o); });
    return fresh;
  }
  private compile(scene: THREE.Scene, traverse: (f: (o: THREE.Object3D) => void) => void): void { this.r.compile({ traverseVisible() {}, traverse } as unknown as THREE.Object3D, this.camera, scene); }
  /** Lượt vẽ bóng của three còn dùng số đèn của lần vẽ TRƯỚC: vừa đổi cảnh thì đặt lại đèn, không thì nó dịch bản khác ngay lúc vẽ. */
  private relight(): void { this.compile(this.scene, () => {}); }
  /** một vật khác cùng vật liệu, cùng dáng đã vẽ rồi */
  private built(o: Thing): boolean {
    const f = this.form(o);
    for (const m of mats(o.material)) if (m.visible && !this.known.done.get(m)?.has(f)) return false;
    this.known.seen.set(o, o.material);
    return true;
  }
  private ready(o: Thing): boolean {
    const f = this.form(o), d = this.depthOf(o);
    for (const m of mats(o.material)) {
      const p = this.programs(m), at = this.known.asked.get(m)?.get(f);
      if (!p || at === undefined) return false; // chưa tới lượt gửi đi dịch
      if (performance.now() - at > GIVE_UP) continue;
      for (const q of p.values()) if (!q.isReady()) return false;
      if (d) for (const q of this.programs(d)?.values() ?? []) if (!q.isReady()) return false;
    }
    return true;
  }
  private admit(o: Thing): void {
    const f = this.form(o), d = this.depthOf(o), { done, seen } = this.known;
    for (const m of mats(o.material)) {
      let s = done.get(m); if (!s) done.set(m, (s = new Set())); s.add(f);
      // hỏi uniform ngay trước khi vẽ: hỏi xen giữa các lệnh vẽ là đứng chờ GPU dựng xong cái trước
      for (const q of this.programs(m)?.values() ?? []) q.getUniforms();
    }
    if (d) for (const q of this.programs(d)?.values() ?? []) q.getUniforms();
    seen.set(o, o.material); this.did++;
  }
  /** Bỏ vật này ra khỏi khung, trừ khi nó đang có hình cũ: thay vật liệu giữa chừng thì giữ hình cũ thêm vài khung. */
  private hide(o: Thing): void {
    const had = this.known.seen.get(o), own = o.material, { mask } = o.layers;
    if (had && mats(had).every((m) => this.programs(m))) { o.material = had; this.undo.push(() => { o.material = own; }); } else { o.layers.mask = 0; this.undo.push(() => { o.layers.mask = mask; }); }
  }
  /** Vẽ riêng mấy vật này vào bộ đệm tí hon cùng kiểu với `rt`, đổ bóng vào bản đồ tí hon: dựng xong pipeline mà không ai thấy. */
  private rehearse(list: readonly Thing[], rt: THREE.WebGLRenderTarget): void {
    const { r, scene, camera } = this, undo: (() => void)[] = [];
    const set = <T extends object, K extends keyof T>(o: T, k: K, v: T[K]) => { const was = o[k]; if (was !== v) { o[k] = v; undo.push(() => { o[k] = was; }); } };
    const kind = kindOf(rt), { type, format, colorSpace } = rt.texture;
    let tiny = this.tiny.get(kind);
    if (!tiny) {
      this.tiny.set(kind, (tiny = new THREE.WebGLRenderTarget(4, 4, { type, format: format as THREE.PixelFormat, samples: rt.samples, stencilBuffer: false, depthTexture: rt.depthTexture ? new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) : null })));
      tiny.texture.colorSpace = colorSpace;
    }
    this.relight();
    const cast = (this.lights as THREE.DirectionalLight[]).filter((l) => l.castShadow).map((l) => ({ l, s: l.shadow, w: l.shadow.mapSize.x, h: l.shadow.mapSize.y, map: l.shadow.map, m: l.shadow.matrix.clone() }));
    for (const { l, s } of cast) { s.map = this.shades.get(l) ?? null; s.mapSize.set(4, 4); }
    for (const l of this.lights) set(l.layers, 'mask', l.layers.mask | WARM);
    for (const o of list) {
      const g = o.geometry as THREE.InstancedBufferGeometry;
      set(o.layers, 'mask', WARM); set(o, 'frustumCulled', false);
      for (let p: THREE.Object3D | null = o; p; p = p.parent) set(p, 'visible', true);
      if (o.isInstancedMesh && !o.count) set(o, 'count', 1);
      if (o.isBatchedMesh) set(o, 'perObjectFrustumCulled', false);
      if (g.instanceCount === 0) set(g, 'instanceCount', 1);
      if (g.drawRange.count === 0) set(g.drawRange, 'count', 3);
      // three tính khối bao ở lần vẽ đầu, lúc này ô còn trống: giữ lại thì sau này vật bị cắt bỏ mãi
      if (o.boundingSphere === null) undo.push(() => { o.boundingSphere = null; });
      if (g.boundingSphere === null) undo.push(() => { g.boundingSphere = null; });
    }
    set(camera.layers, 'mask', WARM); const { needsUpdate } = r.shadowMap; r.shadowMap.needsUpdate = true; set(scene, 'matrixWorldAutoUpdate', false);
    r.setRenderTarget(tiny); r.render(scene, camera);
    for (const { l, s, w, h, map, m } of cast) { if (s.map) this.shades.set(l, s.map as THREE.WebGLRenderTarget); s.map = map; s.mapSize.set(w, h); s.matrix.copy(m); }
    r.shadowMap.needsUpdate = needsUpdate;
    for (let i = undo.length; i--; ) undo[i]();
  }
}
