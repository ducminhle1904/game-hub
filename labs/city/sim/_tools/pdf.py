import sys
from pypdf import PdfReader
for f in sys.argv[1:]:
    open(f[:-4]+'.txt','w').write('\n'.join((p.extract_text() or '') for p in PdfReader(f).pages))
