"""Scene kit for code-drawn reels (pattern of the Hits / Tickets / Stockings reels).

    from reel import *            # after `sys.path.insert(0,'..')` so that dyn.py is found
    WORDS = load_words()          # words.json written by split.py: {"1": [[word, start, end], ...], ...}
    d = dur_of(1, 1.0)            # scene length = voice a1.mp3 + 0.1 + tail, snapped to a frame
    t = at(1, 'все')              # time of the first word that starts with 'все' in scene 1 (+0.1)
    scene(1, d, frames_generator, 'a1.mp3', fx_wav)      # writes s1v.mp4 and s1.wav
    final('svod_reels_<name>.mp4', n_scenes, whoosh_at=[1,4])
Everything is deterministic: same inputs, same video."""
import sys, json, subprocess, wave, math
sys.path.insert(0,'..')
import numpy as np
from PIL import Image, ImageDraw
from dyn import put_pop, length, whoosh, ease, FPS
from art import *
SR=48000
WORDS=None
def load_words(path='words.json'):
    global WORDS; WORDS=json.load(open(path)); return WORDS
def at(n,prefix,nth=0):
    """Start time (s, scene-local) of the nth word of scene n whose normalised text starts with prefix."""
    hits=[a for w,a,b in WORDS[str(n)] if w.lower().strip(' .,!?:;—–«»-%').replace('ё','е').startswith(prefix)]
    if len(hits)<=nth: raise KeyError((n,prefix,WORDS[str(n)]))     # prints what ASR really heard
    return hits[nth]+.1
def run(a): subprocess.run(['ffmpeg','-v','error','-y']+a,check=True)
def snap(d): return round(round(d*FPS)/FPS,3)
def dur_of(n,tail): return snap(length(f'a{n}.mp3')+.1+tail)
def frames_of(d,start=0): return range(int(round(start*FPS)),int(round(d*FPS)))
def lerp(a,b,u): return a+(b-a)*u
# ---------- sounds (no music: only quiet ticks under the voice)
class Mix:
    def __init__(s,d): s.b=np.zeros(int(SR*d)+SR); s.d=d
    def add(s,t,y):
        i=int(t*SR); s.b[i:i+len(y)]+=y[:max(0,len(s.b)-i)]
    def save(s,name):
        with wave.open(name,'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(s.b[:int(SR*s.d)],-1,1)*32767).astype(np.int16).tobytes())
        return name
def pluck(f,vol=.12,dur=.5):
    x=np.arange(int(SR*dur))/SR
    return (np.sin(2*np.pi*f*x)+.35*np.sin(4*np.pi*f*x))*np.exp(-x*8)*np.minimum(1,x*200)*vol
def motif(m,t,vol=.09):
    for k,f in enumerate((392,494,587,494,440,587)): m.add(t+k*.24,pluck(f,vol))
def click(m,t,vol=.2):
    x=np.arange(int(SR*.03))/SR; m.add(t,np.sin(2*np.pi*1800*x)*np.exp(-x*170)*vol)
def rewind(m,t,dur=1.0):
    n=int(SR*dur); x=np.arange(n)/SR; rnd=np.random.default_rng(7)
    f=500+1500*(x/dur); ph=2*np.pi*np.cumsum(f)/SR
    wob=(np.sin(2*np.pi*(14+20*x/dur)*x)>0)*.8+.2
    y=(np.sin(ph)*.5+rnd.uniform(-.5,.5,n))*wob*np.sin(np.pi*np.minimum(1,x/dur))**.5*.1
    m.add(t,y)
def scene(n,d,frames,voice=None,fx=None):
    """Encode frames (an iterable of PIL RGB images, exactly d*FPS of them) to s{n}v.mp4
    and mix voice (+0.1 s delay) with the fx wav into s{n}.wav of length d."""
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p',f's{n}v.mp4'],stdin=subprocess.PIPE)
    k=0
    for fr in frames: p.stdin.write(fr.tobytes()); k+=1
    p.stdin.close(); assert p.wait()==0
    assert k==int(round(d*FPS)),(k,d)
    args=[];fc=[];mixl=['[v]']
    if voice:
        args+=['-i',voice]; fc.append(f'[0:a]aresample=48000,aformat=channel_layouts=stereo,adelay=100|100,apad,atrim=0:{d}[v]')
    else:
        args+=['-f','lavfi','-i','anullsrc=r=48000:cl=stereo']; fc.append(f'[0:a]atrim=0:{d}[v]')
    if fx:
        args+=['-i',fx]; fc.append(f'[1:a]aformat=channel_layouts=stereo,apad,atrim=0:{d}[x]'); mixl.append('[x]')
    fc.append(''.join(mixl)+f'amix=inputs={len(mixl)}:normalize=0[a]')
    run(args+['-filter_complex',';'.join(fc),'-map','[a]','-t',str(d),'-ar','48000','-ac','2',f's{n}.wav'])
    print('scene',n,d,flush=True)
def captions(fr,t,caps):
    """caps = [(start_time, head_layer), ...] in time order; shows the latest one that has started."""
    cur=None
    for a,l in caps:
        if t>=a-1e-6: cur=(a,l)
    if cur: put_pop(fr,cur[1],t-cur[0])
def two(a,b,s1=88,s2=100): return head([(a,s1),(b,s2)])
def final(out,n_scenes,whoosh_at=None):
    """Join s1..sN, whoosh on the chosen cuts (indexes into the cut list), loudnorm -14 LUFS."""
    from dyn import join
    join([f's{n}v.mp4' for n in range(1,n_scenes+1)],[f's{n}.wav' for n in range(1,n_scenes+1)],out,whoosh_at)
def verify(out,expect=None):
    """Print duration, size, loudness. expect = (min_s, max_s) to assert the length."""
    d=length(out); r=subprocess.run(['ffmpeg','-nostats','-i',out,'-vn','-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr
    lu=[l.split() for l in r.splitlines() if l.strip().startswith(('I:','Peak:'))][-2:]
    print(out,round(d,2),'s',lu)
    if expect: assert expect[0]<=d<=expect[1],d
