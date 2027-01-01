"""Tải các trang tư liệu trang phục về raw/tu-lieu/web, rút chữ thuần. Chạy: python3 -I tu-lieu.py"""
import re, html, subprocess
from pathlib import Path
D = Path('/private/tmp/city/art/nguoi/raw/tu-lieu/web'); D.mkdir(parents=True, exist_ok=True)
U = dict(reed='https://www.reed.edu/indianconverts/studyguides/household/clothing.html', reed2='https://reed.edu/indianconverts/studyguides/household/material_possessions.html', deerfield='https://www.historic-deerfield.org/?p=595', peabody='https://peabody.harvard.edu/listening-wampanoag-voices-beyond-1620-transcripts', plimoth='https://plimoth.org/for-students/homework-help/what-to-wear', marten='https://gutenberg.org/files/74431/74431-h/74431-h.htm')
for n, u in U.items():
    r = subprocess.run(['curl', '-sL', '-m', '60', '-o', str(D / f'{n}.raw'), '-w', '%{http_code} %{size_download} %{url_effective}', u], capture_output=True, text=True); print(n, r.stdout, r.stderr[:100])
    p = D / f'{n}.raw'
    if p.exists(): s = p.read_text(errors='ignore'); s = re.sub(r'(?s)<(script|style).*?</\1>', ' ', s); s = re.sub(r'<[^>]+>', ' ', s); (D / f'{n}.txt').write_text(re.sub(r'\s+', ' ', html.unescape(s)))
