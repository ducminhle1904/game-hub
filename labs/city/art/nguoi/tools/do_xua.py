"""Đồ của người ở thị trấn cảng khoảng 1700. Mỗi hàm một người: nhận thân (mac.Than), trả bộ đồ (mac.Do). Tư liệu từng món: NGUON.md.
Vùng: 0 giữ màu riêng, 1 da, 3 áo ngoài, 4 quần hay váy, 5 giày, 6 áo trong (vải lanh), 7 điểm nhấn."""
from mac import *
SAT = .74  # thuốc nhuộm cây cỏ, vải cũ: bớt tươi
LANH, LEN, BO, DA, KE, DET = 'rough_linen', 'poly_wool_herringbone', 'hessian_380', 'brown_leather', 'gingham_check', 'knitted_fleece'
wrap = lambda th: (np.degrees(th) + 180) % 360 - 180
def ong(*K):
    """bán kính ống theo mét dọc trục, trộn với số đo thật ở đầu trên cho liền vai, liền hông"""
    f = curve(*K); return lambda k, ease=.008, mix=.12: (lambda t, r, a: (lambda w: np.minimum(r + ease * k, f(t / k) * k * 1.12) * (1 - w) + f(t / k) * k * w)(sm(t / (mix * k))))
# ── áo ──
def tay(d, name, vai, zone, t1=None, vai_=.062, khuyu=.052, co=.040, ease=.010, rows=12, cols=12, lip=.03, t0=-.035, phong=0.):
    """tay áo: bán kính ở vai, khuỷu, cổ tay (mét, người cao 1,75)"""
    b = d.b; k = b.k; L1, L2 = [x / k for x in d.armL]; t1 = L2 * k if t1 is None else t1; f = ong((-.04, vai_ * .62), (-.005, vai_ * .86), (.045, vai_), (L1 * .5, (vai_ + khuyu) / 2 + phong), (L1, khuyu), (L2 * .97, co), (L2 + .1, co)); return d.sleeve(name, vai, zone, t1, f(k, ease), t0=t0, rows=rows, cols=cols, lip=lip)
def co_tay(d, name, vai, zone, r0=.048, r1=.058, dai=.085, lui=.0, lip=.02):
    """cổ tay lật: ống ngắn loe, úp ngoài tay áo"""
    k = d.b.k; L2 = d.armL[1]; f = lambda t, r, a: lerp(r1, r0, np.clip((t - (L2 - (dai + lui) * k)) / (dai * k), 0, 1)) * k + 0 * r; return d.sleeve(name, vai, zone, L2 - lui * k, f, t0=L2 / k - dai - lui, rows=3, cols=12, lip=lip, lipTop=.012)
def da_tay(d, mau=0xb98a68):
    """cẳng tay trần, dưới tay áo xắn"""
    d.da = .74; b = d.b; k = b.k * (1 if d.nam else .88); L1, L2 = d.armL; v = Vai(.13 * k, .30 * k, mau, None, mot=.03); v.dark(np.exp(-((v.y - .02) / .03) ** 2), .18); wr = b.wrist / k; f = curve((0, .046), (.05, .047), (.13, .040), ((L2 - L1) / k - .015, wr + .0005), ((L2 - L1) / k + .02, wr - .002)); d.sleeve('cẳng tay', v, 1, L2 + .016 * k, lambda t, r, a: f((t - L1) / k) * k * (1 + .06 * np.cos(2 * a)) + 0 * r, t0=(L1 - .05 * k) / b.k, rows=7, cols=10, lip=0.)
def so_mi(d, mau=0xe9e2d2, ke=None, xan=False, day=True, ease=.012, q1=2.12, co='đứng', seed=3, zone=6, photo_=LANH, tay_=True, xe=True):
    """sơ mi lanh: thân rộng, tay phồng túm ở cổ tay; xan: xắn quá khuỷu"""
    b = d.b; k = b.k; v = Vai(.52 * k, .66 * k, mau, photo_, .22, .7, seed)
    if xan: da_tay(d)
    if ke: v = soc_ca_ro(v, ke)
    v.nep(.0050, .16, .020).nep(.004, .05, .05); xe and v.seam(np.where(v.y < .24, np.abs(v.x - .004), 9), .45); v.done(1.)
    if day: d.torso('sơ mi', v, zone, .0, q1, ease * k, cols=28, rows=12, lip=0)
    else: d.torso('sơ mi', v, zone, .0, 1.75, ease * .6 * k, cols=10, rows=9, span=(-50, 50), lip=0)
    w = Vai(.20 * k, .52 * k, mau, photo_, .22, .7, seed + 1); w = soc_ca_ro(w, ke) if ke else w; w.nep(.0045, .10, .016).nep(.004, .03, .05); L1, L2 = d.armL
    if xan: w.done(1.); tay(d, 'tay sơ mi', w, zone, t1=L1 - .02 * k, vai_=.066, khuyu=.062, co=.06, rows=7, lip=0); x = Vai(.18 * k, .06 * k, mau, photo_, .22, .6, 9); x = soc_ca_ro(x, ke) if ke else x; x.nep(.004, .006, .05).done(); f = lambda t, r, a: (.061 + .006 * np.sin((t - L1) / k * 90)) * k + 0 * r; d.sleeve('gấu xắn', x, zone, L1 + .028 * k, f, t0=(L1 - .035 * k) / k, rows=4, cols=12, lip=.02, lipTop=.01)
    else:
        if tay_: w.done(1.); tay(d, 'tay sơ mi', w, zone, t1=L2 - .012 * k, vai_=.060, khuyu=.054, co=.047, phong=.003, lip=.0)
        x = Vai(.12 * k, .035 * k, mau, photo_, .22, .5, 7); x.seam(np.abs(x.y - .004), .5).seam(np.abs(x.h - .004 - x.y), .5).done(); d.sleeve('măng sét', x, zone, L2 + .012 * k, lambda t, r, a: .036 * k + 0 * r, t0=L2 / k - .022, rows=2, cols=12, lip=.015)
    if co: ring_co(d, mau, .032 if co == 'đứng' else .045, photo_, xoe=co == 'bẻ', zone=zone)
def soc_ca_ro(v, mau, o=.028, a=.62):
    """ca rô dệt: sọc ngang chồng sọc dọc"""
    m = lambda x: (np.mod(x, o) < o * .5) * .5; return v.band(m(v.x) + m(v.y), mau, a)
def soc_doc(v, mau, n=.05, w=.4, a=.85): m = np.mod(v.x, n) / n; return v.band(sm((w / 2 - np.abs(m - .5)) / .06 + .5), mau, a)
def ring_co(d, mau, cao=.032, photo_=LANH, xoe=False, zone=6, ho=9, day=.004, truoc=0.):
    """cổ áo: dải đứng ôm cổ, hay bẻ xuống vai"""
    b = d.b; k = b.k; a = np.linspace(ho, 360 - ho, 25) * D2; P0 = b.surf(a, 0 * a, day * k + truoc * k * np.maximum(np.cos(a), 0) ** 2); up = Z * cao * k; c = np.array([0, b.cn[1], 0]); out = nrm((P0 - c) * [1, 1, 0]); v = Vai(.2 * k, (cao * (2.2 if xoe else 1)) * k, mau, photo_, .2, .5, 5); v.seam(np.abs(v.y - .004), .4).done()
    R = [P0 + up * .98 - out * .006 * k, P0 + up + out * .001 * k, P0 + up * .5 + out * .004 * k, P0 - Z * .004 * k + out * .006 * k] if not xoe else [P0 + up * .35 - out * .005 * k, P0 + up * .58 + out * .001 * k, P0 + up * .42 + out * .008 * k, b.surf(a, 0 * a + .07, .011 * k), b.surf(a, .13 + .10 * np.exp(-(deg(np.degrees(a)) / 30) ** 2), .010 * k)]
    P = np.array(R); W = b.near(P, 'thân'); d.add('cổ áo', P, W, v, zone, 1 - np.abs(1 - 2 * np.linspace(0, 1, 25)), np.linspace(0, 1, len(P))[:, None], out=np.array([0, b.cn[1], P[..., 2].mean()]), sides=2 if xoe else 1)
def khan_co(d, mau, day=.017, zone=7, ca=None, duoi=True):
    """khăn quấn cổ: vòng vải dày, hai đuôi thắt trước ngực"""
    b = d.b; k = b.k; n = 24; a = np.linspace(0, 2 * np.pi, n + 1); P0 = b.surf(a, 0 * a + .02, .002 * k); c = np.array([0, b.cn[1], 0]); out = nrm((P0 - c) * [1, 1, 0]); v = Vai(.22 * k, .10 * k, mau, LANH, .2, .6, 4); v = soc_ca_ro(v, ca, .016) if ca else v; v.nep(.006, .008, .05).done(1.2); g = np.linspace(.6 * np.pi, -.75 * np.pi, 6); lo = (.012 + .010 * np.cos(a)) * k; P = np.array([P0 + out * (day * k * np.cos(q) * .8 + .004 * k) + Z * (day * 1.25 * k * np.sin(q) + .012 * k - lo)[:, None] for q in g]); d.add('khăn cổ', P, b.near(P, 'thân'), v, zone, 1 - np.abs(1 - 2 * np.linspace(0, 1, n + 1)), np.linspace(0, 1, 6)[:, None], close=True, out=np.array([0, b.cn[1], P0[:, 2].mean()]))
    if duoi:
        for s_, sg in ((1, 1), (-1, .7)): q = np.linspace(0, .085 * k * (1 if s_ > 0 else .8), 5); u = np.linspace(-1, 1, 4); th = (s_ * (4 + 60 * q / k))[:, None] * D2 + u * .045 * (.6 + q[:, None] / k * 9); P = b.surf(th, (.05 + q / k * 2.6)[:, None] + 0 * th, .018 * k + (1 - u ** 2) * .008 * k); w = Vai(.05 * k, .09 * k, mau, LANH, .2, .6, 6); w = soc_ca_ro(w, ca, .016) if ca else w; w.nep(.004, .05, .008).done(1.2); d.add('đuôi khăn', P, b.near(P, 'thân'), w, zone, (u + 1) / 2, np.linspace(0, 1, 5)[:, None], sides=2)
def ao_khoac(d, mau, dai, ho=(4, 5, 14), ease=.018, xoe=.22, cuc=0x8a7a55, photo_=LEN, zone=3, n_cuc=9, tui=None, dirt=.12, seed=11, grain=.7, tay_=(.061, .053, .043), rows=14, vien=None, lung=True, name='áo khoác', q0=.02):
    """áo khoác hở trước. dai: mét dưới hông; ho: nửa góc hở ở cổ, eo, gấu"""
    b = d.b; k = b.k; h = (b.zn - b.zh + dai * k) * 1.04; v = Vai(.50 * k + dai * .15, h, mau, photo_, .30, grain, seed); wz = .40 * k; dn = sm((v.y - wz) / .1); v.nep(.006, .10, .035).nep(.0035, .03, .05); v.ly(.010, 3.2, dn, .5) if dai > .1 else 0; v.seam(np.abs(v.x - .012), .25)
    if lung: v.seam(np.abs(v.w - .003 - v.x), .5); v.seam(np.abs(v.x - v.w * .54 - .03 * np.cos(v.y * 6)), .28)
    if cuc: v.buttons(np.linspace(.05, min(h - .06, .05 + .058 * (n_cuc - 1)), n_cuc) * 1., cuc, .0085, .020)
    if tui: v.pocket(v.w * .30, tui * k, .13 * k, .05 * k)
    if vien: v.band((v.x < .012) | (v.y > h - .012), vien)
    v.hem(dirt); v.done(); g = curve((0, ho[0]), (1, lerp(ho[0], ho[1], .5)), (1.7, ho[1]), (2, ho[1] + 1), (2 + max(dai, .02), ho[2])); fl = lambda th, dp: sm(dp / .10) * .012 * k + dp * xoe * (1 + .30 * np.cos(3 * th)); d.torso(name, v, zone, q0, 2 + dai * k, ease * k, cols=32, rows=rows, gap=lambda q: g(q), drop=fl, lip=.05, lipTop=.02, skirt=b.zh + .02 * k if dai > .05 else None, arm=(.006 if tay_ else -.022) * k)
    if tay_: w = Vai(.19 * k, .56 * k, mau, photo_, .30, grain, seed + 1); w.nep(.0055, .05, .03).nep(.005, .018, .06, .4 + np.exp(-((w.y - .29 * k) / .07) ** 2)); w.seam(np.abs(w.w - .006 - w.x), .4).hem(dirt, .05).done(1.1); tay(d, 'tay ' + name, w, zone, t1=d.armL[1] - .02 * k, vai_=tay_[0], khuyu=tay_[1], co=tay_[2])
    return v
# ── quần, tất, giày ──
def hong(d, vai, zone, q0=1.62, ease=.010, cols=24):
    """phần hông của quần, nối cạp tới đáy"""
    b = d.b; k = b.k; z = b.J['thigh-l'][2] - .075 * k; qe = 2 + b.zh - z; d.torso('hông quần', vai, zone, q0, lambda th: qe - .075 * k * (np.exp(-(deg(np.degrees(th)) / 24) ** 2) + np.exp(-((deg(np.degrees(th)) - 180) / 24) ** 2)), lambda q, th: (ease - .046 * sm((q - lerp(q0, qe, .50)) / (qe - q0) / .40)) * k, cols=cols, rows=6, lip=0, lipTop=.02)
def quan(d, mau, goi=True, rong=0., photo_=LEN, zone=4, z1=None, soc=None, dirt=.12, seed=21, grain=.6, cuc=0x8a7a55, ong_=None, va=None, q0=1.62, lip=.02):
    """quần: túm gối (goi) hay ống rộng tới giữa bắp chân kiểu dân biển"""
    b = d.b; k = b.k; J = b.J; zk = J['calf-l'][2]; top = J['thigh-l'][2]; z1 = (zk - .055 * k if goi else zk - .20 * k) if z1 is None else z1; h = top - z1; v = Vai(.26 * k, h, mau, photo_, .30, grain, seed)
    if soc: soc_doc(v, soc, .022, .35)
    v.nep(.006, .10, .03).nep(.005, .02, .06, .3 + np.exp(-((v.y - .10) / .08) ** 2) + np.exp(-((v.y - (top - zk)) / .06) ** 2)).seam(np.abs(v.x - v.w * .5), .35)
    if goi: v.D += .006 * np.abs(np.sin(v.x / v.w * np.pi * 7)) * sm((v.y - h + .09) / .07); v.band(v.y > h - .022, mau, 0); v.seam(np.abs(v.y - (h - .022)), .6); [v.buttons([y], cuc, .006, v.w * .5 + .008, False) for y in (h - .05, h - .03, h - .011)]
    if va: x0, y0, c = va; m = (np.abs(v.x - x0) < .045) & (np.abs(v.y - y0) < .05); v.band(m, c); v.seam(np.maximum(np.abs(v.x - x0) - .045, np.abs(v.y - y0) - .05), .7, .003)
    v.hem(dirt, .06, not goi).done(); f = ong(*(ong_ or ([(0, .092), (.18, .083), ((top - zk) / k - .05, .067), ((top - zk) / k + .02, .066), (h / k - .012, .057), (h / k, .056)] if goi else [(0, .092 + rong), (.2, .090 + rong), (h / k, .086 + rong * 1.5)]))); d.leg('quần', v, zone, top + .075 * k, z1, f(k, .012, .16), rows=11, cols=12, lip=lip, sel=('thigh', 'calf', 'pelvis')); hv = Vai(.5 * k, .30 * k, mau, photo_, .30, grain, seed + 1); hv = soc_doc(hv, soc, .022, .35) if soc else hv; hv.nep(.005, .06, .03).seam(np.where(hv.y < .2, np.abs(hv.x - .003), 9), .5); hv.band((hv.y < .035), mau, 0); hv.seam(np.abs(hv.y - .035), .4).buttons([.017], cuc, .009, .012, False).done(); hong(d, hv, zone, q0)
def tat(d, mau=0xb9b2a4, z0=None, photo_=DET, zone=0, ease=0., kieu=None, dirt=.25):
    """tất dài tới trên gối"""
    b = d.b; k = b.k * (1 if d.nam else .92); J = b.J; top = J['thigh-l'][2]; zk = J['calf-l'][2]; zf = J['foot-l'][2]; z0 = zk + .02 * k if z0 is None else z0; H = zk - zf; v = Vai(.17 * k, z0 - zf + .02, mau, photo_, .12, .5, 31); v.nep(.0022, .012, .06, .3 + sm((v.y - v.h + .12) / .1)); v.seam(np.abs(v.w - .003 - v.x), .3)
    if kieu: kieu(v)
    v.hem(dirt, .08, False).done(); f = curve((-.2, .070), (0, .061), (.10, .060), (.30, .0635), (.55, .052), (.80, .038), (.93, .036), (1.05, .041)); back = lambda a, u: .010 * np.maximum(-np.cos(a), 0) * np.exp(-((u - .28) / .2) ** 2); d.leg('tất', v, zone, z0, zf - .012 * k, lambda t, r, a: (lambda u: (f(u) + back(a, u) + ease) * k)((t - (top - zk)) / H) + 0 * r, rows=9, cols=10, lip=0, sel=None)
def giay(d, mau=0x2a211b, khoa=0xb9a878, zone=5, cao=.0, wide=1.06, toe=1., de=0x15100d, mem=False, photo_=DA):
    """giày da: đế, gót thấp, lưỡi giày cao và khoá; mem: moccasinash da hươu, không đế, có đường khâu gom mũi"""
    k = d.b.k; v = Vai(.16 * k, .27 * k, mau, photo_, .16, .45, 41); y = v.y / v.h
    if mem: v.nep(.004, .02, .02).seam(np.where((v.x < .034) & (v.x > .024) & (y > .42), np.abs(v.x - .029), 9), .6, .0025); v.D += .004 * np.abs(np.sin(y * 60)) * np.exp(-((v.x - .034) / .008) ** 2) * (y > .45); v.dark(sm((v.x - v.w * .72) / .02), .25)
    else:
        v.band(sm((v.x - v.w * .60) / .004), de); v.seam(np.where(v.x < v.w * .5, np.abs(y - .50) * v.h, 9), .5); v.nep(.003, .012, .03, np.exp(-((y - .62) / .08) ** 2))
        if khoa: r = np.maximum(np.abs(v.x) - .017, np.abs(v.y - v.h * .45) - .013); v.band((r < 0) & (r > -.0055), khoa)
    v.dark(sm((y - .8) / .2) * .5, .3); v.done(.9); d.shoe('giày', v, zone, toe=toe, high=cao * k, wide=wide)
# ── đồ nữ ──
def eo(b): """q của ngang eo: trên hông, dưới ngực""" ; return b.qz(b.J['spine'][2] + .055 * b.k)
def yem(d, mau, day=None, photo_=LEN, zone=3, tay_='lửng', vat=.07, sau=.60, truoc=.42, seed=51, ease=.010, soc=None, lot=0xe9e2d2):
    """áo cánh ngắn của phụ nữ lao động: ôm thân, vạt xoè qua eo, dây buộc trước ngực"""
    b = d.b; k = b.k; h = .56 * k; v = Vai(.46 * k, h, mau, photo_, .28, .6, seed); v = soc_doc(v, soc, .03, .4) if soc else v; v.nep(.003, .05, .05).seam(np.abs(v.x - v.w * .45), .35).seam(np.abs(v.w - .003 - v.x), .45); v.ly(.010, 5, sm((v.y - .37 * k) / .05), .3)
    if day:
        for i, y in enumerate(np.linspace(.03, .33, 8)): s_ = np.abs(v.y - y * k - (v.x * .5) * (1 if i % 2 else -1)); v.band((s_ < .0035) & (v.x < .024), day)
        v.dark(np.exp(-(v.x / .006) ** 2), .7)
    else: v.seam(np.abs(v.x - .004), .5).buttons(np.linspace(.03, .33, 8) * k, 0x6b5a3c, .0055, .013, False)
    v.hem(.05, .05).done(); q0 = lambda th: lerp(sau, truoc, 0) * 0 + truoc + (sau - truoc) * 0 + (.18 - truoc) * sm((np.abs(wrap(th)) - 35) / 55) * 1.; e = eo(b); wai = lambda q, th: (ease - .012 * np.exp(-((q - e) / .28) ** 2) + .012 * sm((q - 1.85) / .15)) * k; d.torso('áo cánh', v, zone, q0, 2 + vat * k, wai, cols=30, rows=13, drop=lambda th, dp: .03 * k * sm(dp / .05) + dp * .5, lip=.03, lipTop=.012)
    if tay_:
        L1, L2 = d.armL; w = Vai(.17 * k, .36 * k, mau, photo_, .28, .6, seed + 1); w = soc_doc(w, soc, .03, .4) if soc else w; w.nep(.004, .02, .05, .4 + np.exp(-((w.y - .26 * k) / .06) ** 2)).seam(np.abs(w.w - .005 - w.x), .4).hem(0, .05).done()
        if tay_ == 'lửng': da_tay(d); x = Vai(.17 * k, .09 * k, lot, LANH, .2, .6, 8); x.ly(.012, 6, 1., .3).hem(0, .02).done(1.1); d.sleeve('diềm tay lót', x, 6, L1 + .105 * k, lambda t, r, a: (.045 + .20 * np.maximum((t - L1) / k - .01, 0) + .003 * np.cos(6 * a)) * k + 0 * r, t0=L1 / k + .0, rows=3, cols=14, lip=.03); tay(d, 'tay áo cánh', w, zone, t1=L1 + .035 * k, vai_=.058, khuyu=.051, co=.056, rows=8, lip=.03)
        else: tay(d, 'tay áo cánh', w, zone, vai_=.058, khuyu=.048, co=.036, rows=10)
def hang(d, q0, q1, e):
    """hàng lưới của lớp ngoài, trùng hàng của váy trong, gấu kéo về hàng gần nhất: xương đổi mức ở cùng độ cao thì ngồi xuống hai lớp mới không chọc qua nhau"""
    h = d.hang_vay; return np.r_[q0, [x for x in h if e + .03 < x <= h[np.argmin(np.abs(h - q1))]]]
def vay(d, mau, gau=.055, xoe=.30, phong=.055, photo_=LEN, zone=4, soc=None, vien=None, dirt=.22, ly=9, seed=61, q0=None, cols=36, rows=11, grain=.55, ease=0., name='váy', truoc=None):
    """váy len nhiều ly tới mắt cá: eo gom, hông nở nhanh, rồi xoè đều"""
    b = d.b; k = b.k; e = eo(b); zt = b.surf(np.zeros(1), e)[0, 2]; h = (zt - gau * k) * 1.02; v = Vai(.95 * k, h, mau, photo_, .32, grain, seed); v = soc_doc(v, soc, .075, .30) if soc else v; v.ly(.026, ly, .35 + .65 * sm(v.y / .5), .35, .8).nep(.006, .15, .05); [v.band(np.abs(v.h - y - v.y) < w_, c) for y, w_, c in (vien or [])]; v.hem(dirt, .16).done(1.1); ez = lambda q, th: (ease + .010 + phong * sm((q - e) / max(2.05 - e, .1)) * (1 + .18 * np.cos(2 * th))) * k; h_ = hang(d, e - .015, 2 + b.zh - gau * k, e) if hasattr(d, 'hang_vay') else np.linspace(e - .015, 2 + b.zh - gau * k, rows + 1); d.torso(name, v, zone, h_[0], h_[-1], ez, cols=cols, rows=len(h_) - 1, rowsAt=(h_ - h_[0]) / (h_[-1] - h_[0]), drop=lambda th, dp: xoe * dp * (1 - .25 * dp) + .012 * np.cos(9 * th) * sm(dp / .4), lip=.05, lipTop=.02, skirt=b.zh - .03 * k); d.hang_vay = h_
def tap_de(d, mau, dai=.55, rong=46, photo_=LANH, zone=6, ke=None, xoe=.30, phong=.055, seed=71, ngang=True, dirt=.25, day=.010):
    """tạp dề: vải trước váy, gom ở cạp"""
    b = d.b; k = b.k; e = eo(b); v = Vai(.62 * k, (dai + .16) * k, mau, photo_, .25, .7, seed); v = soc_ca_ro(v, ke, .034) if ke else v; X = np.abs(v.x - v.w / 2); v.D += .012 * np.abs(np.cos(X * 40 + .5 * v.noise(.2, .1))) * (.3 + .7 * sm(v.y / .4)); v.nep(.005, .12, .04); [v.seam(np.abs(v.y - (v.h * a)), .22, .0025) for a in (.38, .68)] if ngang else 0; v.seam(np.minimum(v.x, v.w - v.x) - .004, .4).hem(dirt, .2).done(1.05); ez = lambda q, th: (.010 + day + phong * sm((q - e) / max(2.05 - e, .1)) * (1 + .18 * np.cos(2 * th))) * k; h_ = hang(d, e - .01, 2 + dai * k, e); d.torso('tạp dề', v, zone, h_[0], h_[-1], ez, cols=14, rows=len(h_) - 1, rowsAt=(h_ - h_[0]) / (h_[-1] - h_[0]), span=(-rong, rong), fold=False, drop=lambda th, dp: xoe * dp * (1 - .25 * dp) + .012 * np.cos(9 * th) * sm(dp / .4), lip=.02, skirt=b.zh - .03 * k, gap_=.013); d.torso('cạp tạp dề', cap_day(k, mau, photo_), zone, e - .06, e + .035, (.004 + day * .5) * k, cols=26, rows=2, lip=0, lipTop=.008, gap_=.012)
def cap_day(k, mau, photo_=LANH): v = Vai(.42 * k, .04 * k, mau, photo_, .2, .5, 72); v.nep(.002, .01, .05).seam(np.abs(v.y - .003), .4).seam(np.abs(v.h - .003 - v.y), .4).done(); return v
def khan_vai(d, mau=0xece6d8, photo_=LANH, zone=6, truoc=1.12, vai_=.25, sau=1.0, day=.007, ca=None, seed=81, giao=True):
    """khăn vai: trùm cổ, chéo trước ngực rồi giắt vào áo"""
    b = d.b; k = b.k; v = Vai(.42 * k, .30 * k, mau, photo_, .22, .7, seed); v = soc_ca_ro(v, ca) if ca else v; v.nep(.0035, .012, .10).nep(.002, .06, .03); v.t *= (1 - .22 * np.exp(-((v.x - .006 - v.y * .10) / .012) ** 2))[..., None]; v.seam(np.abs(v.h - .008 - v.y), .3).done(1.15); f = lambda th: (lambda a: np.maximum(np.interp(a, [0, 14, 62], [truoc, truoc * .93, vai_]), np.interp(a, [110, 172, 180], [vai_, sau, sau])))(np.abs(wrap(th))); d.torso('khăn vai', v, zone, -.035, f, lambda q, th: (day + .008 * np.exp(-((q - .1) / .15) ** 2)) * k, cols=30, rows=7, lip=.010, lipTop=.02, arm=-.02 * k)
# ── đội đầu ──
def chup(d, name, vai, zone, mep, ease, cols=26, rows=8, lip=.012, dinh=90, u=None, sides=1):
    """mũ ôm sọ: từ đỉnh xuống mép; mep(độ quanh đầu) -> góc ngẩng của mép; ease(θ, p)"""
    b = d.b; a = np.linspace(0, 2 * np.pi, cols + 1); m = np.broadcast_to(mep(np.degrees(a)), a.shape); t = np.linspace(0, 1, rows + 1)[:, None]; p = dinh - .5 + (m - dinh + .5) * t ** .9; th = np.broadcast_to(a, p.shape); P = b.head(th, p, (ease(np.degrees(th), p) if callable(ease) else ease) * b.hk); P[0] = P[0].mean(0) if dinh == 90 else P[0]; return d.shell(name, vai, zone, P, 1 - np.abs(1 - 2 * a / (2 * np.pi)) if u is None else u(a), t, lip=lip, out=b.Hc, sides=sides)
deg = lambda a: np.abs((np.asarray(a) + 180) % 360 - 180)
def lot_mu(d, v, m, n=26):
    """vành lót kín khe giữa mép mũ và đầu"""
    b = d.b; a = np.linspace(0, 2 * np.pi, n + 1); g = m(deg(np.degrees(a))); P = np.array([b.head(a, g + .4, .013 * b.hk), b.head(a, g + 2.5, .004 * b.hk), b.head(a, g + 4, -.006 * b.hk)]); d.shell('lót mũ', v, 0, P, 1 - np.abs(1 - 2 * a / (2 * np.pi)), np.array([.80, .84, .88])[:, None], sides=2, out=b.Hc - Z * 9)
def mu_trum(d, mau=0xefeadd, photo_=LANH, zone=6, diem=True, seed=91, bong=.018, tran=54):
    """mũ vải lanh của phụ nữ: trùm hết tóc, phồng sau gáy, có diềm quanh mặt"""
    b = d.b; hk = b.hk; v = Vai(.24, .26, mau, photo_, .2, .6, seed); v.nep(.004, .03, .012, .4 + sm((v.x - .12) / .1)).nep(.003, .012, .03); v.seam(np.abs(v.y - v.h + .012), .5).done(1.); mep = line((0, tran), (35, tran - 12), (62, 24), (80, -2), (96, -22), (120, -36), (180, -40)); E = lambda th, p: .010 + .007 * sm((8 - p) / 20) * (deg(th) > 90) + bong * np.exp(-((deg(th) - 180) / 62) ** 2) * np.exp(-((p - 22) / 42) ** 2) + .004 * np.sin(p / 7) * (deg(th) > 60); chup(d, 'mũ trùm', v, zone, lambda a: mep(deg(a)), E, cols=28, rows=9)
    d.toc = lambda th, p: np.ones(np.shape(th), bool); d.so = lambda th, p: p > mep(deg(th)) + np.where(deg(th) < 70, 24, 11)
    if diem:
        w = Vai(.30, .035, mau, photo_, .2, .5, seed + 1); w.D += .0025 * np.abs(np.sin(w.x * 150)); w.seam(np.abs(w.h - .003 - w.y), .3).done(1.); a = np.linspace(-108, 108, 37); p0 = mep(np.abs(a)); base = b.head(a * D2, p0, .010 * hk); f = nrm((base - b.Hc) * [1, .2, 1]); g = -Y; wv = .0022 * np.cos(np.arange(37) * np.pi / 2); P = np.array([base + g * .000, base + g * (.012 * hk) + f * (.004 + wv)[:, None] * hk, base + g * (.024 * hk) * np.cos(a * D2 * .45)[:, None] + f * (.010 + wv * 1.6)[:, None] * hk]); d.shell('diềm mũ', w, zone, P, np.linspace(0, 1, 37) * .5 + .0, np.linspace(0, 1, 3)[:, None], close=False, sides=2, out=b.Hc)
def mu_len(d, mau=0x8c2f24, zone=7, mep_=(33, 22, 8), seed=95):
    """mũ len đan của dân biển: gấu cuộn, chóp mềm"""
    b = d.b; v = Vai(.26, .22, mau, DET, .10, .7, seed); v.D += .0035 * np.abs(np.sin(v.x * 190)); v.seam(np.abs(v.y - v.h + .034), .6, .004).done(1.2); m = line((0, mep_[0]), (90, mep_[1]), (180, mep_[2])); chup(d, 'mũ len', v, zone, lambda a: m(deg(a)), lambda th, p: .010 + .022 * np.exp(-((p - 80) / 24) ** 2) * (1 + .6 * np.cos((th - 160) * D2)) + .002 * np.sin(p / 5), cols=24, rows=9, lip=0, sides=2); w = Vai(.30, .045, mau, DET, .10, .7, seed + 1); w.D += .004 * np.abs(np.sin(w.x * 190)); w.done(1.2); a = np.linspace(0, 360, 25); q = np.linspace(-.5, 1.1, 5)[:, None] * np.pi; P0 = b.head(a * D2, m(deg(a)) + 5, .0135 * b.hk); o = nrm(P0 - b.Hc); P = np.array([P0 + o * (.0085 * np.cos(x[0]) + .001) * b.hk + Z * (.016 * np.sin(x[0]) * b.hk) for x in q[::-1]]); d.shell('gấu mũ len', w, zone, P, 1 - np.abs(1 - 2 * np.linspace(0, 1, 25)), np.linspace(0, 1, 5)[:, None], out=b.Hc); lot_mu(d, v, m, 24); d.the = False; d.toc = lambda th, p: p > m(deg(th)) + 5; d.so = lambda th, p: p > m(deg(th)) + 12
def mu_phot(d, mau=0x2b241f, vanh=.085, cao=.085, len_=None, dai=0x1a1512, zone=7, nga=6, vong=.012, seed=97, chop=.80, p0=27, vien=None):
    """mũ phớt vành rộng. len_: góc vành bẻ lên (θ -> 0..1), None là vành thẳng hơi võng"""
    b = d.b; hk = b.hk; n = 28; a = np.linspace(0, 2 * np.pi, n + 1); c0 = b.head(a, 0 * a + p0, .012 * hk); cz = c0[:, 2].mean(); c = np.array([0, c0[:, 1].mean(), cz]); R = np.linalg.norm((c0 - c)[:, :2], axis=1); R = nd.gaussian_filter1d(R[:-1], 2, mode='wrap'); R = np.append(R, R[0]); h = np.stack([np.sin(a), -np.cos(a), 0 * a], -1); tilt = lambda P: P + Z * ((P - c) @ Y * np.tan(nga * D2))[..., None]
    v = Vai(.28, .20, mau, 'scuba_suede', .3, .5, seed); v.nep(.003, .03, .04).band(np.abs(v.y - v.h + .012) < .012, dai).hem(0, .01, False).done(); H = cao * hk; prof = [(0.02, 1.0), (.35, .995), (.66, .985), (.82, .93), (.93, .72), (1.0, 0.)]; P = np.array([c + Z * H * z + h * (R * lerp(1, r, 1) * (lerp(1, chop, z) if z < .9 else chop))[:, None] for r, z in prof]); d.shell('chóp mũ', v, zone, tilt(P), 1 - np.abs(1 - 2 * a / (2 * np.pi)), np.linspace(0, 1, len(prof))[:, None], out=c)
    w = Vai(.45, .10, mau, 'scuba_suede', .3, .5, seed + 1); w.nep(.0025, .02, .05).seam(np.abs(w.h - .004 - w.y), .4); vien and w.band(w.h - w.y < .007, vien); w.done(); th = np.degrees(a); up = np.zeros(n + 1) if len_ is None else np.clip(len_(th), 0, 1); r = np.linspace(0, 1, 5)[:, None]; W_ = vanh * hk; wav = vong * hk * np.cos(2 * a) * r; out = r * W_ * (1 - up * .74); hi = up * W_ * .92 * sm(r * 1.15) - (1 - up) * .10 * W_ * r ** 2 + wav * (1 - up); P = c + h * (R * (.90 + .10 * np.minimum(1, r * 4)) + out)[..., None] + Z * (hi + .002 - .012 * (1 - np.minimum(1, r * 4)))[..., None]; P = tilt(P); d.shell('vành mũ', w, zone, P, 1 - np.abs(1 - 2 * a / (2 * np.pi)), r, sides=2, out=c - Z * 9); d.toc = lambda th, p: p > p0 - 1; d.so = lambda th, p: p > p0 + 12
def vai_toc(w, h, mau, seed=101, xoan=0.):
    """tóc: sợi chạy dọc, đậm nhạt theo lọn"""
    v = Vai(w, h, mau, None, mot=0, seed=seed); n = v.noise(.10, .0022) * .13 + v.noise(.14, .009) * .16; v.t *= np.clip(1 + n, .45, 1.6)[..., None]; v.D += .0035 * v.noise(.12, .010)
    if xoan: v.D += xoan * np.sin(v.y / .020 + 2.2 * np.sin(v.x / .035)) ; v.t *= (1 + .16 * np.sin(v.y / .020 + 2.2 * np.sin(v.x / .035)))[..., None]
    v.dark(sm((v.y - h + .05) / .05), .25); return v.done(.8)
def so_tron(b):
    """người mẫu búi tóc: khối sọ đo được có cả búi, tóc mới dựng theo đó thì vuông như tấm ván. Chặn theo khối bầu dục của sọ thật"""
    if b.Hc[1] - b.e[1] > .095: b.Hc = np.array([0, b.e[1] + .078, b.Hc[2]]); b.hk = min(b.hk, 1.08)  # búi tóc kéo tâm sọ lùi ra sau
    t, p = np.meshgrid(b.th, b.pe); b.RH = np.minimum(b.RH, (1 / np.sqrt((np.cos(p) * np.sin(t) / .084) ** 2 + (np.cos(p) * np.cos(t) / .104) ** 2 + (np.sin(p) / .100) ** 2)) * b.hk)
def toc_dinh(d, mau, tran, seed=102, lip=.035, ep=None):
    """phần tóc trên đỉnh đầu, chân tóc trước trán ở góc ngẩng `tran`; cho người mẫu trùm khăn hay có mái che mất trán"""
    b = d.b; m = line((0, tran), (28, tran - 3), (50, tran - 20), (66, 4), (82, -10), (100, -22), (180, -34)); v = vai_toc(.26, .24, mau, seed); E = lambda th, p: .009 + .003 * np.cos(np.radians(2 * th)) - .006 * np.exp(-((p - m(deg(th))) / 6) ** 2) - .003 * np.exp(-(deg(th) / 5) ** 2) * (p > 45) - (0 if ep is None else .0075 * sm((p - m(deg(th)) - ep) / 8)); chup(d, 'tóc đỉnh', v, 2, lambda a: m(deg(a)), E, cols=24, rows=7, lip=lip); d.toc = lambda th, p: np.ones(np.shape(th), bool)
def toc_dai(d, mau, lung=.16, ben=.12, mo=58, tran=None, xoan=0., day=.012, seed=101, p0=42):
    """tóc xoã sau lưng. mo: nửa góc hở quanh mặt; tran: có thì dựng luôn phần đỉnh đầu với chân tóc ở góc ngẩng này (người mẫu trùm khăn, trọc)"""
    b = d.b; k = b.k; hk = b.hk
    if tran is not None: so_tron(b); toc_dinh(d, mau, tran, seed + 1)
    a = np.linspace(mo, 360 - mo, 27); th = a * D2; g = deg(a); L = (ben + (lung - ben + .13) * sm((g - 96) / 50)) * k * (1 + .05 * np.sin(np.arange(27) * 2.1 + seed) + .04 * np.sin(np.arange(27) * 4.7)); P = []; W = []; nR = 11; hd = np.zeros(NB); hd[ix['head']] = 1; ch = np.zeros(NB); ch[ix['chest']] = 1; h = np.stack([np.sin(th), -np.cos(th), 0 * th], -1); c = np.array([0, b.cn[1] - .004, 0]); al = (b.M == 1) | (b.M == 2) | b.body & (np.abs(b.side) < .16 * k)
    top = np.where(g > 95, p0, np.interp(g, [mo, 95], [16, p0])); ps = [top + (-12 - top) * t for t in np.linspace(0, 1, 5)]
    for j, p in enumerate(ps):
        dd = np.stack([h[:, 0] * np.cos(p * D2), h[:, 1] * np.cos(p * D2), np.sin(p * D2)], -1); r = b.ray(np.broadcast_to(b.Hc, dd.shape), dd, (b.M == 1) | (b.M == 2) & (tran is None)); r = np.where(np.isfinite(r), r, .1 * hk); r = np.minimum(r, .135 * hk if tran is None else b.tab(b.RH, (p + 50) / 5, th) + .004); r = nd.gaussian_filter1d(r, 1.2, mode='nearest'); P.append(b.Hc + dd * (r + (.001 if j == 0 else .5 * day + .5 * day * j / 4) * 1.)[:, None]); W.append(np.tile(hd, (27, 1)))
    B0 = P[-1]
    for j in range(1, nR + 1):
        t = j / nR; q = B0 - Z * (L * t)[:, None]; o = np.stack([0 * th, 0 * th + c[1], q[:, 2]], -1); v0 = (q - o) * [1, 1, 0]; r0 = np.linalg.norm(v0, axis=1); dr = v0 / r0[:, None]; r = b.ray(o, dr, al); r = np.where(np.isfinite(r) & (r < .2 * k), r, 0); L_ = [z for z in d.L if z['nhom'] == 'thân']
        if L_: n = np.cumsum([0] + [len(z['v']) for z in L_]); f = far(np.concatenate([z['v'] for z in L_]), np.concatenate([z['t'] + a_ for z, a_ in zip(L_, n)]), o, dr, .2 * k); r = np.maximum(r, np.where(np.isfinite(f), f, 0))
        r = nd.gaussian_filter1d(np.maximum(r + day * k, r0 * (1 - .28 * t)), 1.3, mode='nearest'); P.append(o + dr * r[:, None]); w = sm((b.J['neck'][2] + .055 * k - q[:, 2]) / (.09 * k))[:, None]; W.append(hd * (1 - w) + ch * w)
    P, W = np.array(P), np.array(W); P[5:] = nd.gaussian_filter1d(P, .9, axis=0, mode='nearest')[5:]; h_ = np.linalg.norm(np.diff(P[:, 13], axis=0), axis=1).sum(); v = vai_toc(.34, h_, mau, seed, xoan); dn = np.concatenate([np.zeros((1, 27)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)]) / h_; d.add('tóc xoã', P, W, v, 2, np.linspace(0, 1, 27), np.clip(dn, 0, 1), sides=2, out=np.array([0, b.cn[1], P[..., 2].mean()]), nhom='tóc')
def chuoi_hat(d, mau=(0xe9e4da, 0x4a3560), day=.0065, xuong=.30, seed=111):
    """vòng cổ hạt vỏ sò quahog, trắng xen tím"""
    b = d.b; k = b.k; a = np.linspace(0, 2 * np.pi, 41); q = .10 + xuong * np.exp(-(deg(np.degrees(a)) / 48) ** 2); C = b.surf(a, q, .004 * k); L_ = [z for z in d.L if z['nhom'] == 'thân']; n = nrm(C - b.C0); v = Vai(.26, .02, mau[0], None, mot=0, seed=seed); i = np.floor(v.x / .0058); v.band(((i * 7919 % 13) < 5) & 1, mau[1]); v.dark(np.exp(-((np.mod(v.x, .0058) - .0029) / .0008) ** 2) * 0 + (np.mod(v.x, .0058) < .0011), .55); g = np.linspace(.9 * np.pi, -.9 * np.pi, 5); r = day * k; o = np.linalg.norm(C - b.C0, axis=1); o = d.tach(np.broadcast_to(b.C0, C.shape), n, o, 'thân', .006 * k); o = nd.maximum_filter1d(o[:-1], 3, mode='wrap'); o = nd.gaussian_filter1d(o, .8, mode='wrap'); o = np.append(o, o[0]); C = b.C0 + n * o[:, None]; up = nrm(Z - n * n[:, 2:3]); P = np.array([C + n * (r * np.cos(x)) + up * (r * np.sin(x)) for x in g]); d.add('chuỗi hạt', P, b.near(C, 'thân')[None].repeat(5, 0), v, 0, 1 - np.abs(1 - 2 * np.linspace(0, 1, 41)), np.linspace(0, 1, 5)[:, None], close=True, out=b.C0)
def day_lung(d, mau, q, cao=.045, photo_=DA, zone=7, khoa=None, ease=.012, seed=121):
    """thắt lưng, dây buộc eo"""
    b = d.b; k = b.k; v = Vai(.42 * k, cao * k, mau, photo_, .2, .5, seed); v.seam(np.abs(v.y - .004), .35).seam(np.abs(v.h - .004 - v.y), .35)
    if khoa: r = np.maximum(np.abs(v.x) - .024, np.abs(v.y - v.h / 2) - .019); v.band((r < 0) & (r > -.007), khoa)
    v.done(); d.torso('thắt lưng', v, zone, q, q + cao * k / (b.zc - b.zh) if q < 2 else q + cao * k, ease * k, cols=28, rows=2, lip=.006, lipTop=.006, gap_=.016)
def ao_choang_len(d, mau, dai, vien=0xd8cfb8, photo_=LEN, zone=3, seed=131, that=None, ngan_tay=True):
    """tấm choàng len dày: luồn dưới nách phải, vắt qua vai trái, hai đầu cài ở vai. Marten 1970: vải duffils khổ một yard rưỡi, chừng hai yard mỗi người, xanh, đỏ, tím hay trắng"""
    b = d.b; k = b.k; v = Vai(.50 * k, (.52 + dai) * k, mau, photo_, .34, .7, seed); v.nep(.007, .14, .03).nep(.004, .05, .06); v.D += .008 * np.abs(np.cos(v.x * 22 + v.y * 5)) * sm((v.y - .1) / .3)
    for y, w_ in ((.030, .008), (.052, .003)): v.band(np.abs(v.h - y - v.y) < w_, vien)
    v.hem(.12, .05).done(1.1); up = lambda th: (lambda a: 1.02 - .99 * sm((np.cos((a - 78) * D2) + .55) / 1.30))(wrap(th)); d.torso('tấm choàng', v, zone, up, 2 + dai * k, lambda q, th: (.016 + .012 * sm((q - 1) / .8)) * k, cols=34, rows=14, drop=lambda th, dp: dp * .16 * (1 + .4 * np.cos(3 * th + 1)), lip=.05, lipTop=.03, skirt=b.zh + .0 * k, arm=.012 * k, gap_=.012)
    if ngan_tay:
        L1, L2 = d.armL; w = Vai(.26 * k, .34 * k, mau, photo_, .34, .7, seed + 1); w.nep(.006, .10, .03).band(np.abs(w.h - .030 - w.y) < .008, vien).hem(0, .02).done(); f = ong((0, .068), (.10, .078), (L1 / k, .086), (L1 / k + .1, .092)); J = b.J; d.limb('vạt trên vai trái', w, zone, lambda q: [J[f'uarm-{q}'], J[f'farm-{q}'], J[f'hand-{q}']], -.03 * k, L1 - .015 * k, f(k, .018), 'tay', 14, 9, ('uarm', 'farm', 'clav', 'hand'), .04, both=False)
def ong_chan(d, mau, z0=None, photo_='scuba_suede', zone=4, vien=None, seed=141, ro=.004, buoc=None, om=1.):
    """ống chân da hươu hay len: từ mắt cá lên bẹn, buộc dưới gối"""
    b = d.b; k = b.k; J = b.J; top = J['thigh-l'][2]; zk = J['calf-l'][2]; zf = J['foot-l'][2]; z0 = top - .02 * k if z0 is None else z0; H = zk - zf; v = Vai(.20 * k, z0 - zf + .03, mau, photo_, .3, .6, seed); v.nep(.006, .03, .04).nep(.004, .012, .06, sm((v.y - v.h + .16) / .1)); v.D += .006 * np.exp(-((v.x - v.w + .008) / .005) ** 2); v.seam(np.abs(v.w - .016 - v.x), .5)
    if vien: v.band(np.abs(v.w - .026 - v.x) < .003, vien)
    v.hem(.2, .1, False).done(1.1); g = curve((-1.2, .086), (-.5, .078), (0, .066), (.06, .062), (.12, .060), (.30, .066), (.55, .057), (.80, .046), (.93, .045), (1.05, .054)); d.leg('ống chân', v, zone, z0, zf - .012 * k, lambda t, r, a: np.maximum(r * om + .004 * k, (g((t - (top - zk)) / H) + ro) * k), rows=13, cols=12, lip=.012, lipTop=.01, sel=('thigh', 'calf', 'pelvis'))
    if buoc: w = Vai(.2 * k, .024 * k, buoc[0], LANH, .1, .5, seed + 2); w.band(np.mod(w.x, .018) < .007, buoc[1]).done(); d.leg('dây buộc gối', w, 0, zk - .045 * k, zk - .068 * k, lambda t, r, a: .0655 * k + 0 * r, rows=1, cols=12, lip=.006, lipTop=.006, sel=None)
def vat_kho(d, mau, dai=.30, zone=7, photo_=LEN, vien=None, seed=151):
    """vạt khố trước và sau, thả qua dây lưng"""
    b = d.b; k = b.k
    for i, c in enumerate((0, 180)): v = Vai(.22 * k, (dai + .06) * k, mau, photo_, .3, .6, seed + i); v.nep(.005, .10, .03); vien and v.band(np.abs(v.h - .022 - v.y) < .006, vien); v.hem(.1, .05).done(); d.torso('vạt khố', v, zone, 1.9, 2 + dai * k, .030 * k, cols=6, rows=7, span=(c - 32, c + 32), fold=False, drop=lambda th, dp: dp * .05, lip=.02, skirt=b.zh - .02 * k)
def vay_quan(d, mau, dai=.42, zone=4, photo_=LEN, vien=0xd8cfb8, seed=161):
    """váy quấn của phụ nữ Wampanoag: tấm vải quấn quanh hông, buộc dây, dài qua gối"""
    b = d.b; k = b.k; v = Vai(.55 * k, (dai + .14) * k, mau, photo_, .34, .6, seed); v.nep(.006, .15, .04).nep(.003, .04, .08); v.band(np.abs(v.h - .028 - v.y) < .008, vien).band(np.abs(v.h - .048 - v.y) < .0025, vien); v.hem(.15, .08).done(); d.torso('váy quấn', v, zone, 1.72, 2 + dai * k, .016 * k, cols=30, rows=10, drop=lambda th, dp: dp * .27 + .012 * np.exp(-((wrap(th) - 40) / 9) ** 2), lip=.04, lipTop=.02, skirt=b.zh - .03 * k)
def yem_da(d, mau=0x6b4a2e, dai=.36, rong=52, nguc=.72, photo_=DA, zone=7, seed=171):
    """tạp dề da của thợ: che ngực tới gối, dây quàng cổ và buộc eo"""
    b = d.b; k = b.k; h = (b.zc - b.zh + (1 - nguc) * .12 + dai) * k * 1.02; v = Vai(.46 * k, h, mau, photo_, .30, .7, seed); v.nep(.005, .10, .06).nep(.0025, .015, .10, np.exp(-((v.y - .36 * k) / .05) ** 2)); X = np.abs(v.x - v.w / 2); v.seam(np.minimum(v.x, v.w - v.x) - .006, .5).seam(np.abs(v.y - .006), .5); v.dark(np.clip(v.noise(.05, .05) - .6, 0, 1), .28).dark(sm((v.y - v.h * .55) / .3), .12); v.pocket(v.w * .5, .30 * k, .15 * k, .10 * k).hem(.1, .04).done(); e = eo(b); W_ = lambda q: 27 + (rong - 27) * sm((q - 1.15) / .5)
    rows, cols = 13, 12; a = np.linspace(-1, 1, cols + 1); q = np.linspace(nguc, 2 + dai * k, rows + 1)[:, None] + 0 * a; th = a * W_(q) * D2; P = b.surf(th, q, .014 * k, 0, lambda t, dp: dp * .10); o = np.where((q >= 1)[..., None], np.stack([0 * q, b.yc(np.clip(P[..., 2], b.zh, b.zc)), P[..., 2]], -1), b.C0); rr = np.linalg.norm(P - o, axis=-1); di = (P - o) / rr[..., None]; P = o + di * d.tach(o, di, rr, 'thân', .013 * k)[..., None]; W = b.near(P, 'thân'); w = sm((b.zh + .03 * k - P[..., 2]) / (.10 * k))[..., None]; W = W * (1 - w) + b.skirtW(P, b.zh + .06 * k) * w; d.add('tạp dề da', P, W, v, zone, (a + 1) / 2, np.linspace(0, 1, rows + 1)[:, None], nhom='thân', lip=.02, lipTop=.01, out=np.array([0, b.yc(b.zc), P[..., 2].mean()]))
    i = int(np.argmax(P[:, cols // 2, 2] < b.zh - .01 * k)); d.add('mặt trong tạp dề', P[i:] + np.array([0, .009 * k, 0]), W[i:], v, zone, (a + 1) / 2, np.linspace(i / rows, 1, rows + 1 - i)[:, None], flip=True, out=np.array([0, b.yc(b.zc), P[..., 2].mean()]))  # một mặt ở ngực, hai mặt chỉ từ bẹn xuống: hai tấm sát nhau thì bước rút lưới trộn lẫn, tạp dề rách nham nhở
    y = Vai(.42 * k, .022 * k, mau, photo_, .2, .4, seed + 1).done(); d.torso('dây tạp dề', y, zone, e - .02, e + .06, .020 * k, cols=26, rows=1, lip=.005, lipTop=.005, gap_=.011)
    for s_ in (1, -1): t = np.linspace(0, 1, 7)[:, None]; u = np.array([-1, 1]); th = (s_ * (24 + 52 * t + 60 * t ** 3 * 0) + u * 2.2 * (1 + 2 * t)) * D2; P = b.surf(th, nguc * (1 - t) ** .8 - .0 * t + .04, .018 * k); z = Vai(.02, .2, mau, photo_, .2, .4, seed + 2).done(); d.add('dây quàng', P, b.near(P, 'thân'), z, zone, (u + 1) / 2, t, sides=2, nhom='thân')
bo_do = lambda b, nam: (lambda d: (setattr(d, 'nam', nam), d)[1])(Do(b))
# ── từng người ──
def dan_chai(b, c):
    """dân chài cá tuyết: áo ngắn len xanh, quần lanh ống rộng, khăn cổ, mũ len đan"""
    d = bo_do(b, True); so_mi(d, 0xe4dbc6, ke=0x5b6f8a, day=False, co=None, tay_=False); tat(d, 0x6f6a62); quan(d, 0xb5a582, goi=False, photo_=BO, rong=.006, dirt=.35); khan_co(d, 0x3f5570, ca=0xd9cdb4, zone=0); ao_khoac(d, 0x3c4a5a, .06, ho=(9, 5, 9), cuc=0x9c8c63, n_cuc=8, xoe=.45); giay(d, 0x33271e, khoa=None); mu_len(d, 0x7d2b22); return d
def vo_nong_dan(b, c):
    """vợ nông dân: áo cánh, váy len sọc, tạp dề, khăn vai, mũ lanh"""
    d = bo_do(b, False); yem(d, 0x7a4a38, day=0xd8ccb2, vat=-.01); vay(d, 0x4d5f55, soc=0x8f9f86); tap_de(d, 0xe2dac6); khan_vai(d); tat(d, 0x8f3a30, z0=b.J['calf-l'][2] - .05); giay(d, 0x2a211b); mu_trum(d); return d
def nong_dan(b, c):
    """nông dân: sơ mi xắn tay, gi lê len nâu, quần da hươu túm gối, mũ phớt vành rộng"""
    d = bo_do(b, True); so_mi(d, 0xe6dcc6, xan=True, day=False, co='bẻ', q1=1.9); tat(d, 0x8b8474); quan(d, 0xa9824f, photo_='scuba_suede', dirt=.2, va=(.07, .40, 0x8c6a3f)); ao_khoac(d, 0x6a5136, .10, ho=(10, 4, 11), cuc=0xb0a07a, n_cuc=8, tay_=None, xoe=.35, name='gi lê'); giay(d, 0x2b211a, khoa=0x8c8676); mu_phot(d, 0x3a2f27, vanh=.085, cao=.060, nga=5, vong=.014); return d
def tho_thung(b, c):
    """thợ đóng thùng: sơ mi ca rô xắn tay, tạp dề da, quần len túm gối, mũ len xám"""
    d = bo_do(b, True); so_mi(d, 0xd9d2c0, ke=0x3d5473, xan=True, co='bẻ', q1=1.68); tat(d, 0xa49b88); quan(d, 0x4b4438, dirt=.2); yem_da(d); giay(d, 0x2a201a, khoa=0x8c8676); mu_len(d, 0x59615f, mep_=(36, 24, 6)); return d
def wampanoag_nam(b, c):
    """đàn ông Wampanoag: sơ mi lanh dài kiểu Anh, tấm choàng duffils xanh, ống chân da hươu, moccasinash, chuỗi hạt vỏ sò"""
    d = bo_do(b, True); ong_chan(d, 0xb08a5a, buoc=(0x7a2f28, 0xd9cfb8)); vat_kho(d, 0x7a2a26, .30); so_mi(d, 0xe7dfcc, q1=2.16, co=None); ao_choang_len(d, 0x33476b, .22); day_lung(d, 0x7a5532, 1.74); chuoi_hat(d); giay(d, 0xa57d4e, mem=True, photo_='scuba_suede', wide=1.02); toc_dai(d, 0x17120f, lung=.18, tran=33, day=.016); return d
def chu_tau(b, c):
    """chủ tàu buôn: áo dài tới gối tay lật to, gi lê dài, khăn cổ lanh trắng, mũ vành bẻ"""
    d = bo_do(b, True); so_mi(d, 0xefe9da, day=False, co='đứng', tay_=False); tat(d, 0xd8d0bf, dirt=.08); quan(d, 0x2f3a37, dirt=.04, cuc=0xb59c5c); ao_khoac(d, 0xa58a55, .30, ho=(5, 2, 9), cuc=0xc9b374, n_cuc=13, tay_=None, xoe=.16, name='gi lê dài', dirt=.03, tui=.52, zone=7); khan_co(d, 0xefe9da, day=.015, zone=6); ao_khoac(d, 0x6b2f2b, .48, ho=(16, 15, 19), cuc=0xc9b374, n_cuc=14, xoe=.22, tui=.60, dirt=.05, tay_=(.063, .055, .050)); co_tay(d, 'cổ tay lật', Vai(.20, .12, 0x6b2f2b, LEN, .3, .7, 15).buttons([.04, .08], 0xc9b374, .008, .10, False).done(), 3, .056, .080, .13, .035); giay(d, 0x1d1815, khoa=0xd0bd84, cao=.012); toc_dai(d, 0x3a2719, lung=.10, ben=.13, xoan=.004, day=.027); mu_phot(d, 0x1d1a19, vanh=.10, cao=.075, len_=lambda th: .80 * sm((.55 - np.cos(3 * th * D2)) / 1.3), dai=0x12100f, vien=0xb59c5c, nga=4); return d
def tho_may_buom(b, c):
    """chị thợ may buồm: áo cánh xanh, váy nâu, tạp dề ca rô, khăn vai, mũ lanh"""
    d = bo_do(b, False); yem(d, 0x3d5168, day=None, vat=.05, seed=52); vay(d, 0x6d4a30, seed=62); tap_de(d, 0xd9d3c2, ke=0x3f5d84, seed=73); khan_vai(d, 0xd9c9a4, ca=0x9a4a34, seed=83); tat(d, 0x8d8575, z0=b.J['calf-l'][2] - .05); giay(d, 0x2a211b); mu_trum(d, 0xe9e1cf, bong=.024, seed=93); return d
def wampanoag_nu(b, c):
    """phụ nữ Wampanoag: áo lót lanh, váy len đỏ quấn, tấm choàng duffils tím, ống chân da hươu ngắn, moccasinash, chuỗi hạt"""
    d = bo_do(b, False); ong_chan(d, 0x9c7a50, z0=b.J['calf-l'][2] + .11 * b.k, buoc=(0x3a4a5c, 0xd9cfb8)); so_mi(d, 0xe7dfcc, q1=2.02, co=None, xe=False); vay_quan(d, 0x7d2c28, .42); ao_choang_len(d, 0x5d4468, .30, seed=133); day_lung(d, 0xb9a27a, 1.70, cao=.05, photo_=LANH); chuoi_hat(d, xuong=.42); giay(d, 0xa57d4e, mem=True, photo_='scuba_suede', wide=1.02); toc_dai(d, 0x17120f, lung=.24, ben=.16, tran=36, mo=50, day=.018, seed=103); return d
def ban_ca(b, c):
    """bà bán cá: áo cánh vàng nghệ, váy len xám vén, váy lót đỏ, tạp dề lanh, mũ rơm trên mũ lanh"""
    d = bo_do(b, False); yem(d, 0x9a7436, day=0x3a2a1c, vat=.05, seed=54); vay(d, 0x7d3a30, gau=.065, seed=63, cols=26, vien=[(.10, .008, 0x4a221d)]); vay(d, 0x5d666b, gau=.26, phong=.064, xoe=.30, seed=64, name='váy vén', ly=11, dirt=.05); tap_de(d, 0xcfc3a6, dai=.42, phong=.070, xoe=.30, seed=74, dirt=.4); khan_vai(d, 0xe9e2d2, seed=84); tat(d, 0x5a5f66, z0=b.J['calf-l'][2] - .05); giay(d, 0x2a211b, khoa=None); mu_trum(d, 0xece6d8, bong=.008, seed=94, tran=50); giu = d.toc, d.so; mu_phot(d, 0xc6a467, vanh=.12, cao=.05, dai=0x40586b, nga=4, vong=.01, chop=.86, p0=33); d.toc, d.so = giu; return d
def lao_tau(b, c):
    """ông lái tàu già: áo khoác dài sờn, gi lê, quần ống rộng, mũ phớt cũ"""
    d = bo_do(b, True); so_mi(d, 0xe0d7c2, day=False, co=None, tay_=False); tat(d, 0x5e5a53); quan(d, 0xa39470, goi=False, photo_=BO, rong=.004, dirt=.3); ao_khoac(d, 0x7b6a4a, .10, ho=(7, 3, 9), cuc=0x9c8c63, n_cuc=8, tay_=None, xoe=.3, name='gi lê'); khan_co(d, 0x7d3a30, ca=0xcfc6b0, zone=0); ao_khoac(d, 0x40413a, .34, ho=(17, 16, 21), cuc=0x8a7a55, n_cuc=10, xoe=.26, tui=.58, dirt=.2, tay_=(.062, .054, .046)); giay(d, 0x2b221b, khoa=None); mu_phot(d, 0x4b3f33, vanh=.085, cao=.080, len_=lambda th: sm((np.cos((th - 180) * D2) - .2) / .5) * .5, nga=3); return d
def ba_do(b, c):
    """bà đỡ: áo và váy len tím than, khăn choàng len đỏ, tạp dề trắng, mũ lanh"""
    d = bo_do(b, False); yem(d, 0x3b3a48, day=None, vat=.05, tay_='dài', seed=55); vay(d, 0x3b3a48, seed=65); tap_de(d, 0xe6dfcd, seed=75); khan_vai(d, 0x8c2f2a, photo_=LEN, truoc=1.30, vai_=.62, sau=1.45, day=.012, seed=85); tat(d, 0x6d6a64, z0=b.J['calf-l'][2] - .05); giay(d, 0x2a211b, khoa=None); toc_dinh(d, 0x77736e, 25, seed=106, ep=5); mu_trum(d, seed=96, bong=.018, tran=42); return d
def be_trai(b, c):
    """bé trai: sơ mi, gi lê xanh rêu, quần túm gối, mũ phớt nhỏ"""
    d = bo_do(b, True); so_mi(d, 0xe6dcc6, day=False, co='bẻ', q1=2.0); tat(d, 0x9a917f); quan(d, 0x6f5a40, dirt=.25, va=(.07, .30, 0x56462f)); ao_khoac(d, 0x55603f, .07, ho=(8, 4, 9), cuc=0xb0a07a, n_cuc=7, tay_=None, xoe=.4, name='gi lê'); giay(d, 0x2f251d, khoa=None); mu_phot(d, 0x5a4a38, vanh=.075, cao=.075, nga=8, vong=.012); return d
def be_trai_2(b, c):
    """bé trai phụ việc ở bến: sơ mi ca rô xắn tay, quần lanh ống rộng, mũ len"""
    d = bo_do(b, True); so_mi(d, 0xdcd5c4, ke=0x6b4a3a, xan=True, co='bẻ', q1=1.68); tat(d, 0x7c766a); quan(d, 0xa8976f, goi=False, photo_=BO, rong=.004, dirt=.3); khan_co(d, 0x3f5b7a, duoi=True, day=.014, zone=0); giay(d, 0x33271e, khoa=None); mu_len(d, 0x35506b, mep_=(38, 26, 8)); return d
def be_gai(b, c):
    """bé gái: áo váy len xanh, tạp dề lanh, khăn vai nhỏ, mũ lanh"""
    d = bo_do(b, False); yem(d, 0x55748a, day=None, vat=-.01, seed=56); vay(d, 0x55748a, gau=.09, seed=66, phong=.045); tap_de(d, 0xe8e1cf, dai=.42, seed=76, phong=.045); khan_vai(d, seed=86, truoc=.95); tat(d, 0xb9b2a4, z0=b.J['calf-l'][2] - .02); giay(d, 0x33271e, khoa=None); mu_trum(d, seed=98); return d
def wampanoag_be(b, c):
    """bé gái Wampanoag: áo lót lanh, váy len xanh quấn, dây lưng dệt, ống chân ngắn, moccasinash, tóc xoã"""
    d = bo_do(b, False); ong_chan(d, 0xb08a5a, z0=b.J['calf-l'][2] + .05 * b.k, ro=-.010, om=.78, buoc=(0x3a4a5c, 0xd9cfb8)); so_mi(d, 0xe7dfcc, q1=2.02, co=None, xe=False); vay_quan(d, 0x35507a, .36, seed=163); day_lung(d, 0x8c3a2c, 1.70, cao=.045, photo_=LANH); chuoi_hat(d, xuong=.30, day=.0055); giay(d, 0xa57d4e, mem=True, photo_='scuba_suede', wide=1.02); toc_dai(d, 0x17120f, lung=.16, tran=38, seed=105); return d
