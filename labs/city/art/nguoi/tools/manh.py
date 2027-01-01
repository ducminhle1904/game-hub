import numpy as np, sys
from PIL import Image, ImageDraw
import glob
R='/private/tmp/city/art/nguoi/raw/rocketbox'; TT='/private/tmp/city/art/nguoi/tmp'
def islands(d):
    T,uv=d['t'],d['uv']; key={}; par=list(range(len(T)))
    def f(i):
        while par[i]!=i: par[i]=par[par[i]]; i=par[i]
        return i
    for i,(t,u) in enumerate(zip(T,uv)):
        for a in range(3):
            k=(int(t[a]),round(float(u[a][0]),4),round(float(u[a][1]),4))
            if k in key: par[f(i)]=f(key[k])
            else: key[k]=i
    return np.array([f(i) for i in range(len(T))])
if __name__=='__main__':
    tiles=[]
    for n in sys.argv[1:]:
        d=np.load(f'{TT}/luoi/{n}.npz'); I=islands(d); v=d['v']; print('##',n)
        ims={p:Image.open(glob.glob(f'{R}/{n}/*{p}_color.tga')[0]).convert('RGB').resize((620,620)) for p in ('body','head')}; dr={p:ImageDraw.Draw(i) for p,i in ims.items()}
        for k,c in enumerate(sorted(np.unique(I),key=lambda c:-(I==c).sum())):
            s=I==c; m=d['mat'][s][0]
            if m==2: continue
            u=d['uv'][s].reshape(-1,2); p=v[d['t'][s]].reshape(-1,3); x0,y0=u[:,0].min(),1-u[:,1].max(); x1,y1=u[:,0].max(),1-u[:,1].min(); q=dr[['body','head'][m]]
            print(k,['body','head'][m],s.sum(),'uv %.2f %.2f %.2f %.2f'%(x0,y0,x1,y1),'xyz',np.round(p.mean(0),2),'z',np.round([p[:,2].min(),p[:,2].max()],2)); cx,cy=(x0+x1)/2*620,(y0+y1)/2*620; q.rectangle([cx-8,cy-6,cx+12,cy+7],fill='white'); q.text((cx-6,cy-5),str(k),fill='red')
        tiles+= [ims['body'],ims['head']]
    S=Image.new('RGB',(620*4,620*-(-len(tiles)//4))); [S.paste(i,(k%4*620,k//4*620)) for k,i in enumerate(tiles)]; S.save(TT+'/manh.png')
