"""Mặt người Kenney cũ: kn.py <ra.png>"""
import sys
sys.argv, ARG = sys.argv[:1], sys.argv[1:]
from canh import *
from people import person
reset(); mo = dict(MOODS['day'], dir=(.55, -.8, .8)); light(mo); floor(); to_bpy(person('modern', '', 34, 50, 'idle', 0, base='character-male-a', top=0x2f4a70, low=0x6f8fb0).at(0, 0, 0, math.radians(22))); camera((0, -4.4, 1.16), (0, 0, 1.02), 13); shoot(ARG[0], mo, 300, 360, 16)
