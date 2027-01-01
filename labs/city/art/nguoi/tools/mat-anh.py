"""Ảnh khuôn mặt của ứng viên: cắt giữa ảnh đầu. mat-anh.py <ra.png> <tên...>"""
import sys, glob
from PIL import Image, ImageDraw
R = '/private/tmp/city/art/nguoi/raw/rocketbox'; L = sys.argv[2:]; S = 300; W = 6; im = Image.new('RGB', (S * W, (S + 16) * -(-len(L) // W)))
for i, n in enumerate(L):
    f = sorted(glob.glob(f'{R}/{n}/*head_color*.tga')); q = Image.open(f[0]).convert('RGB'); w, h = q.size; q = q.crop((int(.22 * w), int(.08 * h), int(.78 * w), int(.64 * h))).resize((S, S), Image.LANCZOS); im.paste(q, (i % W * S, i // W * (S + 16) + 16)); ImageDraw.Draw(im).text((i % W * S + 3, i // W * (S + 16) + 2), n, fill='white')
im.save(sys.argv[1])
