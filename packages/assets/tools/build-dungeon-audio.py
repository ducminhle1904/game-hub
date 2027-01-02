# Dựng tiếng và nhạc của Hầm Ngục ra public/dungeon-audio/. Chạy ở packages/assets:
#   uv run --no-project --with imageio-ffmpeg --with numpy python tools/build-dungeon-audio.py <thư mục raw>
# <thư mục raw>/<slug>/ chứa file tải từ trang opengameart.org/content/<slug> ghi ở tools/dungeon-audio/CREDITS.md;
# file nén giải vào <slug>/x/. Seed cố định: dựng lại ra file trùng từng byte.
# Thêm `ch4` sau <thư mục raw> thì chỉ dựng nhạc Chương 4, không cần file gốc của phần còn lại.
import glob, json, os, subprocess, sys
import numpy as np, imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100
RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'dungeon-audio')
os.makedirs(OUT + '/sfx', exist_ok=True)
os.makedirs(OUT + '/music', exist_ok=True)
rng = np.random.default_rng(7)  # thứ tự rút số quyết định tiếng, đừng đảo thứ tự dựng

def g(pat):
    return sorted(x for x in glob.glob(os.path.join(glob.escape(RAW), pat), recursive=True) if 'MACOSX' not in x)[0]
def load(f):
    r = subprocess.run([FF, '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    assert r.stdout, (f, r.stderr)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, 2).astype(float)
def kp(x):  # lọc K của BS.1770
    n = len(x)
    m = 1 << n.bit_length() if n > 30 * SR else n
    f = np.fft.rfftfreq(m, 1 / SR)
    h = (f**2 / (f**2 + 38**2)) * (1 + .585 * f**2 / (f**2 + 1500**2))
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * h[:, None], m, axis=0)[:n]
def mom(x):  # (LUFS momentary lớn nhất, công suất từng khối 400 ms)
    if len(x) < int(.4 * SR): x = np.pad(x, ((0, int(.4 * SR) - len(x)), (0, 0)))
    c = np.concatenate([[0], np.cumsum((kp(x)**2).sum(1))])
    w = int(.4 * SR)
    b = (c[w::2205] - c[:-w:2205][:len(c[w::2205])]) / w
    return -.691 + 10 * np.log10(b.max() + 1e-12), b
def integ(x):
    b = mom(x)[1]
    b = b[b > 10**-6.93]
    return -.691 + 10 * np.log10(b[b > b.mean() * .1].mean())
def to(x, l): return x * 10**((l - mom(x)[0]) / 20)
def lim(x): return np.where(abs(x) < .8, x, np.sign(x) * (.8 + .18 * np.tanh((abs(x) - .8) / .18)))
def fade(x, a=.01, b=.05):
    x = x.copy()
    n = int(a * SR)
    m = min(int(b * SR), len(x))
    x[:n] *= np.linspace(0, 1, n)[:, None]
    x[-m:] *= np.linspace(1, 0, m)[:, None]
    return x
def save(path, x):
    subprocess.run([FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '128k',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', f'{OUT}/{path}.mp3'],
                   input=x.astype(np.float32).tobytes(), check=True)
def rate(x, r):
    i = np.linspace(0, len(x) - 1, int(len(x) / r))
    return np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
def mix(sec, *ps):
    o = np.zeros((int(sec * SR), 2))
    for at, x, gain in ps:
        s = int(at * SR)
        e = min(len(o), s + len(x))
        o[s:e] += x[:e - s] * gain
    return o
def T(s): return np.arange(int(s * SR)) / SR
def st(m): return np.stack([m, m], 1)
def bp(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    h = 1 / (1 + (lo / np.maximum(f, 1))**4) / (1 + (f / hi)**4)
    return np.fft.irfft(np.fft.rfft(x) * h, len(x))
ir = np.stack([bp(rng.standard_normal(int(1.9 * SR)), 180, 3800) * np.exp(-T(1.9) * 3.6) for _ in (0, 1)], 1)
ir /= np.sqrt((ir**2).sum(0))
def rev(x, wet=.3, tail=1.6):
    y = np.pad(x, ((0, int(tail * SR)), (0, 0)))
    n = len(y) + len(ir)
    w = np.fft.irfft(np.fft.rfft(y, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:len(y)]
    return fade(y + w * wet, .001, .3)
def nz(s): return rng.standard_normal(int(s * SR))
def sweep(s, a, b):
    k = np.log(b / a) / s
    return np.sin(2 * np.pi * a * (np.exp(k * T(s)) - 1) / k)
def pluck(f, s=1.6):
    n = int(SR / f)
    o = np.zeros(int(s * SR))
    o[:n] = bp(np.tile(rng.standard_normal(n), 3), 60, 5000)[:n]
    for i in range(n, len(o), n):
        q = o[i - n:i]
        r = (.5 * (q + np.roll(q, 1))) * .994
        e = min(n, len(o) - i)
        o[i:i + e] = r[:e]
    return o / abs(o).max()
def bell(f, s=3.4):
    return sum(a * np.sin(2 * np.pi * f * r * T(s)) * np.exp(-T(s) * d)
               for r, a, d in ((.5, .5, .8), (1, 1, 1.1), (1.19, .6, 1.5), (1.5, .4, 1.9), (2, .5, 2.2), (2.76, .3, 3.4), (4.1, .15, 5)))
def choir(fs, s):
    return sum(np.tanh(bp(np.sign(np.sin(2 * np.pi * f * T(s) + .05 * np.sin(2 * np.pi * 5 * T(s)) * f / 20)) * .5, 250, 1300))
               for f in fs) * np.minimum(1, np.minimum(T(s) / .5, (s - T(s)) / 1))
def L(pat, r=1): return rate(load(g(pat)), r)

# ── nhạc Chương 4: cắt theo điểm lặp đã dò (giây trong file gốc), không rút số ngẫu nhiên ──
def level(x):  # -18 LUFS, đỉnh dưới 0,95
    peak = lambda y: .95 * lim(y / .95)
    k = 10**((-18 - integ(x)) / 20)
    for _ in range(3): k *= 10**((-18 - integ(peak(x * k))) / 20)
    return peak(x * k)
def cut(x, a, b): return x[int(round(a * SR)):int(round(b * SR))].copy()
def blend(p, q):  # p sang q, tổng công suất giữ nguyên dù hai đoạn giống nhau tới đâu
    w = np.linspace(0, np.pi / 2, len(p))[:, None]
    r = max(0, (p * q).sum() / np.sqrt((p**2).sum() * (q**2).sum() + 1e-12))
    return (p * np.cos(w) + q * np.sin(w)) / np.sqrt(1 + 2 * r * np.sin(w) * np.cos(w))
def wrap(x, a, b, tail):  # lặp a..b; phần ngân sau b tắt dần đè lên đầu vòng
    y, t = cut(x, a, b), cut(x, b, b + tail)
    y[:len(t)] += t * np.cos(np.linspace(0, np.pi / 2, len(t)))[:, None]
    return y, 0
def intro(x, a0, a, b, f=.3):  # mở đầu a0..a một lần rồi lặp a..b; cuối vòng hoà vào đoạn ngay trước a
    y, n = cut(x, a0, b), int(f * SR)
    y[-n:] = blend(y[-n:], cut(x, a - f, a)[:n])
    return y, a - a0
def chapter4(loops):
    songs = {
        'matsuri': lambda: wrap(load(g('hot-springs-town/*.ogg')), 0, 160, 0),
        'ninja': lambda: intro(load(g('ninja-theme/*.ogg')), 0, 37.53, 141.53),
        'mountain': lambda: wrap(load(g('freesound-840945/*.mp3')), 0, 66.2, 17),
        'taiko': lambda: wrap(load(g('frozen-desert-112/*.ogg')), .03, 60.03, 2),
        'foxden': lambda: intro(load(g('self-discipline/*.flac')), 0, 5, 85),
        'kotoBoss': lambda: intro(load(g('bosskoto/*.mp3')), 13.87, 14.8, 73.88),
    }
    for name, make in songs.items():
        x, at = make()
        x = level(x)
        save('music/' + name, np.concatenate([x, x[int(at * SR):int((at + .6) * SR)]]))
        loops[name] = {'start': round(at + .2, 6), 'end': round(.2 + len(x) / SR, 6)}
def write(loops):
    with open(OUT + '/music.json', 'w', newline='\n') as fp:
        json.dump(loops, fp, indent=2)
        fp.write('\n')
if sys.argv[2:] == ['ch4']:
    loops = json.load(open(OUT + '/music.json'))
    chapter4(loops)
    write(loops)
    sys.exit()

R = '80-cc0-rpg-sfx/x/**/'
K = 'rpg-sound-pack/x/RPG Sound Pack/'

# ── tiếng: tên -> (sóng, LUFS momentary, độ vang) ──
N = {}
N['arrow'] = (mix(.5, (0, st(sweep(.14, 240, 95) * np.exp(-T(.14) * 28)), .8), (.0, st(pluck(160, .3) * np.exp(-T(.3) * 16)), .6), (.02, st(bp(nz(.3), 900, 5200) * np.sin(np.pi * T(.3) / .3)**2 * .3), .8), (0, L('fantasy*/x/**/arrow-feathers-01.wav'), .5)), -22, .12)
N['dash'] = (mix(.45, (0, to(L(K + 'inventory/cloth.wav', 1.1), -20), 1), (0, st(bp(nz(.28), 350, 3200) * np.sin(np.pi * T(.28) / .28)**2), .18)), -24, .1)
N['down'] = (mix(1.3, (0, to(L(K + 'inventory/armor-light.wav', .75), -20), 1), (.05, to(L(K + 'inventory/cloth-heavy.wav', .8), -20), 1), (.12, st(np.tanh(2.5 * sweep(.5, 120, 48) * np.exp(-T(.5) * 9))), .5)), -19, .3)
N['hurt'] = (mix(.6, (0, st(np.tanh(4 * sweep(.22, 260, 80) * np.exp(-T(.22) * 14))), .6), (0, to(L(K + 'inventory/armor-light.wav', 1), -23), 1)), -19, .12)
N['revive'] = (mix(2.4, *[(i * .11, st(pluck(f)), .5) for i, f in enumerate((220, 329.6, 440, 523.3, 659.3, 880))]), -20, .4)
N['wipe'] = (mix(5, (0, st(bell(110)), .5), (1.5, st(bell(98)), .5), (.3, st(choir((220, 261.6, 329.6), 2)), .16), (2.1, st(choir((196, 233.1, 293.7), 2.6)), .16)), -18, .5)
tw = T(.62)
horn = sum(np.sin(2 * np.pi * (294 * h * tw + h * 70 * tw**2)) / h**.55 for h in range(1, 9)) * (.25 + .75 * (tw / .62)**1.5) * np.minimum(1, (.62 - tw) / .05) * (1 + .25 * np.sin(2 * np.pi * 13 * tw))
N['warn'] = (mix(.8, (0, st(bp(horn, 420, 2600)), .5), (0, st((np.sin(2 * np.pi * 1175 * T(.25)) + .6 * np.sin(2 * np.pi * 1763 * T(.25))) * np.exp(-T(.25) * 16)), .6)), -19, .12)
N['bossRoar'] = (mix(2.4, (0, to(L(R + 'creature_roar_03.ogg', .58), -16), 1), (.1, to(L('monster-s*/x/**/monster-8.wav', .5), -18), 1)), -15, .45)
N['hitSpear'] = (mix(.5, (0, to(L(R + 'wood_03.ogg', 1.1), -20), 1), (0, to(L(K + 'inventory/metal-small1.wav', 1), -27), 1), (0, st(np.tanh(3 * sweep(.13, 210, 75) * np.exp(-T(.13) * 22))), .35)), -25, .12)
N['boneDie'] = (mix(1, (0, to(L(R + 'wood_04.ogg', 1.15), -20), 1), (.05, to(L(R + 'wood_01.ogg', 1), -22), 1), (.18, to(L(R + 'stones_04.ogg', 1.35), -23), 1)), -22, .25)
N['doorOpen'] = (mix(2.4, (0, to(L('stone-door/stone_door.ogg', .8), -20), 1), (1.45, to(L(R + 'item_stone_01.ogg', .6), -20), 1)), -20, .4)
N['uiClick'] = (L(R + 'item_wood_01.ogg', 1.1), -29, 0)
N['hitBlock'] = (mix(.9, (0, to(L('20*/x/**/sword_clash.9.ogg', .8), -20), 1), (0, to(L(R + 'metal_03.ogg', .75), -22), 1)), -23, .2)
N['win'] = (load(g('victory*/Heavy*.wav')), -17, 0)
steps = [L(f'fant*/x/**/ogg/Fantozzi-Stone{s}{i}.ogg') for i in (1, 2, 3) for s in 'LR']
slam = rev(mix(1.5, (0, st(np.tanh(4 * sweep(.6, 105, 34) * np.exp(-T(.6) * 5.5))), .6), (0, to(L(R + 'item_stone_01.ogg', .5), -16), 1), (.03, to(L(R + 'stones_03.ogg', .7), -19), 1), (0, st(bp(nz(.3), 300, 1600) * np.exp(-T(.3) * 14)), .3)), .35)

S = {k: fade(to(rev(x, w) if w else x, l), .001, .04) for k, (x, l, w) in N.items()}
S['bossSlam'] = to(slam, -15)
S['bossBlast'] = to(mix(4, (0, slam, 1), (.1, rate(slam, .7), 1), (.5, S['boneDie'], 1.2), (.8, S['revive'], .8)), -13)
S['spear'] = fade(to(rev(L(K + 'battle/swing2.wav', 1.1), .08), -29), .001, .04)
for i, x in enumerate(steps):  # từng bước một, cùng công thức với chuỗi bước đã duyệt
    S[f'step_{i}'] = fade(to(rev(to(x, -20), .25), -31), .001, .04)
for k, x in S.items():
    save('sfx/' + k, lim(x))

# ── nhạc: tên -> (file, ngưỡng cắt đầu, ngưỡng cắt đuôi (dBFS), giây hoà đuôi đè lên đầu) ──
# 0 = file đã lặp khít, để nguyên. Ngưỡng cao hơn -60 để bỏ đoạn nhỏ dần thành im.
D = 'experimenting-with-greek-instrument-samples/'
MUSIC = {
    'greek': (D + 'greek instruments_0.ogg', -60, -60, 0),
    'calm': ('dungeon-ambience/dungeon002_0.ogg', -49, -49, 3),
    'pursuit': ('determined*/*.wav', -60, -60, 0),
    'qazi': ('qazi*/*.wav', -40, -26, 3),
    'greekBoss': (D + 'greek boss battle_0.ogg', -60, -60, 0),
    'epicBoss': ('boss-battle-music/*.wav', -60, -60, 0),
    'mystic': ('mystical*/*.mp3', -60, -60, 0),
    'temple': ('evil*/*.ogg', -60, -60, 1.5),
    'shrine': ('dark-shrine*/*.ogg', -34, -34, 3),
    'forest': ('dark-forest*/*.mp3', -60, -60, 3),
    'cave': ('loopable*/*.ogg', -60, -60, 0),
}
loops = {}
for name, (pat, head, tail, cross) in MUSIC.items():
    x = load(g(pat))
    b = int(.05 * SR)
    db = 10 * np.log10((x[:len(x) // b * b].reshape(-1, b, 2)**2).mean((1, 2)) + 1e-18)
    a = np.nonzero(db > head)[0][0] * b
    z = (np.nonzero(db > tail)[0][-1] + 1) * b
    if tail == -60 and z >= len(db) * b: z = len(x)  # không có gì để cắt: giữ cả mẫu lẻ cuối
    x = x[a:z]
    f = int(cross * SR)
    if f:
        w = np.linspace(0, np.pi / 2, f)[:, None]
        body = x[:-f].copy()
        body[:f] = x[:f] * np.sin(w) + x[-f:] * np.cos(w)
        x = body
    peak = lambda y: .95 * lim(y / .95)  # trần thấp hơn tiếng lẻ: mp3 vọt đỉnh quá 0 dBFS
    gain = 10**((-18 - integ(x)) / 20)
    for _ in range(3):  # bộ chặn đỉnh làm hụt độ to: bù lại
        gain *= 10**((-18 - integ(peak(x * gain))) / 20)
    x = peak(x * gain)
    save('music/' + name, np.concatenate([x, x[:int(.6 * SR)]]))
    loops[name] = {'start': .2, 'end': round(.2 + len(x) / SR, 6)}
chapter4(loops)
write(loops)
