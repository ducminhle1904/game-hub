#!/usr/bin/env python3
# Hàng đợi: python3 _tools/hang.py <file hàng> <bản hoặc thư mục proto> [năm] [xuất phát] [người]. Mỗi dòng: tên|núm|chế độ|seed|file đáp án.
# Trước mỗi ván xét tải máy: tối đa 3 tiến trình khi tải dưới 20, 2 khi trên. Ván đã có kết quả thì bỏ qua, nên chạy lại chỉ làm phần thiếu
import os,subprocess,sys,time
F,B=sys.argv[1:3]; Y,ST,N=(sys.argv[3:]+['60','modern','400'][len(sys.argv)-3:])[:3]; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W=os.path.join(R,B,'proto') if os.path.isdir(os.path.join(R,B,'proto')) else os.path.join(R,B)
bad=0; J=[l.split('|') for l in open(F).read().split('\n') if l]; run=[]; os.nice(max(0,10-os.nice(0)))
while J or run:
    bad+=sum(1 for p in run if p.poll()); run=[p for p in run if p.poll() is None]; lim=int(os.environ.get("JOBS") or (3 if os.getloadavg()[0]<20 else 2))
    while J and len(run)<lim:
        t,k,m,s,tr=(J.pop(0)+['truth.json'])[:5]
        if os.path.exists(f'{R}/out/{t}/{ST}-{m}-{s}-{N}-{Y}.json'): continue
        run.append(subprocess.Popen(['node','check/civ-run.ts',s,N,Y,ST,m],cwd=W,env={**os.environ,'TAG':t,'KNOB':k,'TRUTH':tr}))
    time.sleep(0.5)
print(f'HẾT HÀNG {F}: {bad} ván sập'+(' - ĐỪNG ĐỌC SỐ' if bad else ''),flush=True)
