import { createRequire } from 'node:module';
const { chromium } = createRequire('__REPO__/package.json')('playwright-core');
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
for (const q of ['high', 'low']) {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const L = []; p.on('pageerror', (x) => L.push(x.message));
  await p.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); window.__stop = false; window.requestAnimationFrame = (f) => (window.__stop ? 0 : r(f)); });
  await p.goto(`http://127.0.0.1:5431/games/city-skyline/dev-skyline.html?view=khu-pho&q=${q}`); await p.waitForFunction(() => window.dev && document.querySelector('canvas').pipe?.pending === 0, null, { timeout: 25000 }); await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    const { gfx, camera } = window.dev, pipe = document.querySelector('canvas').pipe; let scene = gfx.scene ?? camera.parent; const all = []; scene.traverse((o) => all.push(o));
    const src = await (await fetch('/games/city-skyline/client/src/render/gfx.ts')).text(), url = src.match(/from "([^"]*three[^"]*)"/)[1], THREE = await import(url); const F32 = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n), Geo = THREE.BufferGeometry;
    // quả cầu 24 x 21 = khoảng 1.000 tam giác, bán kính 1,2 m
    const P = [], N = [], I = [], U = 25, V = 21; for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) { const a = (i / U) * 6.2832, c = (j / V) * 3.1416, x = Math.sin(c) * Math.cos(a), y = Math.cos(c), z = Math.sin(c) * Math.sin(a); P.push(x * 1.2, y * 1.2, z * 1.2); N.push(x, y, z); }
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i, d = a + U + 1; I.push(a, a + 1, d, d, a + 1, d + 1); }
    const g = new Geo(); g.setAttribute('position', F32(P, 3)); g.setAttribute('normal', F32(N, 3)); const col = F32(new Float32Array(P.length).fill(0.5), 3); g.setAttribute('color', col); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.8 }), IM = THREE.InstancedMesh;
    const max = 2000, mesh = new IM(g, m, max); mesh.frustumCulled = false; const M = new THREE.Matrix4(), v = new THREE.Vector3(); camera.updateMatrixWorld();
    for (let i = 0; i < max; i++) { const h = (i * 0.61803) % 1, k = (i * 0.75488) % 1, dep = 30 + 170 * ((i * 0.56984) % 1), t = Math.tan((camera.fov * Math.PI) / 360) * dep; v.set((h * 2 - 1) * t * camera.aspect, (k * 2 - 1) * t, -dep).applyMatrix4(camera.matrixWorld); M.identity().setPosition(v); mesh.setMatrixAt(i, M); }
    mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = false; scene.add(mesh); mesh.count = 10; await pipe.settle({ all: true }); window.__stop = true; await new Promise((r) => setTimeout(r, 200));
    const gl = pipe.renderer?.getContext?.() ?? document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4), sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
    const C = [0, 250, 500, 1000, 2000], T = C.map(() => []), time = (n) => { mesh.count = n; mesh.visible = n > 0; pipe.render(0); sync(); const t = performance.now(); for (let k = 0; k < 6; k++) pipe.render(0); sync(); return (performance.now() - t) / 6; };
    for (let r = 0; r < 14; r++) for (let i = 0; i < C.length; i++) T[i].push(time(C[(i + r) % C.length])) && ([T[i], T[(i + r) % C.length]].length) ;
    // gom lại đúng cấu hình
    const R = C.map(() => []); for (let r = 0; r < 14; r++) for (let i = 0; i < C.length; i++) R[(i + r) % C.length].push(T[i][r]);
    return { tri: I.length / 3, ms: C.map((c, i) => { const s = R[i].sort((a, z) => a - z); return [c, +s[Math.floor(s.length * 0.25)].toFixed(2), +s[Math.floor(s.length / 2)].toFixed(2)]; }), lv: pipe.level };
  });
  console.log(q, JSON.stringify(out), L.length ? L : ''); if (q === 'high') await p.screenshot({ path: '/private/tmp/city/kiem/tamgiac.png' }); await p.close();
}
await b.close();
