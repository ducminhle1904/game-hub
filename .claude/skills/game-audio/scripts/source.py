# Tự tìm và tải âm thanh CC0. Chỉ lấy từ danh sách nguồn dưới đây: giấy phép đã đọc, và trang cho phép máy tải.
#   uv run --no-project --with imageio-ffmpeg --with numpy python -B source.py search <từ tiếng Anh>... [--kind sfx|music|inst] [--max 20]
#   ... source.py get <thư mục> <mã>...        mã lấy từ search; nhận dấu * để tải nhiều: 'vsco:Strings/Harp/*'
# get ghi thêm vào <thư mục>/sources.json: file -> tên, tác giả, link, giấy phép. preview.py đọc file đó.
# Danh mục lưu tạm 7 ngày ở thư mục tạm của máy; --fresh để tải lại. Kho trên GitHub đọc qua `gh`.
import concurrent.futures as cf, fnmatch, json, os, re, subprocess, sys, tempfile, time, urllib.parse, urllib.request

sys.stdout.reconfigure(encoding='utf-8')
AUDIO = re.compile(r'\.(wav|ogg|mp3|flac|aiff?)$', re.I)
CACHE = os.path.join(tempfile.gettempdir(), 'game-audio-cache')
CC0 = 'creativecommons.org/publicdomain/zero/1.0'
# mã kho -> (repo, nhánh, loại, tác giả khi không khai theo gói)
REPOS = {
    'sfx': ('lavenderdotpet/CC0-Public-Domain-Sounds', 'main', 'sfx', None),
    'vsco': ('sgossner/VSCO-2-CE', 'master', 'inst', 'Versilian Studios (VSCO 2 CE)'),
    'vcsl': ('sgossner/VCSL', 'master', 'inst', 'Versilian Studios (VCSL)'),
}
# gói trong kho `sfx`: mẫu tên -> tác giả. Gói không khớp dòng nào là chưa rõ ai làm: bỏ qua
PACKS = [(r'kenney_|sci-fi-sounds', 'Kenney'), (r'\d+-(cc0-|sci-fi-)', 'rubberduck'), (r'BB_|bb - |Micro Pack', 'Ben Burnes (Abstraction)'),
         (r'MMRetroArcade', 'The Motion Monkey'), (r'warfork-cc0', 'Team Forbidden (Warfork)')]
# nghệ sĩ tự phát hành CC0 trên Internet Archive. Người khác đăng CC0 ở đó hay gắn nhãn sai, đừng thêm khi chưa đọc trang của chính nghệ sĩ
ARTISTS = ['Komiku', 'Monplaisir', 'Loyalty Freak Music', 'HoliznaCC0', 'Holizna CC0']
SAME = [('hit', 'impact', 'punch', 'thud'), ('break', 'breaking', 'smash', 'shatter'), ('metal', 'metallic', 'steel', 'iron'), ('wood', 'wooden', 'plank'), ('stone', 'rock', 'stones'),
        ('whoosh', 'swing', 'swish', 'wooshes', 'woosh'), ('explosion', 'boom', 'blast', 'bang', 'explode'), ('monster', 'creature', 'beast', 'roar', 'growl'), ('step', 'footstep', 'footsteps', 'steps'),
        ('water', 'splash', 'slime'), ('click', 'button', 'select', 'ui', 'interface'), ('laser', 'zap', 'shot', 'gun', 'phaser'), ('coin', 'coins', 'chips', 'pickup'), ('fight', 'battle', 'boss', 'combat'),
        ('scary', 'spooky', 'horror', 'halloween', 'dark', 'evil'), ('happy', 'fun', 'funny', 'playful'), ('calm', 'chill', 'relaxing', 'meditation', 'ambient'), ('run', 'chase', 'escape', 'hurry'), ('drum', 'drums', 'percussion', 'taiko')]

def fetch(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'audio-asset-finder/1.0'}), timeout=60) as r: return r.read()
        except Exception as e:
            if i == tries - 1: raise RuntimeError(f'{url}: {e}')
            time.sleep(2 * (i + 1))
def cached(name, make):
    f = os.path.join(CACHE, name + '.json')
    if '--fresh' not in sys.argv and os.path.exists(f) and time.time() - os.path.getmtime(f) < 7 * 86400: return json.load(open(f, encoding='utf-8'))
    os.makedirs(CACHE, exist_ok=True)
    d = make()
    with open(f + '.tmp', 'w', encoding='utf-8') as fp: json.dump(d, fp)
    os.replace(f + '.tmp', f)
    return d

def github(key):
    repo, branch, kind, author = REPOS[key]
    r = subprocess.run(['gh', 'api', f'repos/{repo}/git/trees/{branch}?recursive=1'], capture_output=True)
    if r.returncode: raise RuntimeError(f'gh không đọc được {repo}: {r.stderr.decode(errors="replace").strip()}')
    out = []
    for x in json.loads(r.stdout)['tree']:
        p = x['path']
        if x['type'] != 'blob' or not AUDIO.search(p) or '__MACOSX' in p or os.path.basename(p).startswith('.'): continue
        who = author or next((a for m, a in PACKS if re.match(m, p, re.I)), None)
        if not who: continue
        k = 'music' if '/music/' in p else kind
        out.append({'id': f'{key}:{p}', 'kind': k, 'author': who, 'name': os.path.splitext(os.path.basename(p))[0], 'text': p, 'size': x.get('size', 0), 'sec': 0,
                    'get': f'https://raw.githubusercontent.com/{repo}/{branch}/{urllib.parse.quote(p)}', 'url': f'https://github.com/{repo}/tree/{branch}/{urllib.parse.quote(p.split("/")[0])}'})
    return out
def archive():
    q = f'mediatype:audio AND licenseurl:(*publicdomain*zero*) AND creator:({" OR ".join(json.dumps(a) for a in ARTISTS)})'
    docs = json.loads(fetch('https://archive.org/advancedsearch.php?' + urllib.parse.urlencode({'q': q, 'fl[]': 'identifier', 'rows': 300, 'output': 'json'})))['response']['docs']
    def item(d):
        m = json.loads(fetch(f'https://archive.org/metadata/{d["identifier"]}'))
        i, out = m['metadata'], {}
        who = next((a for a in ARTISTS if str(i.get('creator', '')).lower() == a.lower()), None)
        if not who or CC0 not in str(i.get('licenseurl')) or re.search(r'\blive\b', i.get('title', ''), re.I): return []
        for f in m['files']:
            n, sec = f['name'], f.get('length', '0')
            sec = sum(float(t) * 60**k for k, t in enumerate(reversed(str(sec).split(':'))))
            # cùng bài có nhiều định dạng: lấy bản ít nén nhất, WAV thì nặng quá
            rank = {'.flac': 3, '.mp3': 2, '.ogg': 1}.get(os.path.splitext(n)[1].lower(), 0)
            stem = re.sub(r'(_vbr|_64kb)?\.\w+$', '', n)
            if rank and 20 < sec < 600 and rank > out.get(stem, (0,))[0]:
                tags = i.get('subject', '')
                out[stem] = (rank, {'id': f'ia:{d["identifier"]}/{n}', 'kind': 'music', 'author': who, 'name': f.get('title') or os.path.basename(stem), 'sec': sec, 'size': int(f.get('size', 0)),
                                    'text': f'{stem} {i.get("title", "")} {" ".join(tags) if isinstance(tags, list) else tags}', 'get': f'https://archive.org/download/{d["identifier"]}/{urllib.parse.quote(n)}', 'url': f'https://archive.org/details/{d["identifier"]}'})
        return [v for _, v in out.values()]
    with cf.ThreadPoolExecutor(5) as ex: lists = list(ex.map(item, docs))
    seen, out = set(), []
    for x in (x for l in lists for x in l):  # một album đăng nhiều lần
        k = (x['author'][:7], re.sub(r'\W|\d', '', x['name'].lower()), round(x['sec'] / 3))
        if k not in seen: seen.add(k); out.append(x)
    return out
def catalog(kind=None):
    want = [k for k, v in REPOS.items() if kind in (None, v[2]) or (kind == 'music' and k == 'sfx')]
    all_ = [x for k in want for x in cached(k, lambda k=k: github(k))]
    if kind in (None, 'music'): all_ += cached('archive', archive)
    return [x for x in all_ if kind in (None, x['kind'])]

def words(s): return set(re.findall(r'[a-z]+', re.sub(r'([a-z])([A-Z])', r'\1 \2', s).lower()))
def match(terms, kind):
    hits = []
    for x in catalog(kind):
        name, text = words(x['name']), words(x['text'])
        pts = 0
        for t in terms:
            t = t.lower()
            near = next((set(g) for g in SAME if t in g), {t})
            pts += 3 if t in name else 2 if t in text or near & name else 1 if near & text else 0
        if pts: hits.append((-pts, x['id'], x))
    hits.sort(key=lambda h: h[:2])
    return hits
def search(terms, kind, top):
    hits = match(terms, kind)
    if not hits:
        other = {} if kind is None else {k: len([h for h in match(terms, None) if h[2]['kind'] == k]) for k in ('sfx', 'music', 'inst')}
        print('0 kết quả' + ''.join(f'; --kind {k} có {n}' for k, n in other.items() if n) + ('. Nhạc: thử spooky, run, fight, boss, adventure, happy, funny, sad, night, calm, halloween' if kind == 'music' else ''))
        return False
    if kind == 'inst':  # nhạc cụ: cần cả thư mục nốt, không cần từng file
        box = {}
        for p, i, x in hits:
            b = box.setdefault(i.rsplit('/', 1)[0], [p, 0, 0, x['author']])
            b[0], b[1], b[2] = min(b[0], p), b[1] + 1, b[2] + x['size']
        rows = sorted(box.items(), key=lambda r: (r[1][0], r[0]))
        for d, (p, n, size, who) in rows[:top]: print(f'{-p:2} {n:4} file {size / 1e6:6.1f}MB  {d}/*  ({who})')
        print(f'{len(rows)} thư mục, hiện {min(top, len(rows))}')
        return bool(rows)
    per, shown = {}, 0
    for p, _, x in hits:
        pack = (x['id'].rsplit('/', 1)[0], re.sub(r'\d+|_v\d.*', '', x['name']))  # cùng tiếng nhiều bản: hiện 2
        per[pack] = per.get(pack, 0) + 1
        if per[pack] > 2: continue
        print(f'{-p:2} {x["kind"]:5} {x["sec"] and f"{x["sec"]:4.0f}s" or "    -"} {x["size"] / 1e6:5.1f}MB  {x["id"]}  ({x["author"]})')
        shown += 1
        if shown == top: break
    print(f'{len(hits)} kết quả, hiện {shown}')
    return bool(hits)
def get(out, ids):
    every, pick = catalog(), []
    for i in ids:
        m = [x for x in every if x['id'] == i] or [x for x in every if fnmatch.fnmatchcase(x['id'], i.replace('[', '[[]'))]
        if not m: raise SystemExit(f'không có mã {i}; chạy search để lấy đúng mã')
        pick += m
    total = sum(x['size'] for x in pick)
    if total > 300e6: raise SystemExit(f'{len(pick)} file, {total / 1e6:.0f} MB: quá nhiều, chọn hẹp lại')
    os.makedirs(out, exist_ok=True)
    def one(x):
        n = re.sub(r'[^\w.#-]+', '_', x['id'].split(':', 1)[1].split('/', 1)[-1])
        f = os.path.join(out, n)
        if not os.path.exists(f):
            b = fetch(x['get'])
            with open(f + '.part', 'wb') as fp: fp.write(b)
            os.replace(f + '.part', f)
        return n, {'src': ' / '.join(x['id'].split(':', 1)[1].split('/')[-3:-1]) if x['kind'] == 'inst' else x['name'], 'author': x['author'], 'url': x['url'], 'license': 'CC0', 'id': x['id']}
    with cf.ThreadPoolExecutor(5) as ex: got = dict(ex.map(one, pick))
    book = os.path.join(out, 'sources.json')
    old = json.load(open(book, encoding='utf-8')) if os.path.exists(book) else {}
    with open(book, 'w', encoding='utf-8', newline='\n') as fp: json.dump({**old, **got}, fp, ensure_ascii=False, indent=1, sort_keys=True)
    for n in got: print(os.path.join(out, n).replace('\\', '/'))

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if x != '--fresh']
    opt = lambda k, d: a.pop(a.index(k) + 1) if k in a else d
    kind, top = opt('--kind', None), int(opt('--max', 20))
    a = [x for x in a if not x.startswith('--')]
    if len(a) > 1 and a[0] == 'search': sys.exit(not search(a[1:], kind, top))
    if len(a) > 2 and a[0] == 'get': sys.exit(get(a[1], a[2:]))
    raise SystemExit('cách dùng: source.py search <từ>... [--kind sfx|music|inst] [--max 20] | get <thư mục> <mã>...')
