"""Phim nháp mọi động tác thêm của một thân: phim-dong.py <ra.png> <thân> [động tác...]"""
import sys
import phim as F; from dong import *
import dong; FO = dict(m='c/nam1', f='c/nu1', boy='c/trai1', girl='c/gai1', ong='c/ong1', ba='c/ba1'); dong.FOLK.update(FO)
out, fam, *want = sys.argv[1:]; B, C, note = clips(fam, True); print(fam, {k: len(v[0]) for k, v in C.items()}); print({k: v for k, v in note.items() if k[1:2] == '_' or 'chạy' in k or 'cáng' in k})
WOOD, GREY, WH = 0xb98a58, 0x9aa2ab, 0xeceae4; seat = (-.22, .22, -.22, .22, -.05, 0, WOOD); S = dict(low=-.53, floor=-.48)
EX = dict(eat=([seat, (-.6, .6, -1.45, -.45, .24, .27, WOOD), (-.16, .06, -.68, -.46, .27, .285, WH)], S), study=([seat, (-.4, .4, -.85, -.35, .17, .20, WOOD), (-.16, .1, -.55, -.38, .2, .206, WH)], S), praySit=([seat], S), desk=([seat, (-.75, .75, -1.125, -.375, .24, .27, WOOD), (-.2, .2, -.56, -.42, .27, .285, 0x33363c)], S), drink=([seat, (-.55, .55, -1.1, -.46, .38, .45, WOOD)], S), patient=([(-.47, .47, -1.02, 1.02, -.3, 0, WH)], dict(low=-.35, floor=-.5, dx=0)), serve=([(-.55, .55, -1.12, -.5, .86, .93, WOOD)], {}), machine=([(-.6, .6, -.95, -.55, .8, .86, WOOD)], {}), treat=([(-.8, .8, -.66, -.36, 0, .22, 0xd8b090)], {}), litter=([(-.29, -.25, -2.2, .25, .74, .78, WOOD), (.25, .29, -2.2, .25, .74, .78, WOOD)], {}), fall=([], dict(ends=True)))
rows = [(f'{fam} {k} {len(C[k][0])} khung', B, C[k][0], *(EX.get(k, ([], {})))) for k in (want or [k for k in C if k not in ('idle', 'walk', 'talk', 'sit', 'lie', 'hug', 'carry')])]
F.film(out, rows, 8, yaw=40, H=250, wide=1.5, low=-.05)
