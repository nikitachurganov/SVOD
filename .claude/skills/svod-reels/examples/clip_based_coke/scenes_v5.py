# EXAMPLE: таблица сцен New Coke: клип, длительность, файл голоса, смещение голоса, титры (от, до, строки) + рисование титров.
# Времена титров здесь указаны для первой версии голоса, warp.make() пересчитывает их под слова реальной записи.
# build5.py исполняет только часть файла до строки `import warp` (шрифты, line(), cap(), таблица S).
import subprocess, json
from PIL import Image, ImageDraw, ImageFont
W,H=1080,1920
INK=(31,31,31); ACC=(194,65,12); MUTE=(95,99,104)
B=lambda s:ImageFont.truetype('b.ttf',s); M=lambda s:ImageFont.truetype('m.ttf',s)

def line(d,y,text,size,font=B):
    # words wrapped in *...* are drawn in the accent colour
    parts=text.split('*'); f=font(size)
    total=sum(d.textlength(p,font=f) for p in parts)
    assert total<=980,(text,total)
    x=(W-total)/2
    for i,p in enumerate(parts):
        d.text((x,y),p,font=f,fill=ACC if i%2 else INK,anchor='ls'); x+=d.textlength(p,font=f)

def cap(name,lines,recon=True,plate=False):
    im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im)
    total=sum(int(s*1.22) for _,s in lines)
    y=390-total//2
    if plate:
        d.rounded_rectangle((200,y-28,W-200,y+total+22),40,fill=(244,217,180,240))
    for t,s in lines:
        y+=int(s*1.22); line(d,y-int(s*.22),t,s)
    if recon and plate:
        d.rounded_rectangle((44,1826,640,1894),24,fill=(244,217,180,240))
    if recon:
        d.text((64,1842),'Художественная реконструкция',font=M(34),fill=(68,71,70))
    im.save(name); return name

# scene: clip, duration, voice file, voice offset, captions [(from,to,lines)]
S=[
 ('v1.mp4',8.0,'a1.mp3',.2,[(0,3.1,[('Почти *200 000* человек',76),('попробовали новый вкус',76)]),
                           (3.1,5.4,[('И на дегустациях',82),('он *победил*',82)]),
                           (5.4,8.0,[('Вы бы',108),('*поменяли рецепт?*',100)])]),
 ('v2.mp4',5.6,'a2.mp3',.3,[(0,3.2,[('Апрель 1985',96)]),
                           (3.2,5.6,[('Coca-Cola',96),('*поменяла*',104)])]),
 ('v3.mp4',6.5,'a3.mp3',.2,[(0,2.0,[('Телефон не умолкал',84)]),
                           (2.0,6.5,[('*1 500* звонков в день',84),('вместо привычных 400',72),('июнь 1985',48)])]),
 ('v4.mp4',4.4,'a4.mp3',.3,[(0,1.6,[('Через *79 дней*',104)]),
                           (1.6,4.4,[('Через *79 дней*',104),('старый рецепт вернули',70)])]),
 ('v5.mp4',9.4,'a5.mp3',.2,[(0,2.0,[('Тесты измерили',86),('вкус',86)]),
                           (2.0,3.2,[('Но не',90),('*привязанность*',90)]),
                           (3.2,6.7,[('Спрашивайте не только о том,',64),('что людям нравится',76)]),
                           (6.7,9.4,[('Но и о том, что они',76),('*боятся потерять*',90)])]),
]

import warp
for n,(clip,dur,vo,off,caps) in enumerate(S):
    f,_=warp.make(n+1,off,dur)
    S[n]=(clip,round(f(dur),2),vo,off,[(round(f(a),2),round(f(b),2),l) for a,b,l in caps])
    print(n+1,S[n][1],[x[:2] for x in S[n][4]])
