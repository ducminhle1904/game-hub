// Gộp khung: độ nhích của ống kính, và vật nào phải đo vận tốc riêng. Sai ở đây không báo lỗi gì, chỉ thấy hình rung nhẹ hoặc vật kéo bóng ma.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

/** những gì đã đem đi đo ở khung vừa rồi: vật gốc, chỗ đứng cũ, bảng xương hay ma trận cũ */
let shown: { src: THREE.Object3D; was: number[]; list: number[] | null; mat?: THREE.ShaderMaterial }[] = [];
vi.mock('../src/render/stream.ts', () => ({
  Stream: class {
    private scene: THREE.Scene;
    constructor(_r: unknown, scene: THREE.Scene) { this.scene = scene; }
    draw() {
      shown = this.scene.children.filter((o) => o.visible).map((o) => {
        const m = (o as THREE.Mesh).material as THREE.ShaderMaterial;
        o.onBeforeRender(null!, null!, null!, null!, m, null!);
        return { src: Object.getPrototypeOf(o), was: m.uniforms.uWas ? [...m.uniforms.uWas.value.elements] : [], list: m.uniforms.tWas?.value && [...m.uniforms.tWas.value.image.data], mat: m };
      });
    }
    dispose() {}
  },
}));
const { Motion } = await import('../src/render/motion.ts'), { nudgeAt } = await import('../src/render/temporal.ts');

describe('độ nhích của ống kính', () => {
  it.each([1, 1.6, 2])('phóng %s lần: nằm trong một điểm ảnh, không trùng chỗ, trung bình gần 0 nên hình không trôi', (grow) => {
    const n = Math.min(32, Math.ceil(8 * grow * grow)), all = Array.from({ length: n }, (_, i) => nudgeAt(i, grow));
    for (const [x, y] of all) { expect(Math.abs(x)).toBeLessThanOrEqual(0.5); expect(Math.abs(y)).toBeLessThanOrEqual(0.5); }
    expect(new Set(all.map(String)).size).toBe(n);
    for (const k of [0, 1]) expect(Math.abs(all.reduce((s, p) => s + p[k], 0) / n)).toBeLessThan(0.08);
    expect(nudgeAt(n, grow)).toEqual(nudgeAt(0, grow));
  });
});

describe('vật nào đo vận tốc riêng', () => {
  const geo = new THREE.BoxGeometry(), eye = new THREE.Matrix4();
  const set = (...objs: THREE.Object3D[]) => {
    const scene = new THREE.Scene(), m = new Motion({ info: { render: { frame: 9 } } } as unknown as THREE.WebGLRenderer, new THREE.PerspectiveCamera());
    scene.add(...objs);
    /** một khung: three cập nhật dáng xương trong lúc vẽ cảnh */
    return (draw: () => void = () => {}) => { m.begin(); scene.updateMatrixWorld(); draw(); m.draw(scene, new THREE.Texture(), 1, 100, eye, eye); return shown.map((s) => s.src); };
  };
  it('chỉ vật dời chỗ, kèm chỗ đứng của khung trước; đứng lại thì thôi', () => {
    const still = new THREE.Mesh(geo), cart = new THREE.Mesh(geo), frame = set(still, cart);
    expect(frame()).toEqual([]);
    cart.position.x = 2;
    expect(frame()).toEqual([cart]); expect(shown[0].was[12]).toBe(0);
    cart.position.x = 5;
    frame(); expect(shown[0].was[12]).toBe(2);
    expect(frame()).toEqual([]);
  });
  it('vật vừa hiện lại sau khi dời ở chỗ khuất không bị coi là vừa bay tới', () => {
    const ghost = new THREE.Mesh(geo), frame = set(ghost);
    frame(); ghost.visible = false; frame(); ghost.position.x = 30; frame(); ghost.visible = true;
    expect(frame()).toEqual([]);
    ghost.position.x = 31; expect(frame()).toEqual([ghost]); expect(shown[0].was[12]).toBe(30);
  });
  it('đồ trong suốt không ghi độ sâu nên không đo', () => {
    const smoke = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true })), frame = set(smoke);
    frame(); smoke.position.x = 1; expect(frame()).toEqual([]);
  });
  it('vật mảnh bay nhanh (mưa, tia lửa): khung nào cũng đánh dấu bằng chính shader và số của nó, không thì bị xoá mất', () => {
    const fall = { value: 3 }, rain = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, uniforms: { fall }, vertexShader: 'void main(){ gl_Position = vec4(0.); }', fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(1.); }' })), frame = set(rain);
    rain.userData.quick = 'k < .5';
    expect(frame()).toEqual([rain]); expect(frame()).toEqual([rain]);
    const { uniforms, vertexShader, fragmentShader } = shown[0].mat!;
    expect(uniforms.fall).toBe(fall); expect(vertexShader).toBe((rain.material as THREE.ShaderMaterial).vertexShader);
    expect(fragmentShader).toContain('void paint()'); expect(fragmentShader).toContain('!(k < .5)'); expect(fragmentShader.match(/void main\(/g)).toHaveLength(1);
  });
  it('nhân vật: luôn đo, bảng xương của khung trước còn nguyên', () => {
    const bone = new THREE.Bone(), g = geo.clone(), n = g.attributes.position.count;
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
    const hero = new THREE.SkinnedMesh(g); hero.add(bone); hero.bind(new THREE.Skeleton([bone]));
    const draw = () => { if (!hero.skeleton.boneTexture) hero.skeleton.computeBoneTexture(); hero.skeleton.update(); }, frame = set(hero);
    expect(frame(draw)).toEqual([]);
    for (const x of [1, 4, 9]) {
      const before = hero.skeleton.boneMatrices![12]; bone.position.x = x;
      expect(frame(draw)).toEqual([hero]);
      expect(hero.skeleton.boneMatrices![12]).toBe(x); expect(shown[0].list![12]).toBe(before);
    }
  });
  it('giữ bản đồ của khung trước để biết chỗ nào vừa lộ ra; vừa đổi cỡ thì chưa có nên dùng tạm của khung này', () => {
    const m = new Motion({ info: { render: { frame: 9 } } } as unknown as THREE.WebGLRenderer, new THREE.PerspectiveCamera()), frame = () => { m.begin(); m.draw(new THREE.Scene(), new THREE.Texture(), 1, 100, eye, eye); return m.texture; };
    m.size(8, 8); const a = frame(); expect(m.past).toBe(a);
    const b = frame(); expect(b).not.toBe(a); expect(m.past).toBe(a);
    frame(); expect(m.past).toBe(b);
    m.size(8, 8); expect(m.past).toBe(b); // gọi lại cùng cỡ thì giữ nguyên
    m.size(16, 8); const c = frame(); expect(m.past).toBe(c);
  });
  it('lô gộp: có món dời thì đo cả lô; ghi lại y như cũ mỗi khung thì coi là đứng yên', () => {
    const lot = new THREE.BatchedMesh(2, 24, 36), a = lot.addInstance(lot.addGeometry(geo)), m = new THREE.Matrix4(), frame = set(lot);
    lot.setMatrixAt(a, m); frame();
    lot.setMatrixAt(a, m); expect(frame()).toEqual([]);
    lot.setMatrixAt(a, m.makeTranslation(3, 0, 0)); expect(frame()).toEqual([lot]); expect(shown[0].list![12]).toBe(0);
    lot.setMatrixAt(a, m); expect(frame()).toEqual([]);
  });
});
