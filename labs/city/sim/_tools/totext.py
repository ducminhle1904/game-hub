import sys,pathlib,fitz
for p in sys.argv[1:]:
    d=fitz.open(p); pathlib.Path(p).with_suffix('.txt').write_text('\n'.join(f'[[p{i+1}]]\n'+q.get_text() for i,q in enumerate(d))); print(p,len(d))
