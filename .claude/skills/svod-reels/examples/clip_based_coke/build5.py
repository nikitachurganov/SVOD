# EXAMPLE: ролик про New Coke (v5, 39 с), способ «клипы»: на каждую сцену клип Seedance, поверх титры, голос и звук клипа.
# Показывает: clip_frames (24→30 кадров ровно 1,25×), Push (одна плавная камера), put_caption, warp (титры по словам записи),
# финальная карточка с логотипом, join. Работает в /home/user/coke/ рядом с scenes_v5.py, warp.py, v1..v5.mp4, a1..a6.mp3.
import sys, subprocess; sys.path.insert(0,'..')
from PIL import Image, ImageDraw
from dyn import *
import warp
src=open('scenes_v5.py').read()
exec(src[:src.index('import warp')])   # fonts, caption drawing and the scene table
def run(a): subprocess.run(['ffmpeg','-v','error','-y']+a,check=True)
vids=[];auds=[]
for n,(clip,old,vo,off,caps) in enumerate(S,1):
    f,inv=warp.make(n,off,old); dur=round(round(f(old)*FPS)/FPS,3)
    cs=[(f(a),f(b),l) for a,b,l in caps]
    ims=[Image.open(cap(f'c{n}_{i}.png',c[2],plate=(n==2))).convert('RGBA') for i,c in enumerate(cs)]
    sp=speed_for(clip,dur); cam=Push(dur,n%2==1)
    v=f's{n}v.mp4'
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p',v],stdin=subprocess.PIPE)
    for i,fr in enumerate(clip_frames(clip,dur,sp)):
        t=i/FPS; k=max([j for j,c in enumerate(cs) if t>=c[0]-1e-6] or [0])
        fr=cam(fr,t); put_caption(fr,ims[k],t-cs[k][0]); p.stdin.write(fr.tobytes())
    p.stdin.close(); assert p.wait()==0
    a=f's{n}.wav'
    has=bool(subprocess.run(['ffprobe','-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',clip],capture_output=True,text=True).stdout.strip())
    fc="[0:a]aresample=48000,aformat=channel_layouts=stereo,adelay=100|100,apad,atrim=0:%s[vo]"%dur
    args=['-i',vo]
    if has:
        args+=['-i',clip]; fc+=f";[1:a]aresample=48000,aformat=channel_layouts=stereo,atempo={sp},volume=0.22,apad,atrim=0:{dur}[fx];[vo][fx]amix=inputs=2:normalize=0[a]"
    else: fc+=";[vo]anull[a]"
    run(args+['-filter_complex',fc,'-map','[a]','-t',str(dur),'-ar','48000','-ac','2',a])
    vids.append(v);auds.append(a); print(n,'dur',dur,'speed',sp,flush=True)
# end card
bg=Image.open('k1.png').convert('RGB').getpixel((30,200))
dur=round(round((length('a6.mp3')+1.1)*FPS)/FPS,3)
logo_at=.1+next(w[1] for w in warp.W['6']['new'] if warp.norm(w[0]).startswith('свод'))
base=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(base)
d.text((W/2,1874),'Источник: coca-colacompany.com',font=M(30),fill=MUTE,anchor='ms')
def layer(): return Image.new('RGBA',(W,H),(0,0,0,0))
l1=layer(); line(ImageDraw.Draw(l1),620,'А вы своих клиентов',80)
l2=layer(); line(ImageDraw.Draw(l2),720,'об этом *спрашивали?*',80)
lg=Image.open('logo.png').convert('RGBA'); lg=lg.resize((620,int(lg.height*620/lg.width)),Image.LANCZOS)
ov=layer(); ov.alpha_composite(lg,((W-lg.width)//2,950))
ImageDraw.Draw(ov).text((W/2,950+lg.height+100),'Опросы',font=M(72),fill=INK,anchor='ms')
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','s6v.mp4'],stdin=subprocess.PIPE)
for i in range(int(round(dur*FPS))):
    t=i/FPS; fr=base.copy()
    put_pop(fr,l1,t)
    if t>=.35: put_pop(fr,l2,t-.35)
    if t>=logo_at: put_pop(fr,ov,t-logo_at)
    p.stdin.write(fr.tobytes())
p.stdin.close(); assert p.wait()==0
run(['-i','a6.mp3','-filter_complex',f'[0:a]aresample=48000,aformat=channel_layouts=stereo,adelay=100|100,apad,atrim=0:{dur}[a]','-map','[a]','-ar','48000','-ac','2','s6.wav'])
vids.append('s6v.mp4');auds.append('s6.wav')
join(vids,auds,'svod_reels_new_coke_v5.mp4')
