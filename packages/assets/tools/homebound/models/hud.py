"""Vật của giao diện, vừa hộp 0,3 m (khay rộng 0,8), mặt nhìn +Z."""
import math, sys
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[2] / 'dungeon' / 'models')]
from haiau_lib import *

GOLD = 0xf2bc45


def dial():
    o = [disc(0, 0.15, 0, 0.135, 0.03, NAVY, 20), ring(0, 0.15, 0.015, 0.135, 0.015, ORANGE, 20, 4, 'z'), disc(0, 0.15, 0.022, 0.015, 0.02, STEEL, 6),
         disc(0, 0.245, 0.02, 0.025, 0.016, GOLD, 8)]
    for i in range(8):
        a = math.pi / 4 * i
        o.append(B(math.cos(a) * 0.036, 0.245 + math.sin(a) * 0.036, 0.022, 0.008, 0.008, 0.008, GOLD))
    # trăng lưỡi liềm
    pts = [(math.cos(a) * 0.032, 0.058 + math.sin(a) * 0.032, 0.024) for a in (math.radians(60 + 40 * i) for i in range(7))]
    pts += [(math.cos(a) * 0.022 + 0.012, 0.058 + math.sin(a) * 0.027, 0.024) for a in (math.radians(260 - 32 * i) for i in range(6))]
    o.append(M(pts, [tuple(range(len(pts)))], 0xe8eefc, shade=(1, 1)))
    return o


def dialHand():
    return [M([(-0.012, 0.15, 0.036), (0.012, 0.15, 0.036), (0, 0.235, 0.036)], [(0, 1, 2)], WHITE, shade=(1, 1)), disc(0, 0.15, 0.036, 0.018, 0.012, ORANGE, 8)]


def ball_():
    o = [L(0, 0, 0, [(0.13, 0), (0.125, 0.035), (0.085, 0.06), (0.095, 0.08)], 16, METAL), ring(0, 0.035, 0, 0.128, 0.01, ORANGE, 16, 4)]
    o.append(T([(math.cos(a) * 0.122, 0.17 + math.sin(a) * 0.122, 0) for a in (math.radians(-55 + 29 * i) for i in range(11))], 0.009, ORANGE, 4))
    o.append(cyl(0, 0.29, 0, 0.02, 0.01, 8, GOLD))
    return o


def ballGlass():
    return [ball(0, 0.175, 0, 0.11, 0xbfe6f2, 16, 9)]


def tray():
    o = [B(0, 0.02, 0, 0.8, 0.04, 0.24, NAVY, 0.015), B(0, 0.04, 0.115, 0.8, 0.05, 0.02, ORANGE, 0.008), B(0, 0.04, -0.115, 0.8, 0.05, 0.02, ORANGE, 0.008)]
    for i in range(5):
        o.append(B(-0.39 + i * 0.195, 0.045, 0, 0.02, 0.05, 0.22, CREAM, 0.006))
    return o


def medal():
    star = [(math.sin(math.pi / 5 * i) * (0.07 if i % 2 == 0 else 0.031), 0.115 + math.cos(math.pi / 5 * i) * (0.07 if i % 2 == 0 else 0.031), 0.0145) for i in range(10)]
    o = [disc(0, 0.115, 0, 0.115, 0.028, GOLD, 24), ring(0, 0.115, 0.016, 0.1, 0.01, ORANGE, 24, 4, 'z'), M(star, [tuple(reversed(range(10)))], WHITE, shade=(1, 1))]
    for s in (-1, 1):
        o.append(M([(s * 0.01, 0.21, -0.005), (s * 0.075, 0.2, -0.005), (s * 0.11, 0.3, -0.005), (s * 0.045, 0.3, -0.005)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], NAVY_L))
    return o


def build():
    return {'dial': dial(), 'dialHand': dialHand(), 'ball': ball_(), 'ballGlass': ballGlass(), 'tray': tray(), 'medal': medal()}
