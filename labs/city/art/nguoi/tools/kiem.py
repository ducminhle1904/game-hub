"""Kiểm động tác trên file giao (đọc people.bin như shader), đủ mọi khung. kiem.py <mức> <tên...>: chân trượt, chân chạm đất, vòng lặp khớp, mông trên ghế, gối gập, lưng trên nệm, đầu, chiều cao"""
import sys
from canh import *
lv, *names = sys.argv[1:]; MUC = os.environ.get('DIR') or f'{N}/muc-{lv.lower()}'; I = json.load(open(f'{MUC}/people.json')); BI = {b: i for i, b in enumerate(I['bones'])}; bad = []; raw = np.fromfile(f'{MUC}/people.bin', 'f2').reshape(I['height'], I['width'], 4).astype(float)
def test(n, k, v, ok): print(f'  {n:9s}{k:34s}{v}', '' if ok else '  << HỎNG'); None if ok else bad.append((n, k))
tot = max(c['row'] + c['frames'] + 1 for c in I['clips'].values()); L = I['looks']; names = names or list(L); FAM = lambda n: L[n]['fam']; HAS = lambda n, c: FAM(n) in I['clips'][c].get('for', [FAM(n)]); HI = {}; [HI.__setitem__(q['rows'], max(c['row'] + c['frames'] + 1 for k, c in I['clips'].items() if HAS(n, k))) for n, q in L.items()]; assert I['height'] == sum(HI.values()) and all(a + HI[a] in (*HI, I['height']) for a in HI), 'khối hàng lệch'  # trẻ em, người già ít động tác hơn nên khối ngắn hơn
def verts(jobs): return [np.array(o['p']).reshape(-1, 3) for o in dump(jobs)]
import subprocess
from pathlib import Path
B0 = {}; TRI = {}; BAR = np.array([(a / 4, b / 4, 1 - a / 4 - b / 4) for a in range(5) for b in range(5 - a)])
SPEED = dict(cheer=1.6, clap=1.2, dance=1.1, argue=1.4, fall=1.9, hoe=2.2, machine=.8, protest=.6, shop=.9, serve=.9, eat=.9, drink=.9, toast=.9, study=.7, desk=.7, cook=.9, wash=1.0, tend=.7, teach=1.6, hook=.9)  # m/s, tay nhanh nhất hợp lý của từng việc
STAND = 'pray mourn wait cry clap toast serve shop argue shake protest machine hose hoe cheer dance cook wash tend teach'.split()
TOP = dict(eat=(.27, .45), study=(.20, .35), desk=(.27, .375), drink=(.45, .46), serve=(.93, .50))  # mặt bàn, quầy cao bao nhiêu (tính từ gốc động tác), mép ở đâu
def base(n, lod='0'):
    """đỉnh, xương, vùng ở tư thế gốc"""
    a, b = f'{N}/tmp/_k{os.getpid()}.json', f'{N}/tmp/_k{os.getpid()}.out'; js = "import {open,pose} from '%s/tools/doc.mjs'; import fs from 'node:fs'; const P=await open('%s'); const o=pose(P,{who:'%s',lod:'%s',clip:'bind'}); const q=P.nodes.get('%s~%s').getMesh().listPrimitives()[0].getAttribute('_BONE'); fs.writeFileSync('%s',JSON.stringify({p:o.p,z:o.z,i:o.i,b:[...Array(q.getCount()).keys()].map(i=>q.getElement(i,[]))}))" % (N, MUC, n, lod, n, lod, b); subprocess.run(['node', '--input-type=module', '-e', js], check=True); o = json.load(open(b)); os.remove(b); TRI[n, lod] = np.array(o['i']).reshape(-1, 3); return np.array(o['p']).reshape(-1, 3), np.array(o['z']), np.array(o['b'])
for n in names:
    q = L[n]; ok = all(isinstance(q[k], (int, float)) for k in ('rows', 'stride', 'sec')) and abs(q['sec'] - q['secOf'].get('walk', 1)) < 1e-6; test(n, 'rows, stride, sec là số', '%s %s %s' % (q['rows'], q['stride'], q['sec']), ok)  # render nhân thẳng ba số này
    if lv == 'C': ref = dict(m='nam1', f='nu1', boy='trai1', girl='gai1', ong='ong1', ba='ba1')[FAM(n)]; ja, jb = [np.load(f'{N}/tmp/c/{x}-xuong.npz')['B'][:23, :3, 3] for x in (n, ref)]; e_ = np.linalg.norm(ja - jb, axis=1).max(); test(n, 'khung xương khớp động tác', '%.1f mm' % (e_ * 1000), e_ < .003)  # gai3 từng dựng trên thân bé trai mà chạy động tác bé gái: chân quệt đất
    P, Z, W = base(n); row0 = L[n]['rows']; w = np.where(W[:, 2] > 253, 1., W[:, 2] / 255)[:, None]; body = (W[:, 0] != BI['head']) & (Z != 2) & (Z != 7)
    def fr(c, f): m = raw[row0 + I['clips'][c]['row'] + f].reshape(-1, 3, 4); q = lambda b: np.einsum('nij,nj->ni', m[b][:, :, :3], P) + m[b][:, :, 3]; return q(W[:, 0]) * w + q(W[:, 1]) * (1 - w)
    if lv == 'C': f = json.load(open(f'{N}/tmp/c/{n}.json'))['face']; Pc, Zc, Wc = base(n, 'c'); e = [Zc[(np.linalg.norm(Pc - np.array(f[k]) - [0, 0, .008], axis=1) < .022) & (Wc[:, 0] == BI['head'])] for k in ('LEye', 'REye')]; test(n, 'mắt giữ màu gốc', '%d, %d đỉnh vùng 0' % tuple((q == 0).sum() for q in e), all((q == 0).sum() >= 8 for q in e) and not any(np.isin(q, [3, 4, 5, 6, 7]).any() for q in e))  # từng có người mắt nhuộm màu mũ
    top, foot = P[:, 1].max(), P[:, 1].min(); chin = P[(W[:, 0] == BI['head']) & (Z == 1)][:, 1].min(); test(n, 'cao, đầu chiếm 1/', '%.3f m, %.2f' % (top - foot, (top - foot) / (top - chin)), 1.55 <= top <= 1.93 if n != 'child' and q.get('age') != 'child' else 1.0 < top < 1.4)
    for c, q in I['clips'].items():
        if not HAS(n, c): continue
        F = [fr(c, i) for i in range(q['frames'] + 1)]; end = F[0] if q.get('loop', True) else fr('hurt', 0); test(n, f'{c}: ' + ('vòng lặp hở' if q.get('loop', True) else 'nối vào nằm đau'), '%.1f mm' % (np.abs(end - F[-1]).max() * 1000), np.abs(end - F[-1]).max() < .004); step = max(np.abs(F[i + 1] - F[i]).max() for i in range(len(F) - 1)); sec = q['sec'] * L[n]['secOf'].get(c, 1) / q['frames']; test(n, f'{c}: nhảy khung lớn nhất', '%.0f mm' % (step * 1000), step < max(.065 * max(1, sec * 20), 4.2 * (q['stride'] * L[n]['stride'] if c in ('walk', 'carry', 'litter', 'run', 'support', 'helped') else SPEED.get(c, 0)) * q['sec'] * L[n]['secOf'].get(c, 1) / q['frames']))
        lo = np.array([f[:, 1].min() for f in F])
        if c in ('idle', 'talk', 'walk', 'hug', 'carry', 'litter', 'support', 'helped', *STAND): test(n, f'{c}: điểm thấp nhất', '%.0f tới %.0f mm' % (lo.min() * 1000, lo.max() * 1000), lo.min() > -.012 and lo.max() < .015)
        if c in ('walk', 'carry', 'litter', 'run', 'support', 'helped'):
            v = q['stride'] * (1 if q.get('fixed') else L[n]['stride']); dt = q['sec'] * L[n]['secOf'].get(c, 1) / q['frames']; sl = []
            for s in 'lr':
                k = np.isin(W[:, 0], [BI[f'foot-{s}'], BI[f'toe-{s}']]) & (W[:, 2] > 200); ids = np.flatnonzero(k & (P[:, 1] < .02)); H = np.array([f[ids] for f in F[:-1]])
                if c == 'run': G_ = np.array([f[ids] for f in F]); H = np.concatenate([G_[:-1] * (1 - a) + G_[1:] * a for a in np.arange(4) / 4], 1).reshape(len(F) - 1, 4, len(ids), 3).reshape(-1, len(ids), 3); dt = q['sec'] * L[n]['secOf'].get(c, 1) / q['frames'] / 4  # bước chạy chạm đất có 2, 3 khung: đo cả giữa hai khung, engine cũng nội suy thẳng như vậy
                T_ = np.arange(len(H))[:, None] * v * dt; low = H[:, :, 1] < max(.008, lo.min() + .008)
                for j in range(len(ids)):
                    g = H[:, j, 2] + T_[:, 0]; x = H[:, j, 0]; i = 0
                    while i < len(H):
                        if not low[i, j]: i += 1; continue
                        e = i
                        while e + 1 < len(H) and low[e + 1, j]: e += 1
                        if e - i > 2: sl.append(np.hypot(np.ptp(g[i + 1:e]) if e - i > 2 else 0, np.ptp(x[i + 1:e])))
                        i = e + 1
            test(n, f'{c}: đế giày trượt khi chạm đất', 'giữa %.1f, xấu nhất %.1f mm (%.2f m/s)' % (np.median(sl) * 1000, max(sl) * 1000, v), max(sl) < .03) if sl else test(n, f'{c}: có lúc chạm đất', 'không', False)
        if c in ('idle', 'talk'):
            k = P[:, 1] < .02; H = np.array([f[k] for f in F]); d = np.ptp(H[:, :, [0, 2]], axis=0).max(); test(n, f'{c}: bàn chân xê dịch', '%.1f mm' % (d * 1000), d < .012)
        if c == 'sit':
            J = lambda b, f: (raw[row0 + q['row'] + f].reshape(-1, 3, 4)[BI[b]]); an = []
            for f in (0, q['frames'] // 2):
                a, b = J('thigh-l', f)[:, :3] @ [0, -1, 0], J('calf-l', f)[:, :3] @ [0, -1, 0]; an.append(np.degrees(np.arccos(np.clip(a @ b, -1, 1))))
            hx = lambda b: raw[row0 + q['row']].reshape(-1, 3, 4)[BI[b]]
            test(n, 'sit: gối gập', '%.0f độ' % np.mean(an), 60 < np.mean(an) < 115); k = np.isin(W[:, 0], [BI['pelvis'], BI['thigh-l'], BI['thigh-r'], *[BI[b] for b in ('sk-t-l', 'sk-t-r', 'sk-k-l', 'sk-k-r') if b in BI]]) & ((Z == 4) | (Z == 0)); t_ = TRI[n, '0']; t_ = t_[k[t_].all(1)]; xa = np.isin(W[t_, 0], [BI[b] for b in ('sk-k-l', 'sk-k-r') if b in BI]).any(1); S_ = np.einsum('bk,tkc->tbc', BAR, F[0][t_]); S_ = np.concatenate([S_[~xa].reshape(-1, 3), (lambda q: q[np.abs(q[:, 2]) < .10])(S_[xa].reshape(-1, 3))]); S_ = S_[np.abs(S_[:, 2]) < .21]  # vải váy ở mức gối rủ trước mép ghế: chỉ tính phần ngay dưới mông  # đo trên bề mặt, không chỉ ở đỉnh lưới
            k = np.ones(1, bool) if len(S_) else np.zeros(1, bool); loose = bool(L[n].get('skirt') or L[n].get('job'))  # váy, áo dài, đồ bảo hộ: gấu vải rủ thấp hơn người; người thì chung khung với người mặc quần nên đã đo ở đó
            m = S_[:, 1].min() if len(S_) else 9; test(n, 'sit: mông so mặt ghế', '%.0f mm' % (m * 1000), -.05 < m < .025); test(n, 'sit: đế giày so mặt đất', '%.0f mm' % ((lo.min() + .48) * 1000), lo.min() > -.495)
        if c == 'lie': y = F[0]; test(n, 'lie: dài x rộng, đáy', '%.2f x %.2f m, %.0f mm' % (np.ptp(y[:, 2]), np.ptp(y[:, 0]), y[body][:, 1].min() * 1000), np.ptp(y[:, 2]) < 2.02 and np.ptp(y[:, 0]) < .95 and abs(y[body][:, 1].min()) < .03)
        if c in TOP or c in ('praySit', 'nap'):
            hand = np.isin(W[:, 0], [BI[b] for b in ('hand-l', 'hand-r', 'fing-l', 'fing-r')])
            if c != 'serve': test(n, f'{c}: đế giày so mặt đất', '%.0f mm' % ((lo.min() + .48) * 1000), lo.min() > -.495)
            if c in TOP: y0, z0 = TOP[c]; d = np.array([(f[hand & (f[:, 2] > z0)][:, 1].min() if (hand & (f[:, 2] > z0)).any() else 9) - y0 for f in F]); test(n, f'{c}: tay so mặt bàn', 'thấp nhất %.0f mm, khung %d, tay %s' % (d.min() * 1000, d.argmin(), (lambda f: 'trái' if P[np.flatnonzero(hand & (f[:, 2] > z0))[f[hand & (f[:, 2] > z0)][:, 1].argmin()], 0] > 0 else 'phải')(F[d.argmin()]) if d.min() < 8 else '-'), -.014 < d.min() < .035)  # găng, tay áo rộng thì vải chạm trước; lap = ~np.isin(W[:, 0], [BI[b] for b in ('hand-l', 'hand-r', 'fing-l', 'fing-r', 'farm-l', 'farm-r')]) & (Z != 7); cut = max(int((lap & (f[:, 2] > z0 + .015) & (f[:, 1] < y0 - .002) & (f[:, 1] > y0 - .035)).sum()) for f in F); test(n, f'{c}: thân, đùi xuyên mặt bàn', '%d đỉnh' % cut, cut == 0)
        if c in ('patient', 'hurt'): y = F[0]; lb = min(f[body][:, 1].min() for f in F); test(n, f'{c}: đáy (không tính tóc), bề cao', '%.0f mm, %.2f m' % (lb * 1000, y[body][:, 1].max() - lb), -.05 < lb < .03 and y[body][:, 1].max() < .72)
        if c == 'fall': lb = min(f[body][:, 1].min() for f in F); test(n, 'fall: điểm thấp nhất, không tính tóc', '%.0f mm' % (lb * 1000), lb > -.05)
        if c in ('treat', 'hook'): test(n, f'{c}: chạm đất, đầu cao', '%.0f mm, %.2f m' % (lo.min() * 1000, F[0][:, 1].max()), -.03 < lo.min() < .02 and .75 < F[0][:, 1].max() < 1.45)  # quỳ thẳng người 1,30 m, cộng mũ hay tóc xù
print(lv, 'HỎNG %d' % len(bad) if bad else 'ĐẠT', bad or '')
