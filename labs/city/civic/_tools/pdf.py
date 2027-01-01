import sys
from pypdf import PdfReader
r=PdfReader(sys.argv[1]); open(sys.argv[2],'w').write('\n\n'.join(f'=== {i+1}\n'+(p.extract_text() or '') for i,p in enumerate(r.pages)))
print(len(r.pages),'trang')
