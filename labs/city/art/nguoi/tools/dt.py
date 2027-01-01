"""Bảng động tác, mỗi ô một tiến trình: dt.py <ra.png> <ô>. Ghế, giường là đồ đang dùng (mặt ghế 0,48, mặt nệm 0,5), cửa cao 2,1 m."""
import sys
sys.argv, ARG = sys.argv[:1], sys.argv[1:]
from canh import *
import props as P
from stage import join
out, cell = ARG; Q = []; B = lambda n, c, u, x, z, yaw, y=0, **k: Q.append(who(n, 'B', 'c', c, u, x=x, z=z, y=y, yaw=yaw, **k)); D = []; it = lambda n, x, y, yaw=0, s=1: D.append(P.item(n, 'modern', s).at(x, y, 0, yaw)); eye, at, fov = (0, -7.4, 1.5), (0, 0, .85), 17
if cell == 'dung': B('m', 'idle', .1, -.75, 0, 14); B('f', 'idle', .5, .05, .1, -8); B('elder', 'idle', 0, .85, 0, -12, props=GEAR['elder'])
if cell == 'di': [B(n, 'walk', u, x, 0, 78, props=GEAR.get(n, [])) for n, u, x in (('m', .02, -1.05), ('f', .27, -.25), ('elder', .5, .55), ('child', .1, 1.2))]; at = (0.08, 0, .85); fov = 21
if cell == 'noi': B('m', 'talk', .35, -.5, 0, 62); B('nurse', 'talk', .2, .5, 0, -58)
if cell == 'ngoi': [(it('chair', x, 0, math.radians(a)), B(n, 'sit', .2, x, 0, a, y=.48)) for n, x, a in (('m', -.85, 62), ('f', .05, 40), ('child', .9, 28))]; at = (.05, 0, .66); fov = 20
if cell == 'nam': it('bed', 0, 0, math.radians(68)); B('f', 'lie', .2, 0, 0, 68, y=.5); eye = (.6, -6.2, 3.2); at = (0, 0, .55); fov = 19
if cell == 'om': h = .165; B('m', 'hug', 0, -h, 0, 90); B('f', 'hug', .5, h, 0, -90); eye = (3.0, -6.6, 1.6); at = (0, 0, .9); fov = 16
if cell == 'be': B('f', 'carry', .1, -.5, 0, 20, props=['tool-baby']); B('f', 'carry', .6, .55, 0, 80, props=['tool-baby'], wear=[0x8a5636, 0x14100e, 0xf0b040, 0x4a4f5c, 0x3a3036, 0xf1efe9, 0xb0553a]); fov = 16; at = (0, 0, .9)
if cell == 'cua':
    b = P.B(3); [b.box(x0, x1, .3, .45, 0, 2.5, 0xb8c4c0, .01) for x0, x1 in ((-1.9, -.5), (.5, 1.9))]; b.box(-.5, .5, .3, .45, 2.1, 2.5, 0xb8c4c0, .01); [b.box(x - .04, x + .04, .24, .3, 0, 2.14, 0xf4f1ea, .01) for x in (-.5, .5)]; b.box(-.54, .54, .24, .3, 2.1, 2.18, 0xf4f1ea, .01); D.append(b.mesh()); B('settler', 'idle', 0, 0, 0, 6, props=GEAR['settler']); B('f', 'idle', .3, .95, 0, -12); B('m', 'idle', .3, -.95, 0, 12); at = (0, 0, 1.12); fov = 19.5
reset(); mo = dict(MOODS['day'], dir=(.55, -.8, .8)); light(mo); floor(c=0xcfc6b4); D and to_bpy(join(D)); folk(Q); camera(eye, at, fov); shoot(out, mo, 560, 520, 16)
