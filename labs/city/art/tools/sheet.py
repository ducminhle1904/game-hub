"""Ảnh thẻ nhiều model: sheet.py <ra.png> <cột> <góc quay độ> tên[@bước lưới] ...; đỏ mỗi 5 vạch."""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from stage import *
from PIL import Image, ImageDraw
def sheet(out, names, cols=6, yaw=35, pitch=22, W=260, samples=8, grid=False, get=None, label=True):
    reset(); light(MOODS['day']); ms=[]
    for i,n in enumerate(names):
        n,_,st=n.partition('@'); m=(get or (lambda q: model(q if q.startswith('/') else find(q))))(n); ms.append((n,float(st or 0),m)); to_bpy(m.at(x=i*2000))
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=samples; s.cycles.max_bounces=1; s.render.resolution_x=s.render.resolution_y=W; s.view_settings.view_transform='Standard'; s.cycles.use_denoising=True; s.render.use_persistent_data=True; s.render.threads_mode='FIXED'; s.render.threads=7
    c=camera((0,-50,0),(0,0,0),ortho=1); S=Image.new('RGB',(W*cols,W*-(-len(ms)//cols)))
    a,b=math.radians(yaw),math.radians(pitch); d=Vector((math.sin(a)*math.cos(b),-math.cos(a)*math.cos(b),math.sin(b)))
    for i,(n,st,m) in enumerate(ms):
        lo,hi=m.v.min(0),m.v.max(0); mid=Vector((lo+hi)/2)+Vector((i*2000,0,0)); r=float(np.linalg.norm(hi-lo))/2
        c.location=mid+d*r*3; c.rotation_euler=d.to_track_quat('Z','Y').to_euler(); c.data.ortho_scale=r*2; c.data.clip_start=r*.1; c.data.clip_end=r*8
        s.render.filepath='/tmp/_sheet.png'
        with quiet(): bpy.ops.render.render(write_still=True)
        im=Image.open('/tmp/_sheet.png').convert('RGB'); q=ImageDraw.Draw(im)
        if st:
            z=0
            while z<=hi[2]:
                y=W/2-(z-mid.z)*math.cos(b)/(2*r)*W; q.line((0,y,W,y),fill=(255,0,0) if round(z/st)%5==0 else (255,170,170)); z+=st
        if label: q.text((3,3),n.split('/')[-1].replace('.glb','')[:34],fill=(0,0,0)); q.text((3,W-13),f"{hi[0]-lo[0]:.2f}x{hi[1]-lo[1]:.2f}x{hi[2]-lo[2]:.2f} {len(m.t)}t",fill=(40,40,40))
        S.paste(im,(i%cols*W,i//cols*W))
    S.save(out); print(out)
if __name__=='__main__':
    sheet(sys.argv[1], sys.argv[4:], int(sys.argv[2]), float(sys.argv[3]), 0 if any('@' in a for a in sys.argv[4:]) else 22)
