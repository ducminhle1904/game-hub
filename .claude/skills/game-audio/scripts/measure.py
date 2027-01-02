# Đo file âm thanh và chỗ nối của bài lặp. Chạy bằng: uv run --no-project --with imageio-ffmpeg --with numpy python -B measure.py ...
#   measure.py <file, thư mục hoặc mẫu **> ...      bảng số đo, mỗi file một dòng
#   measure.py --music <file, thư mục> ...           nhịp, giọng, độ dày: để chọn nhạc khi không nghe được
#   measure.py --seam <file> <start> <end>          chấm chỗ nối (giây, như loopStart, loopEnd); thoát mã 1 nếu hỏng
#   measure.py --seam <music.json> <thư mục bài>    chấm mọi bài trong music.json {tên: {start, end}}
#   measure.py --find <file>                        dò điểm lặp cho bài không ghi sẵn
import glob, json, os, re, sys
import numpy as np
from kit import SR, band, integrated, load, momentary

sys.stdout.reconfigure(encoding='utf-8')
EXT = re.compile(r'\.(mp3|ogg|wav|flac|aiff?|m4a|opus)$', re.I)
def db(p): return 10 * np.log10(np.maximum(p, 1e-12))
def files(args):
    for a in args:
        for f in [a] if os.path.isfile(a) else sorted(glob.glob(os.path.join(glob.escape(a), '**/*') if os.path.isdir(a) else a, recursive=True)):
            if EXT.search(f) and '__MACOSX' not in f: yield f

def table(args):
    print(f'{"file":44} {"giây":>7} {"LUFS":>6} {"M":>6} {"đỉnh":>6} {"trầm%":>5} {"sáng Hz":>7} {"rộng%":>5} {"loa nhỏ":>7} {"đầu":>5} {"cuối":>5}')
    for f in files(args):
        x = load(f)
        m = x.mean(1)
        p = np.abs(np.fft.rfft(m))**2
        fr = np.fft.rfftfreq(len(m), 1 / SR)
        edge = int(.1 * SR)
        M = momentary(x)
        thin = momentary(np.stack([band(x[:, c], 300, 30000) for c in (0, 1)], 1)) - M
        side = 100 * ((x[:, 0] - x[:, 1])**2).sum() / max(((x[:, 0] + x[:, 1])**2).sum(), 1e-12)
        name = '/'.join(f.replace('\\', '/').split('/')[-2:])
        print(f'{name[-44:]:44} {len(x) / SR:7.2f} {integrated(x):6.1f} {M:6.1f} {20 * np.log10(abs(x).max() + 1e-9):6.1f} {100 * p[fr < 120].sum() / (p.sum() + 1e-12):5.0f} '
              f'{(p * fr).sum() / (p.sum() + 1e-12):7.0f} {side:5.1f} {thin:7.1f} {db((x[:edge]**2).mean()):5.0f} {db((x[-edge:]**2).mean()):5.0f}')

NOTES = 'C C# D D# E F F# G G# A A# B'.split()
MAJOR, MINOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
def feel(x):
    """(nhịp một phút, giọng, số tiếng gõ mỗi giây, độ dao động to nhỏ dB, % năng lượng trống và trầm theo bốn phần bài)."""
    hop, win, m = 512, 2048, x.mean(1)
    n = (len(m) - win) // hop
    S = np.stack([np.abs(np.fft.rfft(m[i * hop:i * hop + win] * np.hanning(win))) for i in range(n)])
    fr, fps = np.fft.rfftfreq(win, 1 / SR), SR / hop
    flux = np.maximum(0, np.diff(np.log1p(50 * S / S.max()), axis=0)).sum(1)
    flux -= np.convolve(flux, np.ones(43) / 43, 'same')
    f = np.maximum(flux, 0)
    ac = np.fft.irfft(np.abs(np.fft.rfft(f, 2 * len(f)))**2)[:len(f)]
    bpm = np.arange(60, 181, .5)
    at = lambda k: np.interp(60 * fps / bpm * k, np.arange(len(ac)), ac)
    tempo = bpm[((at(1) + .5 * at(2) + .5 * at(4)) * np.exp(-.5 * (np.log2(bpm / 110) / .7)**2)).argmax()]
    peaks = (f[1:-1] > f[:-2]) & (f[1:-1] >= f[2:]) & (f[1:-1] > f.std())
    big, k = 16384, (np.fft.rfftfreq(16384, 1 / SR) > 100) & (np.fft.rfftfreq(16384, 1 / SR) < 2000)
    C = np.sqrt(sum(np.abs(np.fft.rfft(m[i:i + big] * np.hanning(big)))**2 for i in range(0, max(1, len(m) - big), big)))[k]
    pc = np.round(12 * np.log2(np.fft.rfftfreq(big, 1 / SR)[k] / 440) + 69).astype(int) % 12
    c = np.bincount(pc, C, 12)
    key = max((np.corrcoef(np.roll(t, r), c)[0, 1], NOTES[r] + s) for s, t in ((' trưởng', MAJOR), (' thứ', MINOR)) for r in range(12))[1]
    lv = db((x[:len(x) // SR * SR].reshape(-1, SR * 2)**2).mean(1))
    q = [db((p**2).mean()) for p in np.array_split(x, 4)]
    return tempo, key, peaks.sum() / (len(m) / SR), np.percentile(lv, 90) - np.percentile(lv, 10), ' '.join(f'{v - max(q):+.0f}' for v in q)

def seam(x, start, end):
    """(hỏng?, câu mô tả). So bước nhảy và chênh độ to ở chỗ nối với chính những gì có sẵn trong bài."""
    s, e, b = round(start * SR), round(end * SR), int(.05 * SR)
    if e > len(x) or e - s < 2 * SR: return True, f'điểm lặp {start}..{end} nằm ngoài file dài {len(x) / SR:.2f} giây'
    y = x[s:e]
    jump, usual = abs(y[0] - y[-1]).max(), np.percentile(abs(np.diff(y, axis=0)), 99.9)
    lv = db((y[:len(y) // b * b].reshape(-1, b * 2)**2).mean(1))
    step, steps = abs(lv[0] - db((y[-b:]**2).mean())), np.percentile(abs(np.diff(lv)), 99)
    bad = [w for w, c in (('LỤP BỤP', jump > usual), ('HẪNG ĐỘ TO', step > max(steps, 1))) if c]
    return bool(bad), f'{"HỎNG " + ", ".join(bad) if bad else "ổn"} | nhảy {jump:.4f} (trong bài tới {usual:.4f}) | chênh {step:.1f} dB (trong bài tới {steps:.1f})'

def find(x, top=5):
    """Tìm a < b sao cho đoạn sau a giống đoạn sau b: dò thô bằng phổ mỗi 50 ms, rồi khớp tới từng mẫu."""
    hop, win, m = int(.05 * SR), 4096, x.mean(1)
    n = (len(m) - win) // hop
    edges = np.geomspace(60, 8000, 41)
    fr = np.fft.rfftfreq(win, 1 / SR)
    which = np.digitize(fr, edges)
    spec = np.stack([np.bincount(which, np.abs(np.fft.rfft(m[i * hop:i * hop + win] * np.hanning(win)))**2, 42)[1:41] for i in range(n)])
    F = np.log10(spec + 1e-6)
    F -= F.mean(0)
    F /= np.linalg.norm(F, axis=1, keepdims=True) + 1e-9
    span, found = 40, []  # so 2 giây
    for lag in range(min(int(30 * SR / hop), n // 2), n - span):  # vòng ngắn hơn 30 giây nghe ra ngay
        c = np.concatenate([[0], np.cumsum((F[:n - lag] * F[lag:]).sum(1))])
        v = (c[span:] - c[:-span]) / span
        i = int(v.argmax())
        found.append((v[i] + .02 * lag / n, v[i], i, i + lag))  # ngang điểm thì chọn vòng dài
    out = []
    for _, v, i, j in sorted(found, reverse=True):
        if all(abs((j - i) - (q - p)) > 10 for _, p, q in out): out.append((v, i, j))
        if len(out) == top: break
    res = []
    for v, i, j in out:
        a, L, r = i * hop, SR, hop * 2
        lo = max(0, j * hop - r)
        ref, near = m[a:a + L], m[lo:j * hop + r + L]
        k = np.fft.irfft(np.fft.rfft(near, 2 * len(near)) * np.conj(np.fft.rfft(ref, 2 * len(near))))[:len(near) - len(ref) + 1]
        e = np.concatenate([[0], np.cumsum(near**2)])
        k /= np.sqrt((e[len(ref):] - e[:-len(ref)])[:len(k)] * (ref**2).sum()) + 1e-9
        q = int(k.argmax())
        # cả giây sau đó hai chỗ đều giống nhau: nối ở mẫu ít nhảy nhất
        b, d = lo + q, min(L, len(x) - lo - q)
        t = int(abs(x[a:a + d] - x[b - 1:b - 1 + d]).max(1).argmin())
        res.append((float(k[q]), v, (a + t) / SR, (b + t) / SR))
    return sorted(res, key=lambda t: -t[0])

if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: raise SystemExit('cách dùng: measure.py <file...> | --seam <file> <start> <end> | --seam <music.json> <thư mục> | --find <file>')
    if a[0] == '--seam':
        todo = [(a[1], a[1], float(a[2]), float(a[3]))] if len(a) == 4 else [(n, os.path.join(a[2], n + '.mp3'), p['start'], p['end']) for n, p in json.load(open(a[1], encoding='utf-8')).items()]
        res = [(n, *seam(load(f), s, e)) for n, f, s, e in todo]
        for n, _, t in res: print(f'{os.path.basename(n):16} {t}')
        sys.exit(any(r[1] for r in res))
    if a[0] == '--music':
        print(f'{"file":60} {"giây":>5} {"LUFS":>6} {"nhịp":>5} {"giọng":9} {"gõ/giây":>7} {"lên xuống":>9} {"sáng Hz":>7}  bốn phần bài (dB so phần to nhất)')
        for f in files(a[1:]):
            x = load(f)
            p = np.abs(np.fft.rfft(x.mean(1)))**2
            t, key, rate_, sway, q = feel(x)
            print(f'{os.path.basename(f)[:60]:60} {len(x) / SR:5.0f} {integrated(x):6.1f} {t:5.0f} {key:9} {rate_:7.1f} {sway:9.1f} {(p * np.fft.rfftfreq(len(x), 1 / SR)).sum() / p.sum():7.0f}  {q}')
        sys.exit()
    if a[0] == '--find':
        x = load(a[1])
        for k, v, s, e in find(x):
            kind = 'lặp thẳng' if k > .95 else 'nối bằng loop_at' if v > .8 else 'khó lặp, dùng crossfade'
            print(f'{s:8.3f} -> {e:8.3f}  vòng {e - s:7.2f} giây  khớp sóng {k:5.2f}  khớp phổ {v:5.2f}  {kind}  {seam(x, s, e)[1]}')
        sys.exit()
    table(a)
