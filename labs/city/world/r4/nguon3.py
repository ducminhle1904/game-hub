# Đọc lại TỪNG nguồn trong vung.json, tìm đúng chữ chứng minh. In: thấy / không thấy / bị chặn.
import json,subprocess,re,html,concurrent.futures as c
S=json.load(open('/private/tmp/city/world/events/vung.json'))['sources']
P={'aquinnah':['69|67|sixty','Rhode Island'],'mashpee-moc':['1685','1675','1870|1869','2007','sixty|forty|40|percent|slave'],'mashpee-wiki':['federally recognized','2007'],'nlm':['Mashpee|Wampanoag|King Philip'],'justia':['1685'],'seabury':['1976|1978','jury'],'eastham':['Eastham','Mashpee|acre'],'nghieu':['clam|appanaug'],'ca-trich':['herring','Mashpee|bird|shad'],'tuong-niem':['1970','Plymouth'],'nps':['1641','1670'],'ny1706':['condition'],'mhs':['1773|1774','petition'],'freeman':['1781','jury'],'walker':['1781','1783'],'loc':['Venture','sons|wife'],'tim-nha':['newspaper','never'],'witness':['Witness Stone'],'khi-hau':['snow','128|43|49'],'patriots':['April','Marathon'],'phuoc-tau':['fish','Bless'],'thung':['ropewalk'],'attucks':['Wampanoag']}
def f(k):
    r=subprocess.run(['curl','-sL','-m','25','-A','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36','-w','\n%{http_code}',S[k]],capture_output=True).stdout.decode(errors='ignore')
    code=r[-3:]; t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<(script|style).*?</\1>|<[^>]+>',' ',r[:-3],flags=re.S))); o=[]
    for p in P.get(k,['1685|deed|consent']):
        m=[t[max(0,x.start()-110):x.end()+150] for x in re.finditer(p,t)][:2]; o.append(f'   [{p}] '+(' ··· '.join(m) if m else 'KHÔNG THẤY'))
    return f'## {k} {code} {len(t)}\n'+'\n'.join(o)
with c.ThreadPoolExecutor(8) as e: print('\n'.join(e.map(f,S)))
