"""Đặt các kho cạnh nhau: mọi cửa quy về 2,1 m, mọi người về 1,7 m, cùng nắng, cùng nền. Mỗi ô nền 1 m."""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from stage import *
from PIL import Image, ImageDraw, ImageFont
P=lambda n: str(A/f'raw/pp/{n}.glb')
F=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',15)
def ped(name,H=1.7,clip=None,t=.3):
    r=model(name); m=model(name,clip,t); return m.at(k=H/(r.v[:,2].max()))
def floor(x0,x1,y0,y1,c=0xb9c0b0,d=0xaab2a2):
    v=[];t=[];col=[]
    for x in range(x0,x1):
        for y in range(y0,y1):
            n=len(v); v+=[(x,y,0),(x+1,y,0),(x+1,y+1,0),(x,y+1,0)]; t+=[(n,n+1,n+2),(n,n+2,n+3)]; k=lin(c if (x+y)%2 else d); col+=[[k]*3]*2
    return M(v,t,col)
def shot(path,items,w=1800,h=620,eye=None,at=None,fov=22,labels=()):
    reset(); light(MOODS['day']); to_bpy(join(items)); c=camera(eye,at,fov); shoot(path,MOODS['day'],w,h,samples=24,haze=False,bloom=0,vig=.1)
    from bpy_extras.object_utils import world_to_camera_view as wv
    im=Image.open(path); d=ImageDraw.Draw(im)
    for (x,y,z),s in labels:
        q=wv(bpy.context.scene,c,Vector((x,y,z))); a,b=q.x*w,(1-q.y)*h; L=d.textlength(s,font=F); d.rectangle((a-L/2-3,b-2,a+L/2+3,b+18),fill=(20,24,30)); d.text((a-L/2,b),s,font=F,fill=(255,255,255))
    im.save(path)
H=[('Kenney Suburban ×8',model('city-kit-suburban/building-type-a').at(k=8)),
   ('Kenney Commercial ×8',model('city-kit-commercial/building-d').at(k=8)),
   ('KayKit City ×4,5',model('kaykit_city_builder_bits/Assets/gltf/building_A_withoutBase').at(k=4.5)),
   ('KayKit Medieval ×7,7',model('blue/building_home_A_blue').at(k=7.7)),
   ('Quaternius Fantasy ×3,2',model(P('qFHouse1')).at(k=3.2)),
   ('Quaternius Village ×6',model(P('qHouse2')).at(k=6.2)),
   ('KayKit Space ×5,2',model('basemodule_A').at(k=5.2)),
   ('Quaternius Space ×1',model('ultimate-space-kit/Environment/GLTF/House_Single').at(k=1.0))]
C=[('Kenney Mini',ped('mini-characters/character-female-a',clip='walk')),('Kenney Mini',ped('mini-characters/character-worker',clip='idle')),('Kenney Mini',ped('mini-characters/character-male-d',clip='walk',t=.7)),
   ('Kenney Blocky',ped('blocky-characters/character-c',clip='walk')),('KayKit',ped('Characters/gltf/Rogue',clip='Walking_A')),('KayKit',ped('Characters/gltf/Mage',clip='Idle')),
   ('Quaternius',ped(P('qMan'),clip='HumanArmature|Man_Walk')),('Quaternius',ped(P('qWomanDress')))]
items=[floor(-46,46,-14,12)]; lab=[]; x=-38
for n,m in H:
    s=m.size(); x+=s[0]/2; items.append(m.at(x=x,y=2)); lab.append(((x,-3.6 if s[1]<9 else -5,0),n+f' · {len(m.t)}t')); 
    items.append(ped('mini-characters/character-male-a',clip='idle').at(x=x+s[0]/2-.2,y=-3.2)); x+=s[0]/2+2.6
print('rộng',x)
shot(str(A/'shots/lineup-houses.png'),items,eye=(-3,-62,24),at=(-3,0,3.2),fov=17.5,labels=lab,w=2000,h=560)
# người trước một cửa 2,1 × 0,95 m
def bx(sz,at,c):
    x,y,z=[q/2 for q in sz]; v=np.array([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)])+at
    q=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]; t=[u for a in q for u in ((a[0],a[1],a[2]),(a[0],a[2],a[3]))]; return M(v,t,np.broadcast_to(lin(c),(12,3,3)))
items=[floor(-9,9,-3,3)]; lab=[]
items+=[bx((17.4,.2,3),(0,1.1,1.5),0xe4dccb)]
for i,(n,m) in enumerate(C):
    x=-7.4+i*2.1; items+=[bx((.95,.1,2.1),(x,.98,1.05),0x7a4d33),bx((1.15,.06,2.22),(x,1.0,1.11),0x4c3a32),m.at(x=x,y=.1)]; lab.append(((x,-.75,0),n+f' · {len(m.t)}t'))
shot(str(A/'shots/lineup-people.png'),items,eye=(0,-17,3.6),at=(0,0,1.25),fov=15,labels=lab,w=1900,h=460)
