# EXAMPLE: ролик «Что будет, если перевернуть музыкальный чарт?» (42 с). Сцены нарисованы кодом, голос — один дубль Seed Audio.
# Показывает: at() по словам диктора, captions/two, Mix со щелчками, несколько кадров анимации (карточки, курсор, рука),
# финальная карточка, join со свистом на двух склейках. Работает в /home/user/hits/ рядом с ui.py, art.py, words.json, a1..a6.mp3.
# Свежий код kit-а лежит в scripts/reel.py (здесь он ещё встроен в файл).
import sys, json, subprocess, wave, math; sys.path.insert(0,'..')
import numpy as np
from PIL import Image, ImageDraw
from dyn import put_pop, length, whoosh, ease, FPS
from art import *
from ui import *
load()
def _light_paper():
    # grain as light as in the first reels: about 1.5-2 levels, no blotches
    rnd=np.random.default_rng(3)
    fine=rnd.normal(0,1,(H,W))[:,:,None]*np.array([1.5,1.7,2.2])[None,None,:]
    soft=np.array(Image.fromarray(np.uint8(np.clip(rnd.normal(128,40,(H//16,W//16)),0,255))).resize((W,H),Image.BICUBIC),float)[:,:,None]-128
    a=np.array((241,211,171),float)[None,None,:]+fine+soft*.02
    return Image.fromarray(np.uint8(np.clip(a,0,255)),'RGB')
base=_light_paper()
SR=48000
WORDS=json.load(open('words.json'))
def at(n,prefix,nth=0):
    hits=[a for w,a,b in WORDS[str(n)] if w.lower().strip(' .,!?:;—–«»-%').replace('ё','е').startswith(prefix)]
    if len(hits)<=nth: raise KeyError((n,prefix,WORDS[str(n)]))
    return hits[nth]+.1
def run(a): subprocess.run(['ffmpeg','-v','error','-y']+a,check=True)
def snap(d): return round(round(d*FPS)/FPS,3)
def dur_of(n,tail): return snap(length(f'a{n}.mp3')+.1+tail)
def frames_of(d,start=0): return range(int(round(start*FPS)),int(round(d*FPS)))
# ---------- sounds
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
    cur=None
    for a,l in caps:
        if t>=a-1e-6: cur=(a,l)
    if cur: put_pop(fr,cur[1],t-cur[0])
def two(a,b,s1=88,s2=100): return head([(a,s1),(b,s2)])
NOTE='Схема эксперимента'
def pill(f,cx,cy,text,alpha=1.0,color=INK,fill=(253,242,220),size=46):
    if alpha<=0: return
    l=layer(); d=ImageDraw.Draw(l); w=d.textlength(text,font=B(size))
    d.rounded_rectangle((cx-w/2-34,cy-size*.85,cx+w/2+34,cy+size*.85),int(size*.8),fill=fill+(int(255*alpha),))
    d.text((cx,cy),text,font=B(size),fill=color+(int(255*alpha),),anchor='mm'); f.paste(l,(0,0),l)
def lerp(a,b,u): return a+(b-a)*u
OLD=[('B',128),('A',96),('C',81),('R',3)]
NEW=[('R',128),('E',96),('F',81),('B',3)]
def rows(f,items,dx=0):
    for (k,n),y in zip(items,SLOTS): put(f,card(k,n),CX+dx,y)
# ---------- 1: the choice
def cursor_sprite():
    S=3; w,h=90,130
    def draw(d,S): d.polygon([(0,0),(0,h*.82*S),(w*.28*S,h*.64*S),(w*.46*S,h*S-1),(w*.66*S,h*.92*S),(w*.48*S,h*.58*S),(w*.86*S,h*.56*S)],fill=255)
    return piece(w,h,(52,40,34),draw,pad=18,seed=2)
def s1():
    d=dur_of(1,1.0)
    caps=[(0,two('Вы открыли','*чарт*',92,128)),(at(1,'все'),two('Все группы','*незнакомые*',92,112)),
          (at(1,'какую'),two('Какую включите','*первой?*',92,128))]
    cur=cursor_sprite(); stop=at(1,'какую')
    def fr():
        for i in frames_of(d):
            t=i/FPS; f=chart_frame(base); rows(f,NEW)
            u=ease((t-.5)/max(.5,stop-.5))
            put(f,cur,lerp(1010,760,u),lerp(1700,1060,u)+6*math.sin(t*3)*(u>=1))
            captions(f,t,caps); label(f,NOTE); yield f
    m=Mix(d); motif(m,.05)
    scene(1,d,fr(),'a1.mp3',m.save('f1.wav'))
# ---------- 2: rewind
def s2():
    d=dur_of(2,.55); back=at(2,'до'); last=at(2,'последн')
    caps=[(0,two('Запомните','*красную обложку*',88,96)),(back,two('Отмотаем','*назад*',92,120)),
          (last,two('Эта песня была','*последней*',88,128))]
    mv=back+.35; MV=1.5
    def fr():
        for i in frames_of(d):
            t=i/FPS; u=ease((t-mv)/MV); f=chart_frame(base,title=t<back)
            if u<=0: rows(f,NEW)
            elif u>=1: rows(f,OLD)
            else:
                for (a,an),(b,bn),y in ((NEW[1],OLD[1],SLOTS[1]),(NEW[2],OLD[2],SLOTS[2])):
                    put(f,card(a,an),CX,y,1-u); put(f,card(b,bn),CX,y,u)
                put(f,card('B',3 if u<.5 else 128),CX-26*math.sin(math.pi*u),lerp(SLOTS[3],SLOTS[0],u))
                put(f,card('R',128 if u<.5 else 3),CX+26*math.sin(math.pi*u),lerp(SLOTS[0],SLOTS[3],u))
            if t>=back: pill(f,540,578,'⏪  За минуту до этого' if False else 'За минуту до этого',ease((t-back)/.25),color=(255,248,236),fill=(52,40,34))
            if t>=last:   # ring around the red song
                ImageDraw.Draw(f).rounded_rectangle((CX-433,SLOTS[3]-106,CX+433,SLOTS[3]+106),40,outline=(196,48,36),width=10)
            captions(f,t,caps); label(f,NOTE); yield f
    m=Mix(d); rewind(m,mv-.1,MV+.1)
    scene(2,d,fr(),'a2.mp3',m.save('f2.wav'))
# ---------- 3: how the ranking appeared, then the swap
def disc(color,r=130):
    return piece(2*r,2*r,color,lambda d,S:d.ellipse((0,0,2*r*S-1,2*r*S-1),fill=255),seed=5)
def icon(kind):
    c=disc((253,242,220)); d=ImageDraw.Draw(c); x=y=c.width//2
    if kind=='head':
        d.arc((x-70,y-72,x+70,y+68),180,360,fill=INK,width=16)
        for sx in (-70,46): d.rounded_rectangle((x+sx,y-8,x+sx+24,y+62),11,fill=(253,106,18))
        d.line((x-62,y-2,x-62,y+10),fill=INK,width=14); d.line((x+62,y-2,x+62,y+10),fill=INK,width=14)
    elif kind=='dl': dl_icon(d,x,y,140,INK)
    return c
def s3():
    d=dur_of(3,.5); cut=snap(at(3,'для')-.15)
    step=[at(3,'сначала'),at(3,'выбирали'),at(3,'так',1)]
    rating=at(3,'рейтинг'); songs=at(3,'48')
    c1=[(0,two('Музыкальный','*эксперимент*',88,112)),(step[0],two('Сначала всё','выбирали *сами*',88,104)),
        (songs,two('*48 песен*','неизвестных групп',128,76)),(rating,two('Так появился','*рейтинг*',88,128))]
    sw=at(3,'перевернул'); mv=max(sw+1.1,at(3,'последней')-.1)
    c2=[(cut,two('Новым слушателям','показали *другое*',84,96)),(sw,two('Цифры','*перевернули*',92,128)),
        (at(3,'а',0) if False else mv+1.2,two('Последняя —','теперь *первая*',92,112))]
    ic_h,ic_d,ic_c=icon('head'),icon('dl'),disc((253,106,18))
    def tile(k):
        c=rrect(400,400,44,PAPER,seed=6).copy(); c.alpha_composite(cover(k,368),(56,56)); return c
    big_b,big_r=tile('B'),tile('R')
    X=330; Ys=(760,1110,1460)
    SY=[800,970,1140,1420]; LX,RX=310,800
    def fr():
        for i in frames_of(cut):
            t=i/FPS; f=base.copy(); dr=ImageDraw.Draw(f)
            # the trick itself while the narrator introduces it: the two songs trade places
            a=1-ease((t-step[0]+.25)/.3)
            if a>0:
                u=ease((t-1.0)/1.4)
                put(f,big_b,lerp(300,780,u),980-100*math.sin(math.pi*u),a)
                put(f,big_r,lerp(780,300,u),980+100*math.sin(math.pi*u),a)
                text_on(f,300,1330,'первая',60,alpha=a); text_on(f,780,1330,'последняя',60,alpha=a)
            for k,(sp,y,name) in enumerate(((ic_h,Ys[0],'слушают'),(ic_d,Ys[1],'скачивают'),(ic_c,Ys[2],'растёт счётчик'))):
                u=ease((t-step[k]+.1)/.35)
                if u<=0: continue
                if k:
                    top=Ys[k-1]+150
                    dr.line((X,top,X,top+40),fill=MUTE,width=10); dr.polygon([(X-24,top+34),(X+24,top+34),(X,top+62)],fill=MUTE)
                put(f,sp,X,y+20*(1-u),u)
                text_on(f,720,y+22,name,64,alpha=u)
                if k==2:
                    n=int(round(128*ease((t-step[2])/max(.6,rating-step[2]+.4))))
                    text_on(f,X,y+30,str(n),96,color=(255,248,236),font=B,alpha=u)
            captions(f,t,c1); label(f,NOTE); yield f
        for i in frames_of(d,cut):
            t=i/FPS; f=base.copy(); dr=ImageDraw.Draw(f)
            pill(f,LX,640,'До подмены',size=40)
            pill(f,RX,640,'Увидели новые',size=40,color=(255,248,236),fill=(196,48,36))
            for X0 in (LX,RX):
                for y,r in zip(SY,RANKS): dr.text((X0-246,y),r,font=B(40),fill=INK,anchor='mm')
                for k in range(3): dr.ellipse((X0-6,1250+k*26,X0+6,1262+k*26),fill=MUTE)
            for (k,n),y in zip(OLD,SY): put(f,mini(k,n),LX,y)
            fly=ease((t-sw-.1)/.8); u=ease((t-mv)/1.0)
            cnt=lambda y: (RX+100,y)
            if u>0:
                for j in (1,2):
                    put(f,mini(*OLD[j]),RX,SY[j],1-u); put(f,mini(*NEW[j]),RX,SY[j],u)
                put(f,mini('B',3),RX-30*math.sin(math.pi*u),lerp(SY[0],SY[3],u))
                put(f,mini('R',128),RX+30*math.sin(math.pi*u),lerp(SY[3],SY[0],u))
            else:
                put(f,mini(*OLD[1]),RX,SY[1]); put(f,mini(*OLD[2]),RX,SY[2])
                if fly<=0: put(f,mini('B',128),RX,SY[0]); put(f,mini('R',3),RX,SY[3])
                elif fly>=1: put(f,mini('B',3),RX,SY[0]); put(f,mini('R',128),RX,SY[3])
                else:
                    put(f,mini('B',None),RX,SY[0]); put(f,mini('R',None),RX,SY[3])
                    for num,a,b,side in ((128,SY[0],SY[3],1),(3,SY[3],SY[0],-1)):
                        px=RX+90+side*100*math.sin(math.pi*fly); py=lerp(a,b,fly)
                        pill(f,px,py,str(num),color=(255,248,236),fill=(253,106,18),size=66)
            captions(f,t,c2); label(f,NOTE+'. Числа условные'); yield f
    m=Mix(d)
    for k in range(3): click(m,step[k],.14)
    click(m,1.0,.12); click(m,sw+.1); click(m,sw+.9); click(m,mv+1.0,.14)
    scene(3,d,fr(),'a3.mp3',m.save('f3.wav'))
# ---------- 4: a real listener taps download
def s4():
    d=dur_of(4,1.2); tap=at(4,'видели')+.25
    caps=[(0,two('Люди настоящие,','цифры *подставные*',84,96)),(at(4,'как'),two('Кто останется','*наверху?*',92,128))]
    h=key_green('hand.png'); h=h.resize((int(h.width*760/h.height),760),Image.LANCZOS).rotate(24,Image.BICUBIC,expand=True)
    a=np.array(h.getchannel('A')); top=np.where((a>120).any(1))[0][0]
    tipx=int(np.where(a[top+6]>120)[0].mean()); tipy=top+10
    bx=CX-CARD_W//2+BTN[0]; by=SLOTS[0]
    def fr():
        for i in frames_of(d):
            t=i/FPS; f=chart_frame(base)
            done=t>=tap
            items=[('R',129 if done else 128)]+NEW[1:]
            for j,((k,n),y) in enumerate(zip(items,SLOTS)): put(f,card(k,n,highlight=(j==0 and done)),CX,y)
            inn=ease((t-(tap-.8))/.7); out=ease((t-tap-.45)/.7)
            if inn>0 and out<1:
                press=max(0,1-abs(t-tap)/.14)
                off=(1-inn)+out
                x=bx-tipx+560*off+4*press; y=by-tipy+900*off+26*(1-press)
                f.paste(h,(int(x),int(y)),h)
            if done:
                u=min(1,(t-tap)/.9)
                if u<1: pill(f,bx-40,by-110-60*u,'+1',1-u*u,color=(255,248,236),fill=(196,48,36),size=64)
            captions(f,t,caps); label(f,NOTE); yield f
    m=Mix(d); click(m,tap,.3); m.add(tap+.06,pluck(880,.1,.4))
    scene(4,d,fr(),'a4.mp3',m.save('f4.wav'))
# ---------- 5: some favourites come back
def s5():
    d=dur_of(5,.5); but=at(5,'но'); first=at(5,'первую'); then=at(5,'а'); dec=at(5,'решают')
    caps=[(0,two('Переворот повлиял','на *скачивания*',84,104)),(but,two('Некоторые фавориты','потом *вернулись*',80,104)),
          (first,two('Первое место','можно *подставить*',92,104)),(then,two('Что будет потом,','решают *слушатели*',84,100))]
    mv=at(5,'фаворит'); MV=2.2
    def state(f,u,dx=0):
        if u<1: put(f,card('F',None),CX+dx,lerp(SLOTS[2],SLOTS[3],u),1-u*u)
        put(f,card('C',None),CX+dx,SLOTS[3],ease((u-.6)/.4))
        put(f,card('R',None),CX+dx,SLOTS[0]); put(f,card('E',None),CX+dx,SLOTS[1])
        put(f,card('B',None),CX+dx-30*math.sin(math.pi*u),lerp(SLOTS[3],SLOTS[2],u))
    def fr():
        for i in frames_of(d):
            t=i/FPS; u=ease((t-mv)/MV); f=chart_frame(base,title=t<dec)
            # the same player opens again for the next listener
            o=ease((t-dec)/.35); b=ease((t-dec-.35)/.45)
            if o<=0: state(f,u)
            elif o<1: state(f,u,-1100*o*o)
            else: state(f,u,1100*(1-b))
            if t>=dec+.35: pill(f,540,578,'Новый слушатель',ease((t-dec-.35)/.3),color=(255,248,236),fill=(253,106,18))
            captions(f,t,caps); label(f,NOTE+'. Движение обложек иллюстративное'); yield f
    m=Mix(d); click(m,mv,.12); motif(m,dec+.3,.07)
    scene(5,d,fr(),'a5.mp3',m.save('f5.wav'))
def s6():
    d=2.6
    q=head([('Станет ли хитом',96),('*первое место?*',108)]); lay=layer(); lay.paste(q,(0,230))
    lg=Image.open('logo.png').convert('RGBA'); lg=lg.resize((620,int(lg.height*620/lg.width)),Image.LANCZOS)
    ov=layer(); ov.alpha_composite(lg,((W-lg.width)//2,950))
    ImageDraw.Draw(ov).text((W/2,950+lg.height+100),'Опросы',font=M(72),fill=INK,anchor='ms')
    def fr():
        for i in frames_of(d):
            t=i/FPS; f=base.copy(); put_pop(f,lay,t)
            if t>=.35: put_pop(f,ov,t-.35)
            ImageDraw.Draw(f).text((W/2,1874),'Источник: Salganik, Watts. Social Psychology Quarterly, 2008',font=M(28),fill=MUTE,anchor='ms')
            yield f
    m=Mix(d); motif(m,.15,.09)
    scene(6,d,fr(),None,m.save('f6.wav'))
SC={'1':s1,'2':s2,'3':s3,'4':s4,'5':s5,'6':s6}
for a in (sys.argv[1:] or list(SC)+['join']):
    if a=='join':
        vids=[f's{n}v.mp4' for n in SC]
        open('v.txt','w').write(''.join(f"file 's{n}v.mp4'\n" for n in SC))
        open('a.txt','w').write(''.join(f"file 's{n}.wav'\n" for n in SC))
        run(['-f','concat','-safe','0','-i','a.txt','-c:a','pcm_s16le','_voice.wav'])
        cuts=[];t=0
        for v in vids[:-1]: t+=length(v); cuts.append(t)
        total=t+length(vids[-1]); whoosh('_whoosh.wav',[cuts[1],cuts[4]],total)
        run(['-f','concat','-safe','0','-i','v.txt','-i','_voice.wav','-i','_whoosh.wav','-filter_complex',
          '[2:a]aformat=channel_layouts=stereo[w];[1:a][w]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
          '-map','0:v','-map','[a]','-c:v','copy','-ar','48000','-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart','svod_reels_hits.mp4'])
        print('total',round(total,2),'cuts',[round(c,2) for c in cuts])
    else: SC[a]()
