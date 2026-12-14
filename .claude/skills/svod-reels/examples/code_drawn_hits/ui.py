# EXAMPLE: интерфейс «плеера» для ролика про чарт: карточки песен с обложкой и счётчиком скачиваний, мини-версия, раскладка слотов.
# Берёт art.py (piece, rrect, put...). Обложки red.png и blue.png — сгенерированные картинки, остальные рисует filler().
import numpy as np
from PIL import Image, ImageDraw
from art import *
BG=(246,214,172)
RED_C=(196,48,36); BLUE_C=(38,96,160); PAPER=(253,242,220); STRIP=(214,190,160)
def square_cover(path,size):
    im=Image.open(path).convert('RGB'); s=min(im.size)
    im=im.crop(((im.width-s)//2,(im.height-s)//2,(im.width+s)//2,(im.height+s)//2)).resize((size,size),Image.LANCZOS)
    return im
def filler(kind,size):
    cols={'A':((214,170,92),(244,222,170)),'C':((126,128,92),(196,190,150)),'E':((150,116,140),(214,188,200)),'F':((122,142,140),(190,206,198))}
    a,b=cols[kind]; im=Image.new('RGB',(size,size),a); d=ImageDraw.Draw(im); s=size
    if kind=='A': d.ellipse((s*.18,s*.18,s*.82,s*.82),fill=b); d.ellipse((s*.36,s*.36,s*.64,s*.64),fill=a)
    elif kind=='C':
        for k in range(3): d.rounded_rectangle((s*.14,s*(.2+k*.23),s*.86,s*(.33+k*.23)),s*.06,fill=b)
    elif kind=='E': d.polygon([(s*.5,s*.14),(s*.88,s*.82),(s*.12,s*.82)],fill=b)
    else:
        for x in (.18,.53):
            for y in (.18,.53): d.rounded_rectangle((s*x,s*y,s*(x+.29),s*(y+.29)),s*.07,fill=b)
    return im
COVERS={}
def load():
    for k,p in (('R','red.png'),('B','blue.png')): COVERS[k]=square_cover(p,400)
    for k in 'ACEF': COVERS[k]=filler(k,400)
def cover(k,size):
    c=COVERS[k].resize((size,size),Image.LANCZOS).convert('RGBA')
    m=Image.new('L',(size,size),0); ImageDraw.Draw(m).rounded_rectangle((0,0,size-1,size-1),size//9,fill=255); c.putalpha(m); return c
def dl_icon(d,x,y,s,color):
    w=max(3,int(s*.13))
    d.line((x,y-s*.5,x,y+s*.18),fill=color,width=w)
    d.line((x-s*.28,y-s*.1,x,y+s*.2),fill=color,width=w); d.line((x+s*.28,y-s*.1,x,y+s*.2),fill=color,width=w)
    d.line((x-s*.42,y+s*.45,x+s*.42,y+s*.45),fill=color,width=w)
_cache={}
CARD_W,CARD_H=850,196
BTN=(CARD_W-150,CARD_H//2)   # button centre inside the card body
def card(k,count,highlight=False):
    key=('c',k,count,highlight)
    if key in _cache: return _cache[key]
    c=rrect(CARD_W,CARD_H,34,PAPER,seed=3).copy(); P=40
    cv=cover(k,164); c.alpha_composite(cv,(P+16,P+16))
    d=ImageDraw.Draw(c)
    seed=sum(map(ord,k)); w1=250+seed%5*22; w2=160+seed%7*18
    d.rounded_rectangle((P+214,P+56,P+214+w1,P+92),16,fill=STRIP)
    d.rounded_rectangle((P+214,P+114,P+214+w2,P+140),12,fill=(230,210,184))
    bx,by=P+BTN[0],P+BTN[1]
    if count is not None:
        d.rounded_rectangle((bx-122,by-52,bx+126,by+52),44,fill=(253,106,18) if highlight else (240,220,190))
        col=(255,248,236) if highlight else INK
        dl_icon(d,bx-72,by,56,col); d.text((bx+34,by),str(count),font=B(62),fill=col,anchor='mm')
    _cache[key]=c; return c
MINI_W,MINI_H=420,150
def mini(k,count):
    key=('m',k,count)
    if key in _cache: return _cache[key]
    c=rrect(MINI_W,MINI_H,28,PAPER,seed=4).copy(); P=40
    c.alpha_composite(cover(k,122),(P+14,P+14))
    d=ImageDraw.Draw(c)
    if count is not None:
        dl_icon(d,P+206,P+75,54,INK); d.text((P+320,P+75),str(count),font=B(70),fill=INK,anchor='mm')
    _cache[key]=c; return c
SLOTS=[720,950,1180,1480]   # rows 1, 2, 3 and 48
RANKS=['1','2','3','48']
def chart_frame(base,title=True):
    f=base.copy(); d=ImageDraw.Draw(f)
    if title: d.text((540,578),'ЧАРТ  ·  48 песен',font=M(46),fill=MUTE,anchor='mm')
    for y,r in zip(SLOTS,RANKS): d.text((96,y),r,font=B(66),fill=INK,anchor='mm')
    for k in range(3): d.ellipse((88,1296+k*26,104,1312+k*26),fill=MUTE); d.ellipse((592,1296+k*26,608,1312+k*26),fill=MUTE)
    return f
CX=600
