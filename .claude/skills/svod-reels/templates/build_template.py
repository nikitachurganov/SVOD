# Заготовка build.py для нового ролика (код-способ, как ролики про чарт, билеты, чулки).
# Положить в /home/user/<имя>/ рядом с art.py, reel.py, b.ttf, m.ttf, logo.png, words.json, a1.mp3..aN.mp3.
# dyn.py лежит уровнем выше (/home/user/dyn.py). Запуск: python3 build.py 1 2 3 4 join
import sys, math
sys.path.insert(0,'..')
from reel import *                       # at, dur_of, frames_of, scene, captions, two, Mix, click, motif, final ...
load_words()                              # words.json: {"1": [[слово, начало, конец], ...], ...}
base=flat_bg()                            # фон серии: персиковый (241,211,171) + едва заметное зерно
NOTE='Схема эксперимента'                 # помета внизу; «Художественная реконструкция» ставит плашку сама
NAME='svod_reels_<имя>.mp4'

# ---- сцена 1: вопрос зрителю
def s1():
    d=dur_of(1,1.0)                       # голос a1.mp3 + 0.1 + хвост
    caps=[(0,two('Строка один','*ключевое слово*',92,120)),
          (at(1,'слово'),two('Вторая мысль','*главное*',88,112))]     # смена титра на слове диктора
    m=Mix(d); motif(m,.05)                # тихий звук сцены
    def fr():
        for i in frames_of(d):
            t=i/FPS; f=base.copy()
            # ... нарисовать сцену: put(f, спрайт, cx, cy, alpha), ease((t-t0)/длит), pill(...), text_on(...)
            captions(f,t,caps); label(f,NOTE); yield f
    scene(1,d,fr(),'a1.mp3',m.save('f1.wav'))

# ---- последняя сцена: финальная карточка (СВОД)
def s_end(n):
    d=2.6
    q,ov=end_card(base,'logo.png',question=[('Вопрос зрителю',96),('*ключевое слово?*',108)],note='Источник: ...')
    def fr():
        for i in frames_of(d):
            t=i/FPS; f=base.copy(); put_pop(f,q,t)
            if t>=.35: put_pop(f,ov,t-.35)
            ImageDraw.Draw(f).text((W/2,1874),'Источник: ...',font=M(28),fill=MUTE,anchor='ms')
            yield f
    m=Mix(d); motif(m,.15,.09)
    scene(n,d,fr(),None,m.save(f'f{n}.wav'))

SC={'1':s1}                               # добавлять сцены: '2':s2, ..., str(N):lambda:s_end(N)
N=len(SC)
for a in (sys.argv[1:] or list(SC)+['join']):
    if a=='join': final(NAME,N,whoosh_at=[1])      # номера склеек со свистом (индексы в списке склеек)
    else: SC[a]()
