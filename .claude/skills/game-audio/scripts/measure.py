# Đo file âm thanh và chỗ nối của bài lặp. Chạy bằng: uv run --no-project --with imageio-ffmpeg --with numpy python -B measure.py ...
#   measure.py <file, thư mục hoặc mẫu **> ...      bảng số đo, mỗi file một dòng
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
    if a[0] == '--find':
        x = load(a[1])
        for k, v, s, e in find(x):
            kind = 'lặp thẳng' if k > .95 else 'nối bằng loop_at' if v > .8 else 'khó lặp, dùng crossfade'
            print(f'{s:8.3f} -> {e:8.3f}  vòng {e - s:7.2f} giây  khớp sóng {k:5.2f}  khớp phổ {v:5.2f}  {kind}  {seam(x, s, e)[1]}')
        sys.exit()
    table(a)
