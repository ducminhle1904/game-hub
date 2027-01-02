# Đồ nghề dựng tiếng và nhạc bằng numpy: nạp, đo độ to, cắt, trộn, vang, mẫu âm tự tạo, điểm lặp, ghi mp3.
# Sóng luôn là mảng (số mẫu, 2) kiểu float, 44100 Hz; hàm tạo âm trả mảng một kênh, bọc bằng st() để thành hai kênh.
# Dùng: sys.path.insert(0, '<skill>/scripts'); from kit import *
# Nghe thử mọi mẫu âm: uv run --no-project --with imageio-ffmpeg --with numpy python -B kit.py <thư mục ra>
import glob, os, re, subprocess, sys
import numpy as np, imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100


# ── file ──
def load(path, start=0, sec=None):
    cut = (['-ss', str(start)] if start else []) + (['-t', str(sec)] if sec else [])
    r = subprocess.run([FF, '-v', 'error', *cut, '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    if not r.stdout: raise SystemExit(f'không đọc được {path}: {r.stderr.decode(errors="replace").strip()}')
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
def save(path, x, rate='128k'):
    """Ghi mp3 không kèm giờ và tên máy: dựng lại ra file trùng từng byte."""
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    subprocess.run([FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', rate,
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', path],
                   input=x.astype(np.float32).tobytes(), check=True)


# ── độ to, BS.1770 ──
def _bi(z, b, a): return (b[0] + b[1] * z + b[2] * z * z) / (1 + a[0] * z + a[1] * z * z)
def _k(x):
    n = len(x)
    m = 1 << (n + SR // 10).bit_length()
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(m, 1 / SR) / 48000)  # hệ số chuẩn viết cho 48 kHz
    h = _bi(z, (1.53512485958697, -2.69169618940638, 1.19839281085285), (-1.69065929318241, .73248077421585)) * _bi(z, (1, -2, 1), (-1.99004745483398, .99007225036621))
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * h[:, None], m, axis=0)[:n]
def _blocks(x, hop=.1):
    w = int(.4 * SR)
    if len(x) < w: x = np.pad(x, ((0, w - len(x)), (0, 0)))
    c = np.concatenate([[0], np.cumsum((_k(x)**2).sum(1))])
    i = np.arange(0, len(c) - w, int(hop * SR))
    return (c[i + w] - c[i]) / w
def _db(p): return -.691 + 10 * np.log10(np.maximum(p, 1e-12))
def momentary(x):
    """LUFS 400 ms lớn nhất: thước cho tiếng ngắn."""
    return float(_db(_blocks(x, .05).max()))
def integrated(x):
    """LUFS cả bài, có cổng: thước cho nhạc và tiếng nền."""
    b = _blocks(x)
    b = b[_db(b) > -70]
    return float(_db(b[_db(b) > _db(b.mean()) - 10].mean())) if len(b) else -99.


# ── chỉnh ──
def st(m): return np.stack([m, m], 1)
def to(x, lufs): return x * 10**((lufs - momentary(x)) / 20)
def limit(x):  # bo đỉnh mềm, trần 0,98
    return np.where(abs(x) < .8, x, np.sign(x) * (.8 + .18 * np.tanh((abs(x) - .8) / .18)))
def fade(x, a=.001, b=.04):
    x, n, m = x.copy(), int(a * SR), min(int(b * SR), len(x))
    x[:n] *= np.linspace(0, 1, n)[:, None]
    x[len(x) - m:] *= np.linspace(1, 0, m)[:, None]
    return x
def rate(x, r):
    """Nhanh r lần, cao lên theo. r = 0,6 đến 0,8 làm vật nặng và to hơn."""
    i = np.linspace(0, len(x) - 1, int(len(x) / r))
    return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def mix(sec, *parts):
    """Trộn các lớp (giây bắt đầu, sóng, hệ số)."""
    o = np.zeros((int(sec * SR), 2))
    for at, x, gain in parts:
        s = int(at * SR)
        e = min(len(o), s + len(x))
        if e > s: o[s:e] += x[:e - s] * gain
    return o
def band(m, lo, hi):
    """Lọc một kênh, giữ lo..hi Hz."""
    f = np.fft.rfftfreq(len(m), 1 / SR)
    return np.fft.irfft(np.fft.rfft(m) / (1 + (lo / np.maximum(f, 1))**4) / (1 + (f / hi)**4), len(m))
def reverb(x, wet=.3, tail=1.6, damp=3.6, seed=7):
    """Vang phòng đá. wet .1 = gần, khô; .25 đến .35 = hầm; .5 = đại điện. damp nhỏ hơn thì ngân lâu hơn."""
    r, t = np.random.default_rng(seed), T(tail + .3)
    ir = np.stack([band(r.standard_normal(len(t)), 180, 3800) * np.exp(-t * damp) for _ in (0, 1)], 1)
    ir /= np.sqrt((ir**2).sum(0))
    y = np.pad(x, ((0, int(tail * SR)), (0, 0)))
    n = len(y) + len(ir)
    return fade(y + np.fft.irfft(np.fft.rfft(y, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:len(y)] * wet, .001, .3)
def finish(x, lufs, wet=0, tail=1.6):
    """Bước cuối của một tiếng: vang, đưa về độ to, vuốt hai đầu, bo đỉnh. File dài thêm `tail` giây: tiếng bắn liên tục thì để .3."""
    return limit(fade(to(reverb(x, wet, tail) if wet else x, lufs)))


# ── mẫu âm tự tạo: trả một kênh, cỡ khoảng -1..1 ──
def T(s): return np.arange(int(s * SR)) / SR
def decay(s, k): return np.exp(-T(s) * k)
def noise(s, seed=1): return np.random.default_rng(seed).standard_normal(int(s * SR)) / 3
def sweep(s, a, b):
    """Sin trượt từ a tới b Hz. Nền của mọi cú đập."""
    k = np.log(b / a) / s
    return np.sin(2 * np.pi * a * (np.exp(k * T(s)) - 1) / k)
def thump(s=.5, a=120, b=45, k=9, drive=3):
    """Cú nặng. Gần như mất hẳn trên loa nhỏ (hụt khoảng 19 LU): luôn trộn thêm knock hoặc crack."""
    return np.tanh(drive * sweep(s, a, b) * decay(s, k))
def knock(s=.12, a=620, b=340, k=28):
    """Cú gõ dải giữa: phần của cú nặng mà loa nhỏ còn phát được."""
    return sweep(s, a, b) * decay(s, k)
def whoosh(s=.3, lo=350, hi=3200, seed=1):
    """Gió: vung, lướt, tên bay."""
    return band(noise(s, seed), lo, hi) * np.sin(np.pi * T(s) / s)**2
def crack(s=.3, lo=300, hi=1600, k=14, seed=1):
    """Vỡ, đất đá."""
    return band(noise(s, seed), lo, hi) * decay(s, k)
def pluck(f, s=1.6, hold=.994, seed=1):
    """Dây gảy (Karplus-Strong): đàn lia, dây cung (f = 160, nhân decay nhanh)."""
    n = int(SR / f)
    o = np.zeros(int(s * SR))
    o[:n] = band(np.tile(noise(n / SR + .001, seed)[:n], 3), 60, 5000)[:n]
    for i in range(n, len(o), n):
        q = o[i - n:i]
        e = min(n, len(o) - i)
        o[i:i + e] = (.5 * hold * (q + np.roll(q, 1)))[:e]
    return o / abs(o).max()
def bell(f, s=3.4):
    """Chuông: bồi âm lệch kiểu chuông thật."""
    return sum(a * np.sin(2 * np.pi * f * r * T(s)) * decay(s, d)
               for r, a, d in ((.5, .5, .8), (1, 1, 1.1), (1.19, .6, 1.5), (1.5, .4, 1.9), (2, .5, 2.2), (2.76, .3, 3.4), (4.1, .15, 5))) / 2
def choir(fs, s=2.5):
    """Bè người ngân a, mỗi tần số một giọng."""
    return sum(np.tanh(band(np.sign(np.sin(2 * np.pi * f * T(s) + .05 * np.sin(10 * np.pi * T(s)) * f / 20)) * .5, 250, 1300))
               for f in fs) * np.minimum(1, np.minimum(T(s) / .5, s - T(s))) / len(fs)
def horn(f=294, s=.62, rise=70, trem=13):
    """Tù và dâng dần: báo đòn. rise = mỗi giây cao thêm bao nhiêu Hz."""
    t = T(s)
    v = sum(np.sin(2 * np.pi * h * (f * t + rise * t**2)) / h**.55 for h in range(1, 9))
    return band(v * (.25 + .75 * (t / s)**1.5) * np.minimum(1, (s - t) / .05) * (1 + .25 * np.sin(2 * np.pi * trem * t)), 420, 2600) / 3


# ── nhạc ──
def pitch(x):
    """Cao độ (MIDI, số lẻ) của một nốt đơn: chu kỳ ngắn nhất mà sóng lặp lại gần như y hệt."""
    m = x.mean(1)
    i = int(abs(m).argmax()) + int(.03 * SR)
    m = m[i:i + int(.35 * SR)]
    if len(m) < .1 * SR: return None
    n = len(m)
    e = np.cumsum(m**2)
    lag = np.arange(int(SR / 2500), min(int(SR / 30), n // 2))
    c = np.fft.irfft(np.abs(np.fft.rfft(m, 2 * n))**2)[lag] / np.sqrt(e[n - 1 - lag] * (e[-1] - e[lag - 1]) + 1e-12)
    k = np.nonzero((c[1:-1] > c[:-2]) & (c[1:-1] >= c[2:]) & (c[1:-1] > .93 * c.max()))[0]
    return 69 + 12 * np.log2(SR / lag[k[0] + 1] / 440) if len(k) and c.max() > .6 else None
def bank(pattern):
    """Nhạc cụ thu thật: {nốt MIDI: [file]} từ tên file có nốt, như VlnEns_Spic_F#3_v2_rr2.wav. C4 = 60.
    Có kho đặt tên lệch một quãng tám: đo vài nốt rồi tự dời cho đúng."""
    out = {}
    for f in sorted(glob.glob(pattern, recursive=True)):
        m = re.search(r'(?:^|[_ -])([A-G])(#|b)?(-?\d)(?=[_. -])', os.path.basename(f))
        if m: out.setdefault('C D EF G A B'.index(m[1]) + {'#': 1, 'b': -1, None: 0}[m[2]] + 12 * int(m[3]) + 12, []).append(f)
    if not out: raise SystemExit(f'không thấy file có tên nốt ở {pattern}')
    ks = sorted(out)
    off = [(p - k) / 12 for k in ks[::max(1, len(ks) // 8)] for p in [pitch(load(out[k][0], 0, 2))] if p]
    shift = 12 * int(round(float(np.median(off)))) if off else 0
    return {k + shift: v for k, v in out.items()}
_wave = {}
def tune(b, notes, bpm, bars, lufs=-24, release=.25):
    """Chơi bài viết sẵn bằng nhạc cụ `b`: notes = [(phách, nốt MIDI, dài mấy phách, mạnh 0..1)]. Nốt thiếu thì kéo từ nốt gần nhất, xa quá 4 nửa cung nghe giả.
    Đuôi ngân quá cuối vòng quấn về đầu, nên lặp thẳng được: save_loop(path, level(tune(...) + tune(...)))."""
    n = int(round(bars * 4 * 60 / bpm * SR))
    o = np.zeros((n, 2))
    for i, (beat, midi, dur, vel) in enumerate(notes):
        k = min(b, key=lambda q: abs(q - midi))
        f = b[k][i % len(b[k])]  # đổi bản thu mỗi nốt cho đỡ máy móc
        if f not in _wave:
            x = load(f)
            p = abs(x).max(1)
            _wave[f] = x[np.argmax(p > p.max() * .05):] / max(p.max(), 1e-6)
        x = rate(_wave[f], 2**((midi - k) / 12)) * vel
        x = fade(x[:int((dur * 60 / bpm + release) * SR)], .002, release)
        at = int(round(beat * 60 / bpm * SR)) % n
        np.add.at(o, (at + np.arange(len(x))) % n, x)
    return o * 10**((lufs - integrated(o)) / 20)
def cut(x, a, b): return x[int(round(a * SR)):int(round(b * SR))].copy()
def level(x, lufs=-18):
    """Cả bài về lufs, đỉnh dưới 0,95 (mp3 hay vọt đỉnh)."""
    peak = lambda y: .95 * limit(y / .95)
    k = 10**((lufs - integrated(x)) / 20)
    for _ in range(3): k *= 10**((lufs - integrated(peak(x * k))) / 20)
    return peak(x * k)
def crossfade(x, sec=3):
    """Bài không lặp khít: hoà `sec` giây cuối đè lên đầu. Cắt bỏ đoạn nhỏ dần ở cuối trước đã."""
    f = int(sec * SR)
    w = np.linspace(0, np.pi / 2, f)[:, None]
    y = x[:-f].copy()
    y[:f] = x[:f] * np.sin(w) + x[-f:] * np.cos(w)
    return y
def loop_at(x, a, b, start=0, sec=.3):
    """Bài có mở đầu: chơi start..a một lần rồi lặp a..b. Cuối vòng hoà vào `sec` giây ngay trước a nên cần a - start >= sec.
    Trả (sóng, at) cho save_loop. Tổng công suất giữ nguyên dù hai đoạn giống nhau tới đâu."""
    y, n = cut(x, start, b), int(sec * SR)
    p, q, w = y[-n:], cut(x, a - sec, a)[:n], np.linspace(0, np.pi / 2, n)[:, None]
    r = max(0, (p * q).sum() / np.sqrt((p**2).sum() * (q**2).sum() + 1e-12))
    y[-n:] = (p * np.cos(w) + q * np.sin(w)) / np.sqrt(1 + 2 * r * np.sin(w) * np.cos(w))
    return y, a - start
def save_loop(path, x, at=0):
    """Ghi bài lặp, trả {start, end} cho loopStart, loopEnd. `at` = giây bắt đầu vòng, trước đó là mở đầu chơi một lần.
    Mp3 chèn im lặng ở hai đầu file nên không lặp cả file được: ghi dư 0,6 giây đầu vòng rồi lặp lệch vào trong 0,2 giây."""
    save(path, np.concatenate([x, cut(x, at, at + .6)]))
    return {'start': round(at + .2, 6), 'end': round(.2 + len(x) / SR, 6)}


if __name__ == '__main__':
    out = sys.argv[1]
    for k, v in {'thump': thump(), 'knock': knock(), 'whoosh': whoosh(), 'crack': crack(), 'pluck': pluck(220), 'bowstring': pluck(160, .3) * decay(.3, 16),
                 'bell': bell(110), 'choir': choir((220, 261.6, 329.6)), 'horn': horn()}.items():
        save(f'{out}/{k}.mp3', finish(st(v), -20, .15))
        print(k)
