"""Dò cao cửa: chụp mặt đứng từng model, có lưới 0,1 đơn vị gốc, để đọc cửa bằng mắt."""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from stage import *
from PIL import Image, ImageDraw
L=[('city-kit-suburban/building-type-a',.1),('city-kit-commercial/building-a',.1),('city-kit-industrial/building-h',.1),('fantasy-town-kit/wall-door',.1),
   ('City-Builder-Bits-1.0/addons/kaykit_city_builder_bits/Assets/gltf/building_A_withoutBase',.1),('blue/building_home_A_blue',.1),('blue/building_tavern_blue',.1),('kaykit_restaurant_bits/Assets/gltf/wall_doorway',.5),('basemodule_A',.1),('mini-characters/character-male-a',.1),('car-kit/ambulance',.5),('Characters/gltf/Rogue',.5)]
reset(); W=300; out=Image.new('RGB',(W*4,W*3))
import itertools
objs=[]
x=0
light(MOODS['day'])
for n,step in L:
    p=find(n); m=model(p)
    if 'wall-door' in n: m=m.at(yaw=-math.pi/2)
    s=max(m.size()[0],m.size()[2]); objs.append((n,step,m,s)); to_bpy(m.at(x=x*40)); x+=1
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=8; sc.render.resolution_x=sc.render.resolution_y=W; sc.view_settings.view_transform='Standard'
c=camera((0,-50,1),(0,0,1),ortho=2)
for i,(n,step,m,s) in enumerate(objs):
    k=s*1.1; c.location=(i*40,-50,k/2-.03*s); c.rotation_euler=(math.pi/2,0,0); c.data.ortho_scale=k
    sc.render.filepath='/tmp/_s.png'
    with quiet(): bpy.ops.render.render(write_still=True)
    im=Image.open('/tmp/_s.png').convert('RGB'); d=ImageDraw.Draw(im); z=0
    while z<k: y=W-(z+.03*s)/k*W; d.line((0,y,W,y),fill=(255,0,0) if round(z/step)%5==0 else (255,170,170)); z+=step
    d.text((4,4),f"{n.split('/')[-1]} o={step}",fill=(0,0,0)); out.paste(im,(i%4*W,i//4*W))
out.save(A/'shots/_doors.png')
