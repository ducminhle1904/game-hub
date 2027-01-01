# Đối chiếu mọi câu trích tiếng Anh trong market.md với trang đã tải. Chạy: python3 -I data/verify-quotes.py (từ thư mục world)
import re,glob,json,html
norm=lambda s: re.sub(r'\s+',' ',html.unescape(s).replace('’',"'").replace('‘',"'").replace('“','"').replace('”','"')).lower()
src={f:norm(open(f,errors='ignore').read()) for f in glob.glob('data/pages*/*.txt')}
for f in glob.glob('data/steam/*.json'): src[f]=norm(' '.join(r['text'] for r in json.load(open(f))['reviews']))
bad=0; n=0
for line in open('market.md'):
    for q in re.findall(r'"([^"]{8,})"',line):
        if re.search(r'[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]',q.lower()) : continue
        n+=1; hit=[f for f,t in src.items() if norm(q) in t]
        if not hit: bad+=1; print('KHÔNG THẤY:',q)
        else: print('ok ',q[:70],'<-',hit[0])
print(n,'câu,',bad,'không thấy trong bản tải')
# số lượt "hữu ích" ghi trong ngoặc phải khớp bài chứa câu trích
for line in open('market.md'):
    for q,h in re.findall(r'"([^"]{8,})"[^"()|]{0,40}\(([\d.]+)\)',line):
        got=[r.get('helpful','').replace(',','.') for f in glob.glob('data/steam/*.json') for r in json.load(open(f))['reviews'] if norm(q) in norm(r['text'])]
        print('hữu ích',h,'khớp' if h in got else f'LỆCH {got}',q[:40])
