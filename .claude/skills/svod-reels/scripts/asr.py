"""Transcribe voice takes with word times and compare them with the script.

    python3 asr.py tg.wav                       # writes tg.json, prints words and pauses > 0.35 s
    python3 asr.py tg.wav --expect script.txt   # also prints every word the voice got wrong

Always run it on a fresh take: Seed Audio sometimes changes word endings ("покупателей" -> "покупатели"),
which can reverse the meaning. faster-whisper large-v3 on CPU takes 3-4 minutes, run it in the background."""
import json, re, sys, difflib
from faster_whisper import WhisperModel
def norm(s): return re.sub(r'[^0-9a-zа-я]','',s.lower().replace('ё','е'))
args=[a for a in sys.argv[1:] if not a.startswith('--')]
expect=None
if '--expect' in sys.argv:
    expect=open(sys.argv[sys.argv.index('--expect')+1],encoding='utf-8').read().split()
    args=[a for a in args if a!=sys.argv[sys.argv.index('--expect')+1]]
m=WhisperModel('large-v3',device='cpu',compute_type='int8')
for f in args:
    seg,_=m.transcribe(f,language='ru',word_timestamps=True,beam_size=5)
    words=[(w.word.strip(),round(w.start,2),round(w.end,2)) for s in seg for w in s.words]
    json.dump(words,open(f.rsplit('.',1)[0]+'.json','w'),ensure_ascii=False)
    print(f); print(' '.join(w[0] for w in words))
    print('pauses',[(round(a[2],2),round(b[1]-a[2],2),a[0]) for a,b in zip(words,words[1:]) if b[1]-a[2]>.35])
    if expect:
        a=[norm(w) for w in expect]; b=[norm(w[0]) for w in words]
        sm=difflib.SequenceMatcher(a=a,b=b,autojunk=False); bad=False
        for op,i1,i2,j1,j2 in sm.get_opcodes():
            if op!='equal': bad=True; print('MISMATCH',op,'script:',expect[i1:i2],'voice:',[w[0] for w in words[j1:j2]])
        print('script match: OK' if not bad else 'script match: CHECK THE MISMATCHES ABOVE')
