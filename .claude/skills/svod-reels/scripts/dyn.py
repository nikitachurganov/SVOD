"""Shared helpers for SVOD reels: easing, one slow camera push, soft caption appearance,
frame extraction from 24 fps generated clips (even 1.25x), whoosh sound, final join + loudnorm.
Copy next to build.py (the sandbox scripts import it as `from dyn import ...`)."""
import wave, subprocess, os, numpy as np
from PIL import Image
W,H,FPS=1080,1920,30
def ease(x): x=max(0,min(1,x)); return x*x*(3-2*x)
SHOTS=[(1.0,540,620),(1.17,610,620),(1.05,540,620),(1.2,470,620)]
def zoom(im,z,cx=540,anchor=620):
    # the row at `anchor` stays put, so a close-up grows downwards and keeps clear of the headline
    if z<=1.0005: return im
    w,h=W/z,H/z; x=min(max(cx-w/2,0),W-w); y=min(max(anchor*(1-1/z),0),H-h)
    return im.resize((W,H),Image.BICUBIC,box=(x,y,x+w,y+h))
class Push:
    """One slow constant-speed move per scene, no jumps."""
    def __init__(self,dur,zin=True,amount=.09,anchor=620):
        self.d=dur; self.zin=zin; self.a=amount; self.y=anchor
    def __call__(self,im,t):
        u=min(1,max(0,t/self.d)); return zoom(im,1+self.a*(u if self.zin else 1-u),540,self.y)
def put_pop(frame,layer,tau,y0=0):
    """Soft appearance: fade in while rising a little. No bounce, no spring."""
    bb=layer.getbbox()
    if not bb: return
    c=layer.crop(bb); a=ease((tau+1/FPS)/.22); dy=int(round(22*(1-ease((tau+1/FPS)/.3))))
    m=c.getchannel('A')
    if a<1: m=m.point(lambda v:int(v*a))
    frame.paste(c,(bb[0],bb[1]+y0+dy),m)
def put_caption(frame,ov,tau):
    # headline pops, the bottom label (y>=1400) stays put
    low=ov.crop((0,1400,W,H)); frame.paste(low,(0,1400),low)
    put_pop(frame,ov.crop((0,0,W,1400)),tau)
def length(p): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',p],capture_output=True,text=True).stdout)
def clip_frames(clip,dur,speed=1.25):
    # sources are 24 fps and the output is 30: one source frame per output frame is an even 1.25x.
    # Any other ratio makes the motion judder.
    d=f'fr24_{clip[:-4]}'; os.makedirs(d,exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i',clip,'-vf',f'scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H}','-fps_mode','passthrough','-q:v','2',f'{d}/%04d.jpg'],check=True)
    fs=sorted(os.listdir(d))
    for i in range(int(round(dur*FPS))): yield Image.open(f'{d}/{fs[min(i,len(fs)-1)]}').convert('RGB')
def speed_for(clip,dur): return 1.25
def whoosh(name,times,total):
    sr=48000; buf=np.zeros(int(sr*total)+sr); rnd=np.random.default_rng(5)
    L=int(.34*sr); u=np.linspace(0,1,L)
    env=np.where(u<.6,(u/.6)**2,((1-u)/.4)**1.5)
    for t in times:
        n=rnd.uniform(-1,1,L); y=np.zeros(L); acc=0.0
        k=.03+.3*np.sin(np.pi*u)**2
        for i in range(L): acc+=k[i]*(n[i]-acc); y[i]=acc
        y=y*env; y*=.2/max(1e-6,np.abs(y).max())
        s=max(0,int((t-.2)*sr)); buf[s:s+L]+=y
    buf=buf[:int(sr*total)]
    with wave.open(name,'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(buf,-1,1)*32767).astype(np.int16).tobytes())
def join(videos,audios,out,whoosh_at=None):
    """Concat scene videos and scene audio, add whooshes on cuts (all cuts, or the listed cut numbers),
    normalise to -14 LUFS."""
    open('v.txt','w').write(''.join(f"file '{v}'\n" for v in videos))
    open('a.txt','w').write(''.join(f"file '{a}'\n" for a in audios))
    subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','a.txt','-c:a','pcm_s16le','_voice.wav'],check=True)
    cuts=[];t=0
    for v in videos[:-1]: t+=length(v); cuts.append(t)
    total=t+length(videos[-1])
    whoosh('_whoosh.wav',cuts if whoosh_at is None else [cuts[i] for i in whoosh_at],total)
    subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','v.txt','-i','_voice.wav','-i','_whoosh.wav',
      '-filter_complex','[2:a]aformat=channel_layouts=stereo[w];[1:a][w]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
      '-map','0:v','-map','[a]','-c:v','copy','-ar','48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart',out],check=True)
    print('total',round(total,2),'cuts',[round(c,2) for c in cuts])
