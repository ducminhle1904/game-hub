import re,sys
def hoi(f,p,n=2,a=260,b=340):
    t=open(f't-{f}.txt',errors='ignore').read(); print(f'--- {f} / {p}')
    last=-999; k=0
    for m in re.finditer(p,t,re.I):
        if m.start()-last<b: continue
        last=m.start(); print(' *',t[max(0,m.start()-a):m.end()+b]); k+=1
        if k>=n: break
hoi('nps','petition the General Court',1,200,900); hoi('nps','married, had children',1,100,500); hoi('nps','Walker',2)
hoi('mhs','petition',2); hoi('quock','1783',3,200,300)
hoi('tl','1685',2); hoi('tl','1870',1); hoi('tl','1976',2); hoi('land','On October 30',1,50,900); hoi('seabury','verdict was returned',1,50,500); hoi('ws','stone',1)
