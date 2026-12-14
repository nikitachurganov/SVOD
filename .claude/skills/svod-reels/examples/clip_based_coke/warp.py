# EXAMPLE: пересчёт времени титров из прежней версии голоса в новую по совпадающим словам (difflib).
# warp_words.json: {"1": {"old": [[слово, начало, конец], ...], "new": [...]}, ...}. make() даёт fwd (старое время → новое) и inv.
import json, difflib, re, numpy as np, subprocess
def norm(w): return re.sub(r'[^0-9a-zа-я]','',w.lower().replace('ё','е'))
W=json.load(open('warp_words.json'))
def points(i,off,old_dur,noff,tail):
    o,n=W[str(i)]['old'],W[str(i)]['new']
    sm=difflib.SequenceMatcher(a=[norm(w[0]) for w in o],b=[norm(w[0]) for w in n],autojunk=False)
    pts=[(0,0),(off,noff)]
    def add(a,b):
        if a>pts[-1][0]+.15 and b>pts[-1][1]+.15: pts.append((a,b))
    for blk in sm.get_matching_blocks():
        for k in range(blk.size): add(off+o[blk.a+k][1],noff+n[blk.b+k][1])
    add(off+o[-1][2],noff+n[-1][2])
    end=pts[-1][1]+tail
    pts.append((max(old_dur,pts[-1][0]+.3),end)); return pts
def make(i,off,old_dur,noff=.1,tail=.25):
    # fwd: old scene time -> new, inv: new -> old
    p=points(i,off,old_dur,noff,tail); a=[x for x,_ in p]; b=[y for _,y in p]
    fwd=lambda t: float(np.interp(t,a,b)); inv=lambda t: float(np.interp(t,b,a)); return fwd,inv
