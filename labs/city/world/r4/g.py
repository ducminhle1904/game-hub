import sys,re,html,subprocess
u=sys.argv[1]; t=subprocess.run(['curl','-sL','-m','30','-A','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36',u],capture_output=True).stdout.decode(errors='ignore')
t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<(script|style).*?</\1>|<[^>]+>',' ',t,flags=re.S))); print('##',u,len(t),t[:80])
for p in sys.argv[2:]:
  ms=list(re.finditer(p,t))
  if not ms: print('  [%s] KHÔNG'%p)
  for m in ms[:2]: print('  [%s]'%p,t[max(0,m.start()-220):m.end()+280])
