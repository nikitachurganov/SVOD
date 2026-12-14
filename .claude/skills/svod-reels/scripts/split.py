"""Cut one long voice take into per-scene files a1.mp3..aN.mp3, trimming pauses longer than 0.45 s,
and write words.json with word times relative to each scene file (used by reel.at()).

    python3 split.py tg.wav t.json "запомн,именно,теперь,переворот"
    # t.json comes from asr.py; the list holds the first word (prefix, normalised) of scenes 2..N.
    # Use =а for an exact word (when the prefix would match something else).
Never time-stretch the voice: generate it at the right speed and only remove pauses."""
import json, subprocess, sys
src,tj,marks=sys.argv[1],sys.argv[2],sys.argv[3].split(',')
W=json.load(open(tj))
norm=lambda s:s.lower().strip(' .,!?:;—–«»-%').replace('ё','е')
def idx(m,start=0):
    for i in range(start,len(W)):
        w=norm(W[i][0])
        if (w==m[1:]) if m.startswith('=') else w.startswith(m): return i
    raise KeyError(m)
starts=[0]
for m in marks: starts.append(idx(m,starts[-1]+1))
starts.append(len(W)); N=len(starts)-1
out={}
for n in range(N):
    ws=W[starts[n]:starts[n+1]]
    lo=max(0,ws[0][1]-.06) if n==0 else max((W[starts[n]-1][2]+ws[0][1])/2, ws[0][1]-.12)
    hi=ws[-1][2]+.25 if n==N-1 else min((ws[-1][2]+W[starts[n+1]][1])/2, ws[-1][2]+.2)
    keep=[];cur=lo
    for x,y in zip(ws,ws[1:]):
        if y[1]-x[2]>.45: keep.append((cur,x[2]+.19)); cur=y[1]-.19      # leave ~0.19 s of the pause
    keep.append((cur,hi))
    fc=''.join(f'[0:a]atrim={s:.3f}:{t:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.008,afade=t=out:st={t-s-.008:.3f}:d=0.008[p{i}];' for i,(s,t) in enumerate(keep))
    fc+=''.join(f'[p{i}]' for i in range(len(keep)))+f'concat=n={len(keep)}:v=0:a=1,highpass=f=60[o]'
    subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-filter_complex',fc,'-map','[o]','-b:a','192k',f'a{n+1}.mp3'],check=True)
    def mp(t):
        acc=0
        for s,u in keep:
            if t<=u: return round(acc+max(0,t-s),2)
            acc+=u-s
        return round(acc,2)
    out[str(n+1)]=[(w,mp(s),mp(u)) for w,s,u in ws]
    print(n+1,round(sum(u-s for s,u in keep),2),' '.join(w for w,_,_ in ws))
json.dump(out,open('words.json','w'),ensure_ascii=False)
