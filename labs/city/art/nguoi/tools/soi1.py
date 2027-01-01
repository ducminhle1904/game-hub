from canh import *
snap(f'{N}/tmp/s1.png', [who(n, l, x=(i * 2 + j) * .95 - 2.4, yaw=12) for i, l in enumerate('ABC') for j, n in enumerate('mf')], (0, -7.5, 1.35), (0, 0, .9), 21, 1500, 640, sun=dict(dir=(.55, -.8, .8)))
snap(f'{N}/tmp/s2.png', [who(n, l, x=(i * 2 + j) * .42 - 1.05, yaw=14, y=0 if n == 'm' else .115) for i, l in enumerate('ABC') for j, n in enumerate('mf')], (0, -3.4, 1.66), (0, 0, 1.6), 9.5, 1500, 420, sun=dict(dir=(.55, -.8, .8)))
