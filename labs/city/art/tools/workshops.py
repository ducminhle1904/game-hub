"""Bảng xưởng nhỏ hiện đại: hàng đầu là mười hai xưởng có thật trên bản đồ modern-1, hàng sau là sáu dáng nhìn từ phía kia."""
import json, sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from stage import *; import sheet; from bld import house
m = json.load(open(A / 'citygen/maps/modern-1.json')); L = [b for b in m['buildings'] if b['kind'] == 'workshop'][:12]; D = {f"{b['id']} dang{b['seed'] % 6} vo{b['seed'] // 6 % 4}": b for b in L}
sheet.sheet(str(A / 'shots/r3/xuong-nho.png'), list(D), 6, 30, 26, 260, 8, get=lambda q: house(D[q], 'modern'))
