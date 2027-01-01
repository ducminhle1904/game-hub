# May đồ từng thời bằng cách ghép mảnh của nhiều nhân vật cùng thân rồi cắt, nắn. Chạy trong nguoi.py. Z lên, mặt trước -Y, mét.
J = lambda Bn, k: Bn[BONES.index(k), :3, 3]
def breeches(V, T, W, zone, M, Bn, s):
    """quần thụng thành quần túm gối: dưới gối bóp sát bắp chân làm tất trắng, vạt áo xoè nhẹ"""
    V = V.copy(); leg = np.unique(T[zone == 4]); kz = J(Bn, 'calf-l')[2] - .015
    for sg, q in ((1, 'l'), (-1, 'r')):
        i = leg[V[leg, 0] * sg > 0]; a, b = J(Bn, 'calf-' + q), J(Bn, 'foot-' + q); t = np.clip((a[2] - V[i, 2]) / (a[2] - b[2]), 0, 1.15)[:, None]; ax = a + (b - a) * t; ax[:, 1] += .012; k = np.clip((kz + .05 - V[i, 2]) / .07, 0, 1); k = k * k * (3 - 2 * k); calf = .60 + .10 * np.exp(-((t[:, 0] - .25) / .22) ** 2) - .06 * t[:, 0]; f = (1 - k * (1 - calf))[:, None]; V[i, :2] = ax[:, :2] + (V[i, :2] - ax[:, :2]) * f; lo = np.clip((V[i, 2].min() + .05 - V[i, 2]) / .05, 0, 1); V[i, 2] -= .055 * lo  # tất luồn vào giày
    zone = np.where((zone == 4) & (V[T].mean(1)[:, 2] < kz + .012), 6, zone); coat = np.unique(T[zone == 3]); wz = J(Bn, 'spine')[2]; k = np.clip((wz - V[coat, 2]) / (wz - .54), 0, 1); V[coat, 0] *= 1 + .10 * k; V[coat, 1] = V[coat, 1] * (1 + .16 * k) + .012 * k; return V, zone
def placket(V, Bn, s): z = V[:, 2]; w = np.interp(z, [.50, .80, 1.0, 1.22, 1.42, 1.52], [.105, .072, .046, .052, .062, .03]); return np.where(V[:, 1] < -.03, w - np.abs(V[:, 0]), -.05)
skirt_line = lambda V, Bn, s: J(Bn, 'spine')[2] - .09 - V[:, 2]
HEAD_ONLY = [(B, 0, 0, 1, 1, None)]
WHO.update({
 'future': dict(src='Female_Adult_14', fam='f', grow=SIM, k=1.63 / 1.739, hair=.012, bob=True, fold=.35, zones=HANDF + [(B, .13, 0, .32, .28, 5), (B, .68, 0, .87, .28, 5), (B, 0, .57, .31, 1, 4), (B, .69, .57, 1, 1, 4), (B, .45, .42, .55, .54, 6), (B, .37, .955, .42, 1, 7), (B, .43, .7, .6, 1, 7), (B, .31, .49, .345, .99, 7), (B, .63, .5, .69, .66, 7), (B, .63, .8, .69, .92, 7), (B, .58, .8, .66, .9, 7), (B, 0, 0, 1, 1, 3), (H, .6, .8, 1, 1, 2)]),
 'settler': dict(src='Male_Adult_08', fam='m', grow=SIM, lock=(.13, .11, 20), k=1.75 / 1.806, hair=.005, fold=.45, pre=breeches, slit=[(placket, 3, 7)], parts=[('Male_Adult_08', HAND + HEAD_ONLY), ('Male_Adult_15', [(B, 0, .84, .24, 1, None), (B, .77, .84, 1, 1, None), (B, .2, .7, .4, 1, None), (B, .6, .7, .8, 1, None), (B, 0, 0, .31, .42, 4), (B, .69, 0, 1, .42, 4), (B, 0, 0, 1, 1, 3), (H, 0, 0, 1, 1, None)]), ('Male_Adult_03', [(B, .2, .72, .4, 1, 5), (B, .6, .72, .8, 1, 5), (B, 0, 0, 1, 1, None), (H, 0, 0, 1, 1, None)])]),
 'goodwife': dict(src='Female_Adult_13', fam='f', grow=SIM, k=1.63 / 1.739, hair=.004, fold=.45, slit=[(lambda V, Bn, s: V[:, 2] - (1.175 + np.abs(V[:, 0]) * .95), 3, 6)], parts=[('Female_Adult_01', HANDF + [(B, .13, 0, .32, .27, 5), (B, .69, 0, .86, .27, 5), (B, .03, .3, .22, .47, 1), (B, .78, .3, .97, .47, 1), (B, .3, .76, .7, 1, None), (B, 0, .58, .31, 1, None), (B, .69, .58, 1, 1, None), (B, .46, .45, .54, .54, 1), (B, 0, 0, 1, 1, 3), (H, .5, .7, 1, 1, None)])]),
})
