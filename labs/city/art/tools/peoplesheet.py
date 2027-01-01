"""Bốn thân ở ba bậc và bảy món đội đầu, đọc từ file đã nướng. peoplesheet.py <ra.png>"""
import sys; from posesheet import *
C = [P1, [0x7a4a30, 0x2b2430, 0xf0b040, 0x35507a, 0xf4f4fa], [0xd09468, 0xd9d6d2, 0x5aa04a, 0x6a4a3a, 0x3a3036], [0xf6d3b3, 0xd8a24a, 0xc9518a, 0xf6f0e4, 0x6a4632]]; J = [dict(name=f'{w} bac {l}', who=w, lod=l, clip='idle', u=.2, colors=C[i]) for i, w in enumerate(('m1', 'f1', 'm2', 'f2')) for l in (0, 1, 2)]
J += [dict(name=h, who='m1' if i % 2 else 'f1', clip='walk', u=.3, hats=[h], colors=[P1[0], P1[1], *q]) for i, (h, q) in enumerate({'hat-police': (0x2f62d6, 0x26345e, 0x3a3036), 'hat-fire': (0xdd3b2c, 0x3a3f4c, 0x3a3036), 'hat-nurse': (0xf6fbf9, 0x17a98f, 0xf4f4fa), 'hat-worker': (0xf08030, 0x4a5f86, 0x3a3036), 'hat-straw': (0xb98a3f, 0x5a4636, 0x4a3428), 'hat-hood': (0x7a6a8a, 0x5a4636, 0x4a3428), 'hat-visor': (0xf4f4fa, 0x5a6590, 0xf4f4fa)}.items())]
G = people(J); sheet.sheet(sys.argv[1], [j['name'] for j in J], 6, 24, 14, 300, 12, get=lambda n: G[n])
