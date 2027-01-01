"""Đồ may thêm cho bộ hiện đại: ba trẻ em mới (Rocketbox chỉ có bốn trẻ em, nên mặt có sẵn đổi nét, tóc, quần áo) và tóc búi liền khối cho người cứu thương."""
from do_mai import *
SAT = 1.
JEAN = 0x44566f
def bui(d, mau, th, p, r, seed=201, day=0xe0a03a):
    """búi tóc xoăn tròn, có dây buộc"""
    b = d.b; hk = b.hk; o = b.head(np.array([th * D2]), np.array([p]), 0.)[0]; n = nrm(o - b.Hc); C = o + n * r * .82 * hk; v = vai_toc(.22, .20, mau, seed, .004); u = nrm(np.cross(n, Z)); w = np.cross(n, u); t = np.linspace(0, np.pi, 8)[:, None]; a = np.linspace(0, 2 * np.pi, 11); g = np.random.default_rng(seed).normal(size=(8, 11)).clip(-1, 1); g[:, -1] = g[:, 0]; g[0] = g[0, 0]; g[-1] = g[-1, 0]; R = r * hk * (1 + .055 * g); P = C + (np.sin(t) * np.cos(a) * R)[..., None] * u + (np.sin(t) * np.sin(a) * R)[..., None] * w + (-np.cos(t) * R)[..., None] * n * .92; d.shell('búi tóc', v, 2, P, 1 - np.abs(1 - 2 * a / (2 * np.pi)), t / np.pi, out=C); c0 = o + n * .006 * hk; q = np.linspace(.9 * np.pi, -.9 * np.pi, 3); e = np.array([c0 + (u * np.cos(a)[:, None] + w * np.sin(a)[:, None]) * (.022 + .008 * np.cos(x)) * hk + n * .009 * np.sin(x) * hk for x in q]); d.shell('dây buộc tóc', tron(.12, .03, day, seed + 1), 7, e, 1 - np.abs(1 - 2 * a / (2 * np.pi)), np.linspace(0, 1, 3)[:, None], out=c0)
def giay_vai(d, c, de=0xf1efe9):
    """giày thể thao: đế trắng dày, mũi tròn"""
    k = d.b.k; v = tron(.16 * k, .27 * k, c, 211, SCU, .3); y = v.y / v.h; v.band(sm((v.x - v.w * .56) / .003), de).seam(np.abs(v.x - v.w * .56), .5).band((v.x < .016) * (y > .40) * (y < .66) * (np.mod(v.y, .016) < .008), de).seam(np.where(v.x < v.w * .56, np.abs(y - .70) * v.h, 9), .35).done(.8); d.shoe('giày', v, 5, wide=1.14, high=.004 * k, tron=.8)
def da_chan(d, z0, z1=.10):
    """ống chân trần, dưới quần lửng"""
    b = d.b; k = b.k * (1 if d.nam else .92); J = b.J; top = J['thigh-l'][2]; zk = J['calf-l'][2]; zf = J['foot-l'][2]; H = zk - zf; v = Vai(.16 * k, z0 - zf, 0xb98a68, None, mot=.03); v.dark(np.exp(-((v.y - .02) / .03) ** 2), .18); f = curve((-.3, .066), (0, .056), (.10, .055), (.30, .058), (.55, .048), (.80, .035), (.95, .033)); back = lambda a, u: .009 * np.maximum(-np.cos(a), 0) * np.exp(-((u - .28) / .2) ** 2); d.leg('ống chân', v, 1, z0, zf + z1 * k, lambda t, r, a: (lambda u: (f(u) + back(a, u)) * k)((t - (top - zk)) / H) + 0 * r, rows=8, cols=10, lip=0, sel=None)
def tat_ngan(d, c, z=.16): b = d.b; tat(d, c, z0=b.J['foot-l'][2] + z * b.k, dirt=0, zone=0)
def gai_vay(b, c):
    """bé gái: áo len vàng nghệ, váy jean dài giữa bắp chân, quần tất, hai búi tóc xoăn"""
    d = bo_do(b, False); k = b.k; quan_mai(d, 0x3a3f52, r=(.046, .042, .044, .043)); vay(d, JEAN, gau=.34, phong=.016, xoe=.13, ease=.008, photo_=TER, seed=214, ly=7, dirt=0, grain=.35); than(d, 'áo len', 0xd9a441, 3, -.08, 1.84, .019, rows=11, ph=DET, nep=.004, truoc=.012, co=0xb98634); tay_ao(d, 0xd9a441, 3, r=(.060, .050, .040), ph=DET, t0=-.075); giay_vai(d, 0xc8503f); bui(d, 0x17120f, 58, 50, .050); bui(d, 0x17120f, -58, 50, .050, 203); return d
def gai_ao_ke(b, c):
    """bé gái: áo thun kẻ ngang, quần bò, tóc đen dài"""
    d = bo_do(b, False); k = b.k; quan_mai(d, JEAN, r=(.080, .066, .056, .052), ph=TER); v = tron(.5 * k, .62 * k, 0xc9574b, 221); v.nep(.003, .08, .06).band((np.mod(v.y, .044) < .018) & (v.y > .03), 0xf1ece2).seam(np.abs(v.h - .02 - v.y), .4).done(.9); d.torso('áo thun kẻ', v, 3, .02, 1.98, lambda q, th: (.012 + .012 * sm((q - 1.4) / .45)) * k, cols=30, rows=13, lip=.03, lipTop=.02); da_tay(d); w = tron(.18 * k, .20 * k, 0xc9574b, 222); w.band(np.mod(w.y, .044) < .018, 0xf1ece2).seam(np.abs(w.h - .012 - w.y), .4).done(.9); tay(d, 'tay ngắn', w, 3, t1=d.armL[0] * .62, vai_=.056, khuyu=.054, co=.052, rows=6, lip=.03); ring_co(d, 0xc9574b, .016, JER, zone=3, ho=0, day=.008); giay_vai(d, 0x3d6b8c); toc_dai(d, 0x1d1410, lung=.17, ben=.10, tran=32, seed=225); return d
def trai_ao_mu(b, c):
    """bé trai: áo nỉ có mũ xanh lá xám, quần lửng, tất trắng"""
    d = bo_do(b, True); k = b.k; da_chan(d, b.J['calf-l'][2] + .04 * k); tat_ngan(d, 0xf1efe9, .13); quan_mai(d, 0x6d6252, r=(.084, .080, .078, .076), z1=b.J['calf-l'][2] - .02 * k, ph=TER); than(d, 'áo nỉ', 0x5f7f6a, 3, .02, 2.02, .014, rows=13, ph=DET, vien=0x4f6b59); v = tron(.30 * k, .15 * k, 0x5f7f6a, 231, DET); v.seam(np.minimum(v.y, np.minimum(v.x, v.w - v.x)) - .006, .5).done(); d.torso('túi áo nỉ', v, 3, 1.52, 1.86, .018 * k, cols=8, rows=3, span=(-42, 42), fold=False, lip=.006, lipTop=.006, gap_=.005); tay_ao(d, 0x5f7f6a, 3, r=(.060, .054, .044), cuff=0x4f6b59, ph=DET, phong=.003); mu_ha(d, 0x5f7f6a, 0x4f6b59, zone=3); giay_vai(d, 0x2f3b4c); d.toc = lambda th, p: np.zeros(np.shape(th), bool); return d
def toc_gon(b, c):
    """người cứu thương: giữ nguyên đồng phục, thay các mảng tóc chắp vá trên đỉnh bằng một khối tóc chải ngược liền"""
    d = bo_do(b, False); d.giu = True; m = line((0, 43), (28, 39), (52, 25), (74, 14), (100, 14), (140, 22), (180, 30)); chup(d, 'tóc chải', vai_toc(.26, .22, 0x38261b, 241), 2, lambda a: m(deg(a)), lambda th, p: -.0010 + .0055 * sm((p - m(deg(th))) / 9), cols=30, rows=9, lip=0); d.toc = lambda th, p: p > m(deg(th)) - 2; return d
def gai_ta(b, c):
    """bé gái trùm khăn: giữ áo, khăn của người mẫu; từ eo trở xuống may lại tà áo liền và ống quần, vì tà gốc vụn và xẻ hai bên nên ngồi xuống là rách"""
    d = bo_do(b, False); d.giu = True; k = b.k; C = 0x44543e; z = b.surf(np.zeros(1), eo(b))[0, 2]; d.cat = lambda q: (q['zone'] == 4) & (q['M'] == 0) & (q['P'][:, 2] < z - .034) & (q['hand'] < .2); quan_mai(d, C, r=(.080, .056, .050, .050), z1=b.J['foot-l'][2] - .038 * k, ph=JER); vay(d, C, gau=.225 / k, phong=.016, xoe=.13, photo_=JER, seed=241, ly=5, dirt=0, grain=.3, ease=.004); return d
