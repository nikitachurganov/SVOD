"""Drawing kit for SVOD reels (1080x1920): colours, fonts, accent-markup headlines, bottom label,
background, cut-paper pieces with a soft shadow to the lower right, put/text helpers.
Needs b.ttf (Google Sans bold) and m.ttf (Google Sans medium) in the working directory."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
W,H=1080,1920
INK=(31,31,31); ACC=(194,65,12); ORANGE=(253,106,18); MUTE=(95,99,104); CARD=(251,236,208); BROWN=(138,92,64)
PAPER=(253,242,220)            # card / sheet colour on the peach background
BG=(241,211,171)               # series background, measured on the first two reels
B=lambda s:ImageFont.truetype('b.ttf',s); M=lambda s:ImageFont.truetype('m.ttf',s)
def line(d,y,text,size,font=B):
    """Centred line; words wrapped in *...* are drawn in the accent colour. Must fit in 980 px."""
    parts=text.split('*'); f=font(size)
    total=sum(d.textlength(p,font=f) for p in parts)
    assert total<=980,(text,total)          # shorten the text instead of shrinking the font
    x=(W-total)/2
    for i,p in enumerate(parts):
        d.text((x,y),p,font=f,fill=ACC if i%2 else INK,anchor='ls'); x+=d.textlength(p,font=f)
def layer(): return Image.new('RGBA',(W,H),(0,0,0,0))
def head(lines):
    """Headline block centred around y=390. lines = [(text,size),...]; returns an RGBA layer."""
    im=layer(); d=ImageDraw.Draw(im)
    y=390-sum(int(s*1.22) for _,s in lines)//2
    for t,s in lines: y+=int(s*1.22); line(d,y-int(s*.22),t,s)
    return im
def label(frame,text):
    """Bottom note (reconstruction / source / 'numbers are illustrative'). Always at the very bottom."""
    d=ImageDraw.Draw(frame)
    if text.startswith('Художественная'):      # on a busy generated frame the label gets a plate
        d.rounded_rectangle((44,1826,64+int(d.textlength(text,font=M(34)))+20,1894),24,fill=(244,217,180))
    d.text((64,1842),text,font=M(34),fill=(68,71,70))
def flat_bg(color=BG,grain=1.7,seed=3):
    """Background of the series: a flat peach with very light grain (std about 1.7 levels, no blotches).
    The first reels measure std 1-2.5. A heavier paper texture (std 4, soft blotches) looked wrong;
    grain=0 is acceptable (user approved the flat version for stockings and tickets)."""
    a=np.zeros((H,W,3))+np.array(color,float)
    if grain:
        rnd=np.random.default_rng(seed)
        a+=rnd.normal(0,1,(H,W))[:,:,None]*np.array([grain*.9,grain,grain*1.3])[None,None,:]
    return Image.fromarray(np.uint8(np.clip(a,0,255)),'RGB')
def sprite(w,h,draw,pad=40,shadow=70):
    S=3
    m=Image.new('L',(w*S,h*S),0); draw(ImageDraw.Draw(m),S)
    m=m.resize((w,h),Image.LANCZOS)
    return m,pad,shadow
def piece(w,h,color,draw,pad=40,shadow=70,seed=1):
    """A cut-paper piece: 3x supersampled mask, tiny paper noise, soft shadow to the lower right."""
    m,_,_=sprite(w,h,draw)
    out=Image.new('RGBA',(w+pad*2,h+pad*2),(0,0,0,0))
    sh=Image.new('L',out.size,0); sh.paste(m.point(lambda v:v*shadow//255),(pad+10,pad+14))
    sh=sh.filter(ImageFilter.GaussianBlur(9))
    s=Image.new('RGBA',out.size,(80,45,20,0)); s.putalpha(sh); out.alpha_composite(s)
    rnd=np.random.default_rng(seed)
    a=np.array(color,float)[None,None,:]+rnd.normal(0,4,(h,w))[:,:,None]
    body=Image.fromarray(np.uint8(np.clip(a,0,255)),'RGB').convert('RGBA'); body.putalpha(m)
    out.alpha_composite(body,(pad,pad))
    return out
def rrect(w,h,r,color,**k):
    return piece(w,h,color,lambda d,S:d.rounded_rectangle((0,0,w*S-1,h*S-1),r*S,fill=255),**k)
def person(h,color,seed=1):
    w=int(h*.62)
    def draw(d,S):
        r=h*.2*S; cx=w*S/2
        d.ellipse((cx-r,0,cx+r,2*r),fill=255)
        d.rounded_rectangle((0,h*.46*S,w*S-1,h*S-1),w*.46*S,fill=255)
    return piece(w,h,color,draw,pad=max(8,h//5),seed=seed)
def put(frame,sp,cx,cy,alpha=1.0):
    if alpha<=0: return
    x=int(round(cx-sp.width/2)); y=int(round(cy-sp.height/2))
    m=sp.getchannel('A')
    if alpha<1: m=m.point(lambda v:int(v*alpha))
    frame.paste(sp,(x,y),m)
def text_on(frame,cx,y,t,size,color=INK,font=M,alpha=1.0):
    if alpha<=0: return
    l=layer(); ImageDraw.Draw(l).text((cx,y),t,font=font(size),fill=color+(int(255*alpha),),anchor='ms')
    frame.paste(l,(0,0),l)
def pill(f,cx,cy,text,alpha=1.0,color=INK,fill=(253,242,220),size=46):
    """Rounded tag, used for 'before / after', '+1', counters."""
    if alpha<=0: return
    l=layer(); d=ImageDraw.Draw(l); w=d.textlength(text,font=B(size))
    d.rounded_rectangle((cx-w/2-34,cy-size*.85,cx+w/2+34,cy+size*.85),int(size*.8),fill=fill+(int(255*alpha),))
    d.text((cx,cy),text,font=B(size),fill=color+(int(255*alpha),),anchor='mm'); f.paste(l,(0,0),l)
def end_card(base,logo='logo.png',question=None,note=None,logo_y=950):
    """Final card pieces: returns (question_layer, logo_layer). Draw the note at y=1874 yourself or pass note."""
    q=head(question) if question else None
    lg=Image.open(logo).convert('RGBA'); lg=lg.resize((620,int(lg.height*620/lg.width)),Image.LANCZOS)
    ov=layer(); ov.alpha_composite(lg,((W-lg.width)//2,logo_y))
    ImageDraw.Draw(ov).text((W/2,logo_y+lg.height+100),'Опросы',font=M(72),fill=INK,anchor='ms')
    if note: ImageDraw.Draw(base).text((W/2,1874),note,font=M(28),fill=MUTE,anchor='ms')
    return q,ov
def key_green(path):
    """Cut an object shot on a green screen (or a transparent PNG) down to its bounding box."""
    src=Image.open(path)
    if src.mode=='RGBA' and src.getextrema()[3][0]<10:
        al=src.getchannel('A'); return src.crop(al.point(lambda v:255 if v>40 else 0).getbbox())
    a=np.array(src.convert('RGB'),np.float32); r,g,b=a[...,0],a[...,1],a[...,2]
    ex=g-np.maximum(r,b); al=np.clip((90-ex)/60,0,1); g2=np.minimum(g,np.maximum(r,b)+8)
    out=np.dstack([r,g2,b,al*255]).astype(np.uint8)
    im=Image.fromarray(out,'RGBA'); return im.crop(im.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox())
