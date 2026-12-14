"""Replace one mis-read sentence in a voice take with a freshly generated one.

    python3 splice.py orig.wav orig.json new.wav new.json "когда" "представ"
    # orig = the full take and its asr.py words; new = a take of just that sentence (plus its asr words).
    # Last two args: first word (prefix) of the sentence, and first word of the sentence that follows it.
    # Writes tg.wav (spliced take, new sentence normalised to -16 LUFS) and t.json (shifted word times).
Then run asr.py on tg.wav once more and split.py as usual."""
import json, subprocess, sys
ow,oj,nw,nj,p1,p2=sys.argv[1:7]
norm=lambda s:s.lower().strip(' .,!?:;—–«»-%').replace('ё','е')
old=json.load(open(oj)); new=json.load(open(nj))
def ix(ws,p,start=0):
    for i in range(start,len(ws)):
        if norm(ws[i][0]).startswith(p): return i
    raise KeyError(p)
oa=ix(old,p1); ob=ix(old,p2,oa); na=ix(new,p1); nb=ix(new,p2,na)
mid=lambda ws,i:(ws[i-1][2]+ws[i][1])/2
cA,cB=mid(old,oa),mid(old,ob); sA,sB=mid(new,na),mid(new,nb)
def gain(src,dst):
    out=subprocess.run(['ffmpeg','-nostats','-i',src,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    I=[l for l in out.splitlines() if l.strip().startswith('I:')][-1].split()[1]
    subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-af',f'volume={-16-float(I):.2f}dB,alimiter=limit=0.89',dst],check=True)
gain(nw,'_new_norm.wav')
fc=(f"[0:a]atrim=0:{cA:.3f},asetpts=PTS-STARTPTS,afade=t=out:st={cA-.01:.3f}:d=0.01[a];"
    f"[1:a]atrim={sA:.3f}:{sB:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={sB-sA-.01:.3f}:d=0.01[b];"
    f"[0:a]atrim=start={cB:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01[c];[a][b][c]concat=n=3:v=0:a=1[o]")
subprocess.run(['ffmpeg','-v','error','-y','-i',ow,'-i','_new_norm.wav','-filter_complex',fc,'-map','[o]','tg.wav'],check=True)
d1=cA-sA; d2=cA+(sB-sA)-cB
out=[list(w) for w in old[:oa]]+[[w,round(s+d1,3),round(e+d1,3)] for w,s,e in new[na:nb]]+[[w,round(s+d2,3),round(e+d2,3)] for w,s,e in old[ob:]]
json.dump(out,open('t.json','w'),ensure_ascii=False)
print(' '.join(w for w,_,_ in out))
