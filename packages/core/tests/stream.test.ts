// Renderer giả: dịch xong lúc nào do bài thử quyết định. Điều phải đúng: vật chưa có shader thì chưa vẽ, có rồi thì phải hiện, và không gì bị sửa dở.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Stream } from '../src/render/stream.ts';

vi.stubGlobal('document', { hidden: false });
interface Shot { /** vật có trong khung */ seen: string[]; tiny: boolean }
function rig() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100), rt = new THREE.WebGLRenderTarget(64, 64);
  camera.position.z = 10; camera.updateMatrixWorld();
  const props = new Map<THREE.Material, { programs: Map<string, { isReady(): boolean; getUniforms(): object }> }>(), asked: string[] = [], shots: Shot[] = [], state = { ready: true, fence: true, target: null as THREE.WebGLRenderTarget | null };
  const gl = { SYNC_STATUS: 1, SIGNALED: 2, SYNC_GPU_COMMANDS_COMPLETE: 3, fenceSync: () => ({}), deleteSync() {}, flush() {}, getSyncParameter: () => (state.fence ? 2 : 0), isContextLost: () => false };
  const renderer = {
    shadowMap: { needsUpdate: false }, getContext: () => gl, setRenderTarget(t: THREE.WebGLRenderTarget | null) { state.target = t; },
    properties: { get(m: THREE.Material) { let p = props.get(m); if (!p) props.set(m, (p = { programs: new Map() })); return p; } },
    compile(list: THREE.Object3D, _c: THREE.Camera, target: THREE.Scene) {
      let lights = 0; target.traverseVisible((o) => { if ((o as THREE.Light).isLight) lights++; });
      list.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material; if (!(m instanceof THREE.MeshDepthMaterial)) asked.push(o.name); (renderer.properties.get(m) as { programs: Map<string, object> }).programs.set(String(lights), { isReady: () => state.ready, getUniforms: () => ({}) }); });
    },
    render(s: THREE.Scene, c: THREE.Camera) { const seen: string[] = []; s.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh && o.layers.test(c.layers)) seen.push(o.name); }); shots.push({ seen, tiny: state.target !== rt }); },
  } as unknown as THREE.WebGLRenderer;
  const stream = new Stream(renderer, scene, camera);
  const add = (name: string, on: THREE.Object3D = scene, mat: THREE.Material = new THREE.MeshStandardMaterial()) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), mat); m.name = name; on.add(m); return m; };
  /** một khung như `Post.render`: trả những vật thấy được, null = giữ hình cũ */
  const frame = (): string[] | null => { renderer.setRenderTarget(rt); if (!stream.begin(rt)) return null; renderer.render(scene, camera); stream.end(); stream.seal(); return shots.at(-1)!.seen; };
  return { scene, camera, rt, stream, state, asked, shots, renderer, add, frame, prime: (all = false) => stream.prime(rt, all, []) };
}
type Rig = ReturnType<typeof rig>;

describe('nạp shader theo luồng', () => {
  let r: Rig; beforeEach(() => { r = rig(); });
  it('chưa dịch xong thì chưa vẽ, xong là hiện; chỉ gửi đi dịch một lần', () => {
    const m = r.add('a'); r.state.ready = false;
    expect([r.frame(), r.frame(), r.stream.pending]).toEqual([[], [], 1]);
    r.state.ready = true;
    expect([r.frame(), r.stream.pending, r.asked, m.layers.mask]).toEqual([['a'], 0, ['a'], 1]);
  });
  it('vật khác cùng vật liệu, cùng dáng thì hiện ngay', () => {
    const m = r.add('a'); r.frame(); r.state.ready = false; r.add('b', r.scene, m.material);
    expect(r.frame()).toEqual(['a', 'b']);
  });
  it('GPU còn dựng lượt trước thì không đưa thêm', () => {
    for (let i = 0; i < 6; i++) r.add(`m${i}`);
    r.state.fence = true; const first = r.frame()!.length; r.state.fence = false;
    expect([first < 6, r.frame()!.length]).toEqual([true, first]);
    r.state.fence = true; for (let i = 0; i < 6; i++) r.frame();
    expect(r.frame()).toHaveLength(6);
  });
  it('thay vật liệu giữa chừng: giữ hình cũ tới khi bản mới xong', () => {
    const m = r.add('a'), old = m.material; r.frame(); const fresh = (m.material = new THREE.MeshStandardMaterial()); r.state.ready = false;
    let drawn: THREE.Material | null = null; const { render } = r.renderer; r.renderer.render = (s, c) => { drawn = m.material as THREE.Material; render.call(r.renderer, s, c); };
    expect([r.frame(), drawn === old, m.material === fresh]).toEqual([['a'], true, true]);
    r.state.ready = true; r.frame(); expect(drawn).toBe(fresh);
  });
  it('vật liệu bị dispose mà dùng lại thì dịch lại', () => {
    const m = r.add('a'); r.frame(); (m.material as THREE.Material).dispose(); r.frame();
    expect(r.asked).toEqual(['a', 'a']);
  });
  it('đổi số đèn: canvas giữ hình cũ tới khi mọi vật đang thấy có bản mới', () => {
    r.add('a'); expect(r.frame()).toEqual(['a']);
    r.scene.add(new THREE.PointLight()); r.state.ready = false; expect(r.frame()).toBeNull();
    r.state.ready = true; let got: string[] | null = null; for (let i = 0; i < 5 && !got; i++) got = r.frame();
    expect(got).toEqual(['a']);
  });
  it('vật đang ẩn được mồi ở bộ đệm tí hon, không lộ ra khung và giữ nguyên trạng thái', () => {
    const g = new THREE.Group(); g.visible = false; r.scene.add(g); const m = r.add('ẩn', g); m.frustumCulled = false; r.add('a');
    let left = 1; for (let i = 0; i < 9 && left; i++) left = r.prime(true);
    expect(left).toBe(0);
    expect(r.shots.some((s) => s.tiny && s.seen.includes('ẩn'))).toBe(true);
    expect([g.visible, m.visible, m.frustumCulled, m.layers.mask, r.camera.layers.mask]).toEqual([false, true, false, 1, 1]);
    g.visible = true; r.state.ready = false; expect(r.frame()).toEqual(['ẩn', 'a']);
  });
  it('InstancedMesh còn 0 ô: mồi xong vẫn 0 ô, và không giữ lại khối bao rỗng', () => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 4); m.count = 0; m.name = 'ô'; r.scene.add(m);
    const { render } = r.renderer; r.renderer.render = (s, c) => { if (m.count) m.computeBoundingSphere(); render.call(r.renderer, s, c); };
    for (let i = 0; i < 9 && r.prime(true); i++);
    expect(r.shots.some((s) => s.seen.includes('ô'))).toBe(true);
    expect([m.count, m.boundingSphere]).toEqual([0, null]);
  });
  it('món gộp chưa vào chỗ lúc settle: xong thì không giữ khối bao nằm ở gốc, vào chỗ rồi vẫn thấy', async () => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 2), side = new Stream(r.renderer, r.scene, r.camera, r.rt); r.scene.add(m);
    await side.settle();
    expect([m.boundingSphere, m.geometry.boundingSphere]).toEqual([null, null]);
    for (let i = 0; i < 2; i++) m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(50, 0, i));
    r.camera.position.set(50, 0, 10); r.camera.updateMatrixWorld();
    expect(new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(r.camera.projectionMatrix, r.camera.matrixWorldInverse)).intersectsObject(m)).toBe(true);
  });
  it('khách: bày ra để mồi rồi dọn ngay, xong thì báo; chưa bày được thì không bắt ai chờ', async () => {
    r.add('a'); let done = false, can = false; const guest = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()); guest.name = 'khách';
    r.stream.guests.push({ put: () => { if (!can) return null; r.scene.add(guest); return () => guest.removeFromParent(); }, done: () => { done = true; } });
    let left = 1; for (let i = 0; i < 9 && left; i++) left = r.prime(true);
    expect([left, done]).toEqual([0, false]);
    can = true; for (let i = 0; i < 9 && !done; i++) r.prime(true);
    expect([done, guest.parent, r.stream.guests.length]).toEqual([true, null, 0]);
    expect(r.shots.some((s) => s.tiny && s.seen.includes('khách'))).toBe(true);
  });
  it('mất context: dịch lại từ đầu', () => {
    r.add('a'); r.frame(); r.stream.reset(); r.state.ready = false;
    expect([r.frame(), r.asked]).toEqual([[], ['a', 'a']]);
  });
});
