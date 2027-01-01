"""Ảnh dán đầu và thân của nhiều người trên một tấm. tam-bo.py <ra.png> <tên...>"""
from PIL import Image, ImageDraw
import glob, sys
R='/private/tmp/city/art/nguoi/raw/rocketbox'; W=320; L=sys.argv[2:]; S=Image.new('RGB',(W*6,(W*2+14)*-(-len(L)//6)),(255,0,255)); d=ImageDraw.Draw(S)
for i,n in enumerate(L):
    x,y=i%6*W,i//6*(W*2+14)
    for j,p in enumerate(('head','body')): S.paste(Image.open(sorted(glob.glob(f'{R}/{n}/*{p}_color*.tga'))[0]).convert('RGB').resize((W,W)),(x,y+14+j*W))
    d.text((x+2,y+1),n,fill='white')
S.save(sys.argv[1])
