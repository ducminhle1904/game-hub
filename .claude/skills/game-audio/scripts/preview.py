# Dựng trang nghe thử: cũ cạnh mới, mỗi dòng một mã để người dùng nhắn "N3 đổi, T6 giữ".
#   uv run --no-project --with imageio-ffmpeg --with numpy python -B preview.py <danh-sach.json> <thư mục ra>
# danh-sach.json (đường dẫn tính từ chỗ file đó):
#   {"title": "...", "intro": "...", "groups": [{"name": "Nhạc", "kind": "music", "items": [
#      {"code": "N1", "where": "Đánh quái", "old": "cu/fight.wav", "new": "moi/fight.mp3", "src": "Tên bài", "author": "...", "url": "https://...", "license": "CC0"}]}]}
#   Ngoài "groups" có thể thêm "links": [{"for": "Nhạc trùm", "title": "...", "url": "https://opengameart.org/content/...", "why": "..."}]:
#   gợi ý để người dùng tự tải nếu muốn, hiện ở cuối trang.
# kind: music = trích tối đa 60 giây, mọi bản về cùng -18 LUFS để so chất chứ không so độ to.
#       sfx   = giữ nguyên chênh to nhỏ giữa cũ và mới, cả nhóm cùng nâng một mức cho dễ nghe.
# Dùng file tải bằng source.py thì thay bốn trường src, author, url, license bằng "from": ["raw/a.ogg", ...]: lấy từ sources.json cạnh file đó.
#       Có trộn thêm lớp tự tạo thì thêm "made": true.
# "note" của một mục: một câu vì sao chọn. "pick": true là bản đề nghị dùng. Nhiều bản cho một chỗ: mã N1a, N1b.
# `old`, `new` nhận một file hoặc danh sách file (nhiều biến thể, nhiều bài đang dùng ở cùng chỗ).
# `old` bỏ trống = đang không có tiếng. Tiếng tự tạo thì không cần url, ghi "license": "tự tạo".
import html, json, os, sys
from kit import fade, integrated, limit, load, momentary, save, SR

sys.stdout.reconfigure(encoding='utf-8')
spec, out = sys.argv[1:3]
base, e = os.path.dirname(os.path.abspath(spec)), lambda s: html.escape(str(s))
data = json.load(open(spec, encoding='utf-8'))
seen, body = set(), ''
for g in data['groups']:
    music, rows, waves = g['kind'] == 'music', '', {}
    for it in g['items']:
        if it['code'] in seen: raise SystemExit(f'trùng mã {it["code"]}')
        seen.add(it['code'])
        if it.get('from'):
            got = [json.load(open(os.path.join(base, os.path.dirname(f), 'sources.json'), encoding='utf-8'))[os.path.basename(f)] for f in it['from']]
            uniq = list({(s['author'], s['url']): s for s in got}.values())
            it['credit'] = ', '.join(f'<a href="{e(s["url"])}">{e(s["src"])}</a> ({e(s["author"])})' for s in uniq) + ', CC0' + (', thêm lớp tự tạo' if it.get('made') else '')
            it.update(license='CC0', url=uniq[0]['url'], author=uniq[0]['author'])
        if not it.get('license'): raise SystemExit(f'{it["code"]} thiếu license')
        if it['license'] != 'tự tạo' and not (it.get('url') and it.get('author')): raise SystemExit(f'{it["code"]} thiếu url hoặc author')
        for side in ('old', 'new'):
            waves[it['code'], side] = [load(os.path.join(base, f), 0, 60 if music else None) for f in ([it[side]] if isinstance(it.get(side), str) else it.get(side) or [])]
    up = 0 if music else min(20, -17 - max(momentary(x) for w in waves.values() for x in w))  # tiếng to nhất nhóm lên -17
    for it in g['items']:
        cell = {}
        for side in ('old', 'new'):
            many = waves[it['code'], side]
            cell[side] = '' if many else '<i>đang không có</i>'
            for i, x in enumerate(many):
                lufs = integrated(x) if music else momentary(x)
                f = f'am/{it["code"]}-{side}{i + 1 if len(many) > 1 else ""}.mp3'
                save(os.path.join(out, f), limit(fade(x * 10**(((-18 - lufs) if music else up) / 20), .005, min(1.5 if music else .03, len(x) / SR / 4))))
                load(os.path.join(out, f), 0, 1)  # đọc lại được mới tính
                cell[side] += f'<audio controls preload="metadata" src="{f}"></audio>' + ('' if music else f'<small>{lufs:.0f} LUFS</small>')
        name = e(it.get('src', ''))
        if it.get('url'): name = f'<a href="{e(it["url"])}">{name or e(it["url"])}</a>'
        who = ', '.join(x for x in (name, e(it.get('author', '')), e(it['license'])) if x)
        who = it.get('credit', who)
        note = (f'<small>{e(it["note"])}</small>' if it.get('note') else '') + ('<small><b>Đề nghị dùng</b></small>' if it.get('pick') else '')
        rows += f'<tr><td><b>{e(it["code"])}</b></td><td>{e(it["where"])}{note}</td><td>{cell["old"]}</td><td>{cell["new"]}<small>{who}</small></td></tr>'
    body += (f'<h2>{e(g["name"])}</h2><div class="w"><table><tr><th>Mã</th><th>Ở đâu</th><th>Đang có</th><th>Đề xuất</th></tr>{rows}</table></div>'
             f'<p><small>{"Mọi bản đã về cùng độ to, để so chất nhạc." if music else "Giữ nguyên chênh lệch to nhỏ giữa cũ và mới."}</small></p>')
if data.get('links'):
    rows = ''.join(f'<tr><td>{e(k["for"])}</td><td><a href="{e(k["url"])}" target="_blank" rel="noopener">{e(k["title"])}</a></td><td>{e(k["why"])}</td></tr>' for k in data['links'])
    body += ('<h2>Muốn có thêm lựa chọn?</h2><p>Không bắt buộc, các bản ở trên đã đủ dùng. Những trang này không cho máy tự tải, nên mình chỉ tìm được link, chưa nghe và chưa xem giấy phép.</p>'
             f'<div class="w"><table><tr><th>Cho chỗ nào</th><th>Link</th><th>Vì sao gợi ý</th></tr>{rows}</table></div>'
             '<p>Bài nào thích: xem ô <b>License</b> có ghi <b>CC0</b> không, tải về, bỏ vào thư mục <code>git/game-assets-raw/&lt;đuôi link&gt;/</code> trong thư mục người dùng của máy, rồi nhắn mình link đó. Mình lo phần còn lại.</p>')
with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8', newline='\n') as fp:
    fp.write(f'''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{e(data["title"])}</title><style>
:root{{color-scheme:light dark}}body{{font:16px/1.5 system-ui;max-width:1040px;margin:32px auto;padding:0 16px}}h1{{margin-bottom:4px}}h2{{margin-top:36px}}table{{border-collapse:collapse;width:100%}}td,th{{text-align:left;padding:8px;border-bottom:1px solid #8884;vertical-align:top}}audio{{width:280px;height:36px;display:block}}small{{display:block;opacity:.75}}.w{{overflow-x:auto}}</style>
<h1>{e(data["title"])}</h1><p>{e(data.get("intro", "Nghe xong nhắn mã nào giữ, mã nào đổi, ví dụ: N3 đổi, T6 giữ."))}</p>{body}
<script>document.addEventListener('play',e=>document.querySelectorAll('audio').forEach(a=>a!==e.target&&a.pause()),true)</script></html>''')
print(f'{len(seen)} mã -> {os.path.join(out, "index.html")}')
