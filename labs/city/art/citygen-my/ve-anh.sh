#!/bin/zsh
# Vẽ lại mọi ảnh của báo cáo: ve-anh.sh [số hạt...]. Mỗi hạt ra hai tấm năm chặng: nhìn từ trên và nhìn nghiêng, ở anh/.
cd ${0:a:h}; T=$(mktemp -d); S=(${@:-8 27})
for s in ${=S}; do nice -n 10 node draw5.ts $T $s > anh/hat$s.txt & nice -n 10 node tilt.ts $T $s & wait; done
python3 - $T ${=S} <<'P'
import re, sys
T, seeds = sys.argv[1], sys.argv[2:]; names = ['1-thuoc-dia-600', '2-hoi-nuoc-1000', '3-dien-1500', '4-hien-dai-2000', '5-tuong-lai-2500']; lab = ['Thuộc địa, 600 người', 'Hơi nước, 1.000', 'Điện, 1.500', 'Hiện đại, 2.000', 'Tương lai, 2.500']
def sheet(pat, out, W, H, cols):
    o = ''
    for i, n in enumerate(names):
        t = open(f'{T}/{pat}-{n}.svg').read(); h = re.search(r'<svg[^>]*>', t); vb = re.search(r'viewBox="([^"]+)"', h.group(0)).group(1); body = re.sub(r'<text[^>]*font-size="18"[^>]*>[^<]*</text>', '', t[h.end():t.rindex('</svg>')])
        o += f'<svg x="{i % cols * W}" y="{i // cols * (H + 60) + 60}" width="{W - 10}" height="{H}" viewBox="{vb}" preserveAspectRatio="xMidYMid slice">{body}</svg><text x="{i % cols * W + 14}" y="{i // cols * (H + 60) + 44}" font-size="38" font-family="Arial" font-weight="700" fill="#1c2030">{lab[i]}</text>'
    w, h = cols * W, -(-5 // cols) * (H + 60); open(f'anh/{out}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{int(w * .8)}" height="{int(h * .8)}"><rect width="{w}" height="{h}" fill="#f4f1ea"/>{o}</svg>')
for s in seeds: sheet(f'hat{s}', f'tren-hat{s}', 1000, 1000, 3); sheet(f'nghieng-hat{s}', f'nghieng-hat{s}', 1000, 630, 2)
P
for s in ${=S}; do cp $T/nghieng-hat$s-5-tuong-lai-2500.svg anh/nghieng-hat$s-chang5.svg; cp $T/hat$s-4-hien-dai-2000.svg anh/tren-hat$s-chang4.svg; done
nice -n 10 node ../tools/svgpng.mjs anh/*.svg && rm -f anh/*.svg; rm -r $T; ls anh
