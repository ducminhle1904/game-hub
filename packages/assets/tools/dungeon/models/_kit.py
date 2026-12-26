"""Đồ nghề riêng của trại: đặt tên object (để khai ON) và khối đùn từ một đa giác."""
from _lib import mesh, move

STONE, STONE_D, STONE_L = 0x8d8a9e, 0x6c687f, 0xaaa6b8
WOOD, WOOD_D, IRON, GOLD, BONE, DARK = 0xa56a3c, 0x74472f, 0x4a4356, 0xf2bc45, 0xf0e3c4, 0x1d1626


def named(name, o):
    o.name = name
    return o


def prism(pts, depth, color, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, **kw):
    """Đa giác [(x, z)] ngược chiều kim đồng hồ khi nhìn từ trước, đùn theo Y."""
    n = len(pts)
    v = [(x, -depth / 2, z) for x, z in pts] + [(x, depth / 2, z) for x, z in pts]
    f = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    f += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    return mesh(move(v, at, rot), f, color, bevel=bevel, **kw)
