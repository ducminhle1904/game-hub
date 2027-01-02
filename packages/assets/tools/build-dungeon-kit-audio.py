# Tiếng của bộ chiêu Heracles, Medusa, Orpheus và bốn phản ứng, ra public/dungeon-audio/sfx/. Chạy ở packages/assets:
#   uv run --no-project --with imageio-ffmpeg --with numpy python -B tools/build-dungeon-kit-audio.py <thư mục raw>
# <thư mục raw> là một thư mục phẳng, tải bằng .claude/skills/game-audio/scripts/source.py get (CC0, xem dungeon-audio/CREDITS.md):
#   'sfx:30-cc0-sfx-loops/water_flowing.ogg' 'sfx:75-cc0-breaking-falling-hit-sfx/bfh1_rock_*' 'sfx:80-CC0-RPG-SFX/stones_0*'
#   'sfx:80-CC0-RPG-SFX/item_stone_01.ogg' 'sfx:40-cc0-water-splash-slime-sfx/*slime*' 'vsco:Strings/Harp/*'
# Mỗi tiếng có seed riêng theo tên: dựng lại ra file trùng từng byte, thêm tiếng mới không đổi tiếng cũ.
import os, subprocess, sys, zlib
import numpy as np, imageio_ffmpeg

FF, SR, RAW = imageio_ffmpeg.get_ffmpeg_exe(), 44100, sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'dungeon-audio', 'sfx')
rng = np.random.default_rng(0)  # đặt lại trước mỗi tiếng

def load(name, r=1.0):
    p = subprocess.run([FF, '-v', 'error', '-i', os.path.join(RAW, name), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    x = np.frombuffer(p.stdout, np.float32).reshape(-1, 2).astype(float)
    i = np.linspace(0, len(x) - 1, int(len(x) / r))
    x = np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    # bỏ im lặng đầu file: tiếng chạm phải đúng lúc
    return x[np.argmax(np.abs(x).max(1) > .02 * np.abs(x).max()):]
def filt(x, f):
    n = len(x)
    m = 1 << (n + SR).bit_length()
    hz = np.fft.rfftfreq(m, 1 / SR)
    h = f(hz)
    return np.fft.irfft(np.fft.rfft(x, m, axis=0) * (h[:, None] if x.ndim == 2 else h), m, axis=0)[:n]
def band(x, lo, hi): return filt(x, lambda f: 1 / (1 + (lo / np.maximum(f, 1))**4) / (1 + (f / hi)**4))
def mom(x):  # độ to 400 ms lớn nhất (LUFS, lọc K)
    y = filt(np.pad(x, ((0, int(.4 * SR)), (0, 0))), lambda f: (f**2 / (f**2 + 38**2)) * (1 + .585 * f**2 / (f**2 + 1500**2)))
    c = np.concatenate([[0], np.cumsum((y**2).sum(1))])
    w = int(.4 * SR)
    return -.691 + 10 * np.log10((c[w::2205] - c[:-w:2205][:len(c[w::2205])]).max() / w + 1e-12)
def to(x, l): return x * 10**((l - mom(x)) / 20)
def T(s): return np.arange(int(s * SR)) / SR
def st(m): return np.stack([m, m], 1)
def nz(s): return rng.standard_normal(int(s * SR)) / 3
def env(s, a=.004, d=0.0, r=.03):
    t = T(s)
    return np.minimum(1, np.minimum(t / a, (s - t) / r)).clip(0) * np.exp(-d * t)
def glide(s, a, b):
    k = np.log(b / a) / s if a != b else 1e-9
    return np.sin(2 * np.pi * a * (np.exp(k * T(s)) - 1) / k)
def noise(s, lo, hi, a=.004, d=0.0): return st(band(nz(s), lo, hi) * env(s, a, d))
def thud(s, a, b, d, drive=3): return st(np.tanh(drive * glide(s, a, b)) * env(s, .003, d))
def mix(sec, *parts):
    o = np.zeros((int(sec * SR), 2))
    for at, x, g in parts:
        s = int(at * SR)
        e = min(len(o), s + len(x))
        if e > s: o[s:e] += x[:e - s] * g
    return o
def reverb(x, wet, tail):
    if not wet: return x
    ir = np.stack([band(nz(1.9), 180, 3800) * np.exp(-T(1.9) * 3.6) for _ in (0, 1)], 1)
    ir /= np.sqrt((ir**2).sum(0))
    y = np.pad(x, ((0, int(tail * SR)), (0, 0)))
    n = len(y) + len(ir)
    return y + wet * np.fft.irfft(np.fft.rfft(y, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)[:len(y)]
def voice(f, s, vib=5.0, formants=((600, 90, 1), (1000, 110, .5), (2500, 200, .12))):
    """Giọng người hát nguyên âm: bồi âm nhân theo formant, rung nhẹ."""
    t = T(s)
    phase = 2 * np.pi * np.cumsum(f * (1 + .007 * np.sin(2 * np.pi * vib * t + rng.uniform(0, 6)))) / SR
    y = np.zeros_like(t)
    for h in range(1, 24):
        g = sum(a / (1 + ((h * f - c) / (w * 2))**2) for c, w, a in formants) / h**.5
        y += g * np.sin(h * phase + rng.uniform(0, 6))
    return y
def harp(name, r=1.0, s=1.2): x = to(load(f'Harp_KSHarp_{name}.wav', r)[:int(s * SR)], -20); e = env(len(x) / SR + .001, .002, 0, .25)[:len(x)]; return x[:len(e)] * e[:, None]

# ── Heracles ──
def quake():  # đá nứt chạy 9 m trong 0,6 giây: chuỗi tiếng vỡ dồn tới, đuôi sỏi rơi
    rocks = [(0.01 + i * .1, to(load(f'bfh1_rock_breaking_0{1 + i % 3}.ogg', .75 + .05 * i), -18), .65 + .07 * i) for i in range(6)]
    return mix(1.25, *rocks, (0, thud(.7, 100, 40, 4), .16), (0, noise(.75, 90, 900, .03, 2), .55),
               (.6, to(load('bfh1_rock_falling_03.ogg', .8), -22), 1), (.7, to(load('stones_01.ogg', .9), -24), 1))
def dome():  # ù trầm dâng dần suốt lúc gánh, cắt gọn ở 1,5 giây (vòm giữ 1,8)
    s = 1.5
    t = T(s)
    rise = (.15 + .85 * (t / s)**2) * np.minimum(1, t / .05) * np.minimum(1, (s - t) / .035)
    body = sum(np.sin(2 * np.pi * np.cumsum(f * (1 + .35 * (t / s)**2)) / SR) * g for f, g in ((55, .25), (82.5, .25), (165, .35), (247, .35), (331, .3), (494, .2)))
    shake = 1 + .25 * np.sin(2 * np.pi * np.cumsum(5 + 11 * t / s) / SR)
    return st((np.tanh(1.6 * body) * shake + band(nz(s), 300, 1400) * 1.4) * rise)
def skyfall():  # cả bầu trời sập: một cú thật lớn, trầm, đá đổ theo
    return mix(1.8, (0, thud(1.1, 90, 28, 2.6, 4), .5), (0, thud(.15, 600, 240, 22, 1), .5), (0, noise(.5, 300, 2000, .002, 9), 1.1),
               (0, to(load('item_stone_01.ogg', .45), -15), 1), (.02, to(load('bfh1_rock_breaking_02.ogg', .55), -16), 1),
               (.12, to(load('stones_03.ogg', .6), -19), 1), (.3, to(load('bfh1_rock_falling_06.ogg', .6), -20), 1), (.05, noise(1.5, 40, 500, .02, 2.4), .8))
def dome_block():  # vòm đỡ đòn: gõ vào vỏ trời, tiếng "boong" đục và ngắn
    return mix(.4, (0, st(sum(np.sin(2 * np.pi * f * T(.4)) * np.exp(-T(.4) * d) * g for f, d, g in ((233, 11, .6), (587, 14, .35), (911, 20, .2), (1480, 28, .1)))), 1), (0, noise(.04, 800, 4000, .001, 60), .5))
def toss_up(): return mix(.3, (0, noise(.28, 350, 2600, .14, 3), 1), (0, st(glide(.2, 180, 520) * env(.2, .06, 6)), .12))
def toss_down():
    return mix(.5, (0, thud(.22, 150, 60, 16), .35), (0, thud(.08, 620, 340, 30, 1), .25), (0, noise(.14, 200, 1800, .002, 22), .9), (.03, to(load('stones_02.ogg', 1.2), -28), 1))

# ── Medusa ──
def fang_lash():  # nhịp ba: rít dài rồi táp, khác hẳn hai nhịp mổ
    return mix(.55, (0, noise(.24, 3200, 11000, .2, 0), .7), (.22, noise(.05, 1200, 7000, .001, 70), 1.4), (.22, thud(.14, 520, 150, 26), .35),
               (.24, to(load('slime_04.ogg', 1.4), -24), 1))
def asps():  # đất sột soạt 0,8 giây rồi táp đúng lúc cắn
    grains = [(.02 + .74 * (i / 26) + rng.uniform(0, .02), noise(rng.uniform(.02, .06), 500 + 60 * i, 4500, .004, 50), .25 + .6 * i / 26) for i in range(26)]
    return mix(1.15, *grains, (0, noise(.8, 120, 700, .35, 0), .5), (.55, noise(.25, 3500, 10000, .2, 0), .45),
               (.8, noise(.05, 1000, 6500, .001, 60), 1.8), (.8, thud(.16, 460, 130, 22), .45), (.81, to(load('slime_09.ogg', 1.2), -21), 1), (.86, noise(.04, 1500, 6000, .001, 70), 1))
def unveil():  # hít vào, rồi lặng tới lúc mở mắt (1 giây)
    breath = band(nz(.72), 600, 3500) * (T(.72) / .72)**2 * np.minimum(1, (.72 - T(.72)) / .05).clip(0)
    return mix(.75, (0, st(breath), 1.5), (0, st(voice(196, .72, 3) * (T(.72) / .72)**2 * env(.72, .1, 0, .05)), .05))
def gorgon():  # đá rắc: nứt giòn lan ra khắp phòng, ù đá kết
    cracks = [(.0 + .05 * i + rng.uniform(0, .03), noise(.035, 900 + rng.uniform(0, 2500), 9000, .001, 90), 1.5 - .11 * i) for i in range(11)]
    return mix(1.2, *cracks, (0, to(load('item_stone_01.ogg', .8), -17), 1), (.03, to(load('bfh1_rock_breaking_01.ogg', 1.3), -18), 1),
               (0, thud(.45, 160, 55, 8), .25), (.15, noise(.8, 250, 1200, .05, 3.5), .6))
def idol_break():
    return mix(.8, (0, to(load('bfh1_rock_breaking_03.ogg', 1.1), -17), 1), (.01, thud(.12, 400, 170, 25), .25),
               (.07, to(load('stones_04.ogg', 1), -20), 1), (.16, to(load('bfh1_rock_falling_08.ogg', 1.2), -23), 1))

# ── Orpheus ──
def beat():  # một nốt đàn lia; game đổi cao độ theo nhịp
    return harp('D4_mf', 1.0, .7)
def beat_ring():  # nhịp bốn: rải hợp âm, ngân
    d, a = harp('D4_mf', 1.0, 1.4), harp('A4_mf', 1.0, 1.4)
    return mix(1.5, (0, d, .8), (.03, a, .8), (.06, harp('D4_mf', 2.0, 1.2), .6), (.09, harp('A4_mf', 1.5, 1.2), .4))
def river():  # nước chảy có giọng ru, tắt đúng lúc sông cạn (0,4 + 4 giây)
    s = 4.4
    water = load('water_flowing.ogg')
    water = to(np.tile(water, (int(s * SR / len(water)) + 1, 1))[:int(s * SR)], -24)
    water *= env(s, .35, 0, .7)[:, None]
    hum = [(at, st(voice(f, dur, 4.2, ((400, 80, 1), (800, 100, .25))) * env(dur, .35, 0, .45)), g) for at, f, dur, g in ((.25, 440, 1.3, 1), (1.4, 392, 1.2, .9), (2.45, 349.2, 1.0, .9), (3.3, 293.7, 1.1, .8))]
    return mix(s, (0, water, 1), *[(at, to(x, -27), g) for at, x, g in hum], (0, noise(.5, 500, 4000, .25, 0), .35))
def train():  # đồng ca xa, cổng khép ở 5,8 giây
    s, out = 5.8, []
    for at, dur, chord in ((0, 2.3, (146.8, 220, 293.7, 349.2)), (1.9, 2.1, (130.8, 196, 261.6, 329.6)), (3.6, 2.2, (146.8, 220, 293.7, 440))):
        for i, f in enumerate(chord):
            x = np.stack([voice(f * (1 + k), dur, 4.5 + i * .3) for k in (-.003, .003)], 1)
            out.append((at, x * env(dur, .7, 0, .6)[:, None], .22))
    y = band(mix(s, *out), 120, 2200)
    y = to(reverb(y, .8, 0)[:len(y)], -24) * env(s, .9, 0, .35)[:, None]
    return y + mix(s, (5.45, to(noise(.3, 80, 700, .003, 14) + thud(.3, 120, 60, 12), -27), 1))

# ── Phản ứng ──
def rupture():  # nọc nổ: bụp ướt, xèo axit
    return mix(.8, (0, to(load('slime_02.ogg', .7), -16), 1), (0, thud(.25, 220, 60, 14), .35), (.02, to(load('slime_12.ogg', .9), -19), 1),
               (.04, st(band(nz(.6), 3000, 9000) * env(.6, .02, 5) * (.6 + .4 * np.sign(np.sin(2 * np.pi * 37 * T(.6))))), .6))
def resonate():  # ngân vỡ: nốt ngân dâng rồi mảnh kính văng
    ring = st(sum(np.sin(2 * np.pi * f * T(.9) + .6 * np.sin(2 * np.pi * 7 * T(.9))) * g for f, g in ((880, .5), (1318.5, .35), (2217, .18))) * env(.9, .002, 4.5))
    shards = [(.07 + rng.uniform(0, .22), st(np.sin(2 * np.pi * rng.uniform(2500, 7000) * T(.12)) * env(.12, .001, 40)), .25) for _ in range(12)]
    return mix(1.0, (0, ring, .6), (.06, noise(.18, 2500, 11000, .001, 22), .9), *shards)
def wire():  # dẫn dây: dây căng bật "teng", điện chạy dọc dây
    t = T(.55)
    twang = np.sin(2 * np.pi * np.cumsum(196 * (1 + .12 * np.exp(-t * 14))) / SR)
    twang = np.tanh(3 * (twang + .5 * np.sin(2 * np.pi * 588 * t))) * np.exp(-t * 7)
    zap = band(nz(.45), 1500, 8000) * (np.sin(2 * np.pi * np.cumsum(28 + 70 * T(.45) / .45) / SR) > .2) * env(.45, .005, 4)
    return mix(.6, (0, st(twang), .45), (.04, st(zap), 1.6), (.06, st(np.sign(glide(.4, 900, 2600)) * env(.4, .02, 7)), .06))
def slam():  # đập rơi: rít xuống rất ngắn rồi nện thịt xuống đất
    return mix(.85, (0, st(glide(.12, 900, 200) * env(.12, .05, 0, .01)), .18), (.1, thud(.4, 120, 38, 8, 4), .45), (.1, thud(.1, 700, 300, 28, 1), .45),
               (.1, noise(.16, 250, 2500, .001, 20), 1.3), (.11, to(load('bfh1_rock_hit_01.ogg', .7), -17), 1), (.18, to(load('stones_02.ogg', .8), -23), 1))
def infuse(): return mix(.22, (0, noise(.2, 1500, 7000, .09, 8), .8), (0, st(glide(.14, 700, 1400) * env(.14, .04, 10)), .15))

# tên file (= SoundKey): (hàm, độ to đích M, vang, đuôi)
SOUNDS = {
    'quake': (quake, -17, .25, .8), 'dome': (dome, -19, 0, 0), 'skyfall': (skyfall, -13, .35, 1.4), 'domeBlock': (dome_block, -21, .2, .5),
    'tossUp': (toss_up, -27, 0, 0), 'tossDown': (toss_down, -22, .15, .4),
    'fangLash': (fang_lash, -21, .12, .4), 'asps': (asps, -20, .15, .5), 'unveil': (unveil, -23, 0, 0), 'gorgon': (gorgon, -15, .3, 1.0), 'idolBreak': (idol_break, -20, .25, .7),
    'beat': (beat, -29, .15, .4), 'beatRing': (beat_ring, -23, .25, .8), 'river': (river, -25, 0, 0), 'train': (train, -24, 0, 0),
    'rupture': (rupture, -18, .2, .6), 'resonate': (resonate, -18, .3, .9), 'wire': (wire, -19, .15, .5), 'slam': (slam, -15, .2, .6), 'infuse': (infuse, -33, 0, 0),
}
for name, (make, level, wet, tail) in SOUNDS.items():
    rng = np.random.default_rng(zlib.crc32(name.encode()))
    x = to(reverb(make(), wet, tail), level)
    x = np.where(abs(x) < .8, x, np.sign(x) * (.8 + .17 * np.tanh((abs(x) - .8) / .17)))
    n = min(len(x), int(.012 * SR))
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    subprocess.run([FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '128k',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', f'{OUT}/{name}.mp3'],
                   input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name:10} {len(x) / SR:5.2f}s  M {mom(x):6.1f}  đỉnh {20 * np.log10(abs(x).max()):5.1f}')
