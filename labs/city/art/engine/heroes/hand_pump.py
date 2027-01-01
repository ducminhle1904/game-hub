"""Bơm tay ở ngã tư: bơm gang cổ ngỗng trên bệ đá, máng nước trước vòi. Cần bơm là prop riêng `handPumpArm` cùng gốc, game quay quanh PIVOT.

Mẫu thật: bơm làng bằng gang của Anh giữa thế kỷ 19 (thân 1,5 tới 1,9 m, cần cong đuôi bò gần 1 m). Người trong game cao 1,5 m, nên thân 1,67 m, đuôi cần nâng tới 1,8 m.
Khối lớn: thân bơm đứng, cần dài chìa ra sau, máng đá nằm ngang. Khối vừa: bệ, đầu bơm loe, vòi. Cụm nhỏ: đai đồng, tay gỗ, xô.
Lý do của từng chi tiết: đầu loe là buồng nước; chạc sau lưng là gối đỡ cần; ty nối đầu ngắn của cần xuống lòng thân; miệng vòi nằm trên mặt nước chứ không trên thành máng; máng hứng nước thừa cho ngựa uống.
Dấu vết người dùng: chỉ một, chiếc xô gỗ để quên trên bệ.
"""
import math
from _lib import box, lathe, tube

GROUND = 0.0
BASE_R, BASE_H = 0.66, 0.16
BODY_R, HEAD_Z, TOP_Z = 0.135, 1.30, 1.56          # thân, đáy đầu loe, vai trên cùng
PIVOT = (0.0, 0.30, 1.52)                            # gối đỡ cần: game quay `handPumpArm` quanh trục X ở đây, 0 tới -0,75 rad
SPOUT_Z = 1.02
TROUGH = (0.98, 0.46, 0.40)                          # máng: rộng, sâu, cao
TROUGH_Y = -0.86                                     # thành sau chạm mép bệ
IRON, BRASS, STONE, STONE2, WOOD, HOOP, WATER = 0x4f7f6c, 0xdba544, 0xb8ad9e, 0x9f958a, 0xa9713f, 0x5d6672, 0x63b2d6

ON = {
    'base': ['ground'], 'body': ['base'], 'cap': ['body'], 'belt': ['body'], 'spout': ['body'], 'fork': ['body'],
    'trough': ['ground', 'base'], 'water': ['trough'], 'bucket': ['base'], 'hoop': ['bucket'], 'bail': ['bucket'],
    'arm': ['pin'], 'grip': ['arm'], 'rod': ['arm'],   # khác prop thì lệnh soi không đo được: chốt nằm trong chạc, ty nằm trong nắp, xem ảnh
}


def named(name, o):
    o.name = name
    return o


def build():
    o = [
        named('base', lathe([(BASE_R, GROUND), (BASE_R, BASE_H - 0.05), (BASE_R - 0.05, BASE_H)], 10, STONE, phase=0.5, angle=30)),
        named('body', lathe([(0.27, BASE_H), (0.27, BASE_H + 0.06), (BODY_R + 0.02, BASE_H + 0.17), (BODY_R, 0.5), (BODY_R - 0.01, HEAD_Z - 0.08), (0.175, HEAD_Z), (0.165, TOP_Z - 0.04), (0.185, TOP_Z - 0.03), (0.185, TOP_Z)], 12, IRON, angle=40)),
        named('cap', lathe([(0.17, TOP_Z - 0.01), (0.115, TOP_Z + 0.06), (0.05, TOP_Z + 0.11)], 12, IRON, angle=50)),
        named('belt', lathe([(0.12, 0.73), (0.165, 0.76), (0.165, 0.80), (0.12, 0.83)], 12, BRASS, top=False, angle=30)),
        named('spout', tube([(0, -0.10, SPOUT_Z), (0, -0.46, SPOUT_Z + 0.05), (0, -0.71, SPOUT_Z), (0, -0.81, SPOUT_Z - 0.16)], 0.068, 7, IRON)),
        named('fork', box((0.15, 0.24, 0.2), (0, PIVOT[1] - 0.06, PIVOT[2] - 0.13), IRON, bevel=0.03)),
    ]
    # máng đá: bốn thành quanh mặt nước, thành trước thấp hơn vì ngựa cúi uống
    w, d, h = TROUGH
    t = 0.09
    v = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0),
         (-w / 2, -d / 2, h), (w / 2, -d / 2, h), (w / 2, d / 2, h), (-w / 2, d / 2, h),
         (-w / 2 + t, -d / 2 + t, h), (w / 2 - t, -d / 2 + t, h), (w / 2 - t, d / 2 - t, h), (-w / 2 + t, d / 2 - t, h),
         (-w / 2 + t, -d / 2 + t, h - 0.1), (w / 2 - t, -d / 2 + t, h - 0.1), (w / 2 - t, d / 2 - t, h - 0.1), (-w / 2 + t, d / 2 - t, h - 0.1)]
    f = [(3, 2, 1, 0)] + [(i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4) for i in range(4)]
    f += [(i + 4, (i + 1) % 4 + 4, (i + 1) % 4 + 8, i + 8) for i in range(4)] + [(i + 8, (i + 1) % 4 + 8, (i + 1) % 4 + 12, i + 12) for i in range(4)]
    from _lib import mesh
    o.append(named('trough', mesh([(x, y + TROUGH_Y, z) for x, y, z in v], f, STONE2, bevel=0.025)))
    o.append(named('water', mesh([(x, y + TROUGH_Y, z) for x, y, z in v[12:]], [(0, 1, 2, 3)], WATER, shade=(1.0, 1.0))))
    # xô gỗ để quên
    bx, by, bz = 0.42, -0.14, BASE_H
    o.append(named('bucket', lathe([(0.12, 0), (0.155, 0.27), (0.125, 0.27), (0.115, 0.2)], 10, WOOD, at=(bx, by, bz), angle=35)))
    o.append(named('hoop', lathe([(0.13, 0.13), (0.152, 0.145), (0.158, 0.185), (0.135, 0.2)], 10, HOOP, at=(bx, by, bz), top=False)))
    o.append(named('bail', tube([(bx - 0.14, by, bz + 0.25), (bx - 0.1, by - 0.07, bz + 0.37), (bx + 0.1, by - 0.07, bz + 0.37), (bx + 0.14, by, bz + 0.25)], 0.016, 4, HOOP)))
    # cần bơm: đuôi cong xuống sau lưng, tay gỗ, đầu ngắn kéo ty
    x, y, z = PIVOT
    arm = [
        named('pin', tube([(-0.11, y, z), (0.11, y, z)], 0.045, 6, BRASS)),
        named('arm', tube([(0, 0.0, z + 0.25), (0, y - 0.12, z + 0.16), (0, y, z), (0, y + 0.34, z - 0.12), (0, y + 0.62, z - 0.36), (0, y + 0.78, z - 0.68)], 0.05, 6, IRON)),
        named('grip', tube([(0, y + 0.775, z - 0.66), (0, y + 0.84, z - 0.93)], 0.066, 7, WOOD)),
        named('rod', tube([(0, 0.0, TOP_Z + 0.02), (0, 0.0, z + 0.27)], 0.026, 5, BRASS)),
    ]
    return {'handPump': o, 'handPumpArm': arm}
