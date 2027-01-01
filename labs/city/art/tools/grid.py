import sys; from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); I=[Image.open(p).convert('RGB') for p in sys.argv[4:]]; I=[i.resize((w,round(i.height*w/i.width))) for i in I]; h=max(i.height for i in I)
S=Image.new('RGB',(w*cols,h*-(-len(I)//cols))); [S.paste(i,(k%cols*w,k//cols*h)) for k,i in enumerate(I)]; S.save(out)
