// Trang thử trại: ?v=menu|lobby|relics|descend|win|lose&n=1..4&p=0..1 (độ sâu cầu thang)&list=id,id,id&whisper=id&me=warrior|mage|healer|archer&demo=a|b|q|r&wild&fate=saved|slain&floor=1..3 (màn kết ngoài rừng)&ch=4&fate=saved|slain (hồ, cửa hang cáo)&age=<giây> (tua cảnh cọp đi)&solo&calm&ready&shot
import type { ChapterId } from '../../shared/chapters.ts';
import type { ClassId, Fate, Slot } from '../../shared/types.ts';
import type { CampSeat, CampView } from './contracts.ts';
import { LAKE } from './render/camp-lake.ts';
import { Camp } from './render/camp.ts';
import { faces } from './ui/pics.ts';
import { Fx } from './render/fx.ts';
import { Gfx } from './render/gfx.ts';
import type { FxCtx } from './contracts.ts';
import { createJuice } from '@hub/core/juice.ts';
import { CAMP_MOMENTS } from './feel.ts';

const q = new URLSearchParams(location.search);
const v = (q.get('v') ?? 'menu') as CampView, me = (q.get('me') ?? 'warrior') as ClassId, solo = q.has('solo'), n = solo ? 1 : +(q.get('n') ?? 4);
if (q.has('shot')) document.body.classList.add('shot');
if (q.has('calm')) document.getElementById('ui')!.classList.add('calm');

const gfx = await Gfx.open(document.getElementById('c') as HTMLCanvasElement), fx = new Fx();
const juice = createJuice({ pipe: gfx, camera: gfx.camera, moments: CAMP_MOMENTS, ear: () => camp.focus, amount: () => 1, calm: () => q.has('calm') });
const camp: Camp = new Camp(fx, juice);
gfx.scene.add(fx.root, camp.root);
addEventListener('resize', () => gfx.resize());
camp.sky = (k) => gfx.setBiome(k);
/** &ch=4: hồ và cửa hang cáo */ const ch: ChapterId = q.get('ch') === '4' ? 4 : 3, wild = q.has('wild') || ch === 4;
if (wild) { camp.outdoors({ chapter: ch, fate: (q.get('fate') ?? undefined) as Fate | undefined, floor: +(q.get('floor') ?? 3) }); }
LAKE.from = +(q.get('age') ?? 0);
gfx.setBiome('camp'); camp.show(true); camp.view(v, true);
camp.offer((q.get('list') ?? 'ember,duoStorm,swift').split(','), q.get('whisper'));
camp.depth(+(q.get('p') ?? 0));

const others = (['warrior', 'mage', 'healer', 'archer'] as ClassId[]).filter((c) => c !== me);
const seats: CampSeat[] = Array.from({ length: n }, (_, i) => ({ id: i + 1, cls: i ? others[i - 1] : me, ready: q.has('ready') && i < 2, me: !i, away: q.has('away') && i === 2 }));

const nav = document.getElementById('nav')!, stats = document.getElementById('stats')!;
for (const s of ['v=menu', 'v=lobby&n=1&solo', 'v=lobby&n=2', 'v=lobby&n=4', 'v=relics&whisper=pact', 'v=descend', 'v=win', 'v=lose', 'v=win&wild&fate=saved', 'v=win&wild&fate=slain', 'v=lose&wild&floor=1', 'v=lose&wild&floor=2', 'v=lose&wild', 'v=win&ch=4&fate=saved', 'v=win&ch=4&fate=slain', 'v=win&ch=4', 'v=lose&ch=4']) { const a = document.createElement('a'); a.href = `?${s}`; a.textContent = s; nav.append(a); }
const button = (text: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; nav.append(b); };
for (const s of ['a', 'b', 'q', 'r'] as Slot[]) button(`chiêu ${s}`, () => camp.demo(s));
button('thôi', () => camp.demo(null));
for (const i of [0, 1, 2, 3]) button(`trỏ ${i + 1}`, () => camp.hover(i));
for (const i of [0, 1, 2, 3]) button(`lấy ${i + 1}`, () => camp.take(i));
for (const s of ['menu', 'lobby'] as CampView[]) button(`sang ${s}`, () => camp.view(s));
button('enter()', () => void camp.enter().then(() => setTimeout(() => { camp.show(false); camp.show(true); camp.view(v, true); }, 800)));

const dots = Array.from({ length: 8 }, () => { const d = document.createElement('div'); d.className = 'dot'; d.hidden = true; document.body.append(d); return d; });
const info = gfx.renderer.info;
info.autoReset = false;
const ctx = { now: () => performance.now() / 1000 } as unknown as FxCtx;
let last = performance.now(), ms = 16, frames = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (dt <= 0) return;
  ms += (dt * 1000 - ms) * 0.05;
  info.reset();
  camp.update(dt, now / 1000, gfx.camera); gfx.airOut(camp.far, true);
  fx.update(dt, ctx.now(), gfx.camera, gfx.pixelRatio);
  gfx.render(dt, camp.focus, camp.dist);
  camp.marks().forEach((m, i) => { for (const [k, x, y] of [[0, m.x, m.y], [1, m.hx, m.hy]]) { const d = dots[i * 2 + k]; d.hidden = false; d.style.left = `${x}px`; d.style.top = `${y}px`; } });
  if (++frames % 20 === 0) stats.textContent = `${info.render.calls} draw · ${info.render.triangles} tam giác · ${ms.toFixed(1)} ms`;
}
requestAnimationFrame(frame);

void Promise.all([camp.load(), wild && camp.loadEnds(+(q.get('floor') ?? 3), ch)]).then(async () => {
  camp.seats(seats, solo);
  void camp.wantRelics();
  const demo = q.get('demo') as Slot | null;
  if (demo) setTimeout(() => camp.demo(demo), 1200);
  const pics = await faces();
  for (const url of Object.values(pics)) { const i = new Image(); i.src = url; document.getElementById('faces')!.append(i); }
  Object.assign(window, { __camp: { camp, gfx, faces: pics, stats: () => ({ calls: info.render.calls, tris: info.render.triangles, ms }) } });
});
