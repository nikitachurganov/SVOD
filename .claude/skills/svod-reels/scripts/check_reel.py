#!/usr/bin/env python3
"""Проверка готового ролика СВОД по эталону v4 (кола и перепись).

Запуск в песочнице:  python3 check_reel.py out.mp4 [--asr] [--sheet sheet.jpg]
Нужны ffmpeg/ffprobe, numpy, Pillow; с --asr ещё faster-whisper.
Печатает строки OK / WARN / FAIL и контактный лист. Код возврата 1, если есть FAIL.
Пороги взяты из замеров эталонов (references/standard.md).
"""
import json, re, subprocess, sys
import numpy as np
from PIL import Image

path = sys.argv[1]
use_asr = '--asr' in sys.argv
sheet = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else 'sheet.jpg'
bad = []


def sh(cmd):
    return subprocess.run(cmd, shell=True, capture_output=True, text=True).stdout


def say(level, text):
    print(f'{level:5} {text}')
    if level == 'FAIL':
        bad.append(text)


# 1. Формат
pr = json.loads(sh(f'ffprobe -v error -show_streams -show_format -of json "{path}"'))
v = next(s for s in pr['streams'] if s['codec_type'] == 'video')
a = next((s for s in pr['streams'] if s['codec_type'] == 'audio'), None)
dur = float(pr['format']['duration'])
num, den = v['r_frame_rate'].split('/')
fps = float(num) / float(den)
say('OK' if (v['width'], v['height']) == (1080, 1920) else 'FAIL', f"размер {v['width']}x{v['height']} (нужно 1080x1920)")
say('OK' if abs(fps - 30) < 0.01 else 'FAIL', f'{fps:.2f} кадр/с (нужно 30)')
say('OK' if v['codec_name'] == 'h264' else 'FAIL', f"видео {v['codec_name']}")
say('OK' if a and a['codec_name'] == 'aac' and a['sample_rate'] == '48000' else 'FAIL',
    f"звук {a and a['codec_name']} {a and a['sample_rate']} Гц")
say('OK' if 20 <= dur <= 62 else 'WARN', f'длительность {dur:.1f} с (ориентир 20–60, эталоны 28 и 41)')

# 2. Громкость
out = sh(f'ffmpeg -nostats -i "{path}" -vn -af ebur128=peak=true -f null - 2>&1')
tail = out[out.rfind('Summary'):]
I = float(re.search(r'I:\s+(-?[\d.]+) LUFS', tail).group(1))
LRA = float(re.search(r'LRA:\s+([\d.]+) LU', tail).group(1))
pk = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', tail).group(1))
say('OK' if abs(I + 14) <= 0.7 else 'FAIL', f'громкость {I} LUFS (эталон −14,0 ± 0,7)')
say('OK' if pk <= -1.0 else 'FAIL', f'пик {pk} дБ (не выше −1,0)')
say('OK' if LRA <= 2.5 else 'WARN', f'разброс громкости {LRA} LU (эталон 1,1–1,7)')

# 3. Паузы: длиннее 0,45 с допустимы только в хвосте перед финалом
sil = sh(f'ffmpeg -nostats -i "{path}" -vn -af silencedetect=noise=-35dB:d=0.15 -f null - 2>&1')
st = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', sil)]
du = [float(x) for x in re.findall(r'silence_duration: ([\d.]+)', sil)]
long_ = [(s, d) for s, d in zip(st, du) if d > 0.45 and s > 0.5 and s < dur - 4.5]
say('OK' if not long_ else 'FAIL', 'длинных пауз внутри речи нет (>0,45 с)' if not long_ else f'длинные паузы внутри речи: {long_}')
mid = [d for s, d in zip(st, du) if 0.5 < s < dur - 4.5]
if mid:
    say('OK' if 0.15 <= np.mean(mid) <= 0.35 else 'WARN', f'средняя пауза {np.mean(mid):.2f} с, пауз {len(mid)} (эталон 0,16–0,28)')

# 4. Монтаж
cuts = [float(x) for x in re.findall(r'pts_time:([\d.]+)', sh(
    f'ffmpeg -nostats -i "{path}" -vf "select=\'gt(scene,0.18)\',metadata=print:file=-" -an -f null - 2>/dev/null'))]
per_min = len(cuts) / dur * 60
say('OK' if 5 <= per_min <= 15 else 'WARN', f'склеек {len(cuts)} ({per_min:.1f} в минуту, эталон 10); моменты: {[round(c, 1) for c in cuts]}')
shots = np.diff([0] + cuts + [dur])
say('OK' if shots.max() <= 9.5 else 'WARN', f'самый длинный план {shots.max():.1f} с (эталоны 6,9 и 9,3; длиннее 9,5 скучно)')


# 5. Фон и финальная карточка
def grab(t):
    subprocess.run(f'ffmpeg -v error -y -ss {t} -i "{path}" -frames:v 1 /tmp/_f.png', shell=True)
    return np.array(Image.open('/tmp/_f.png').convert('RGB')).astype(float)


f1 = grab(0.8)
for nm, (x0, y0, x1, y1) in {'верх слева': (60, 30, 500, 150), 'низ слева': (60, 1750, 500, 1850)}.items():
    r = f1[y0:y1, x0:x1].reshape(-1, 3)
    med, sd = np.median(r, 0), r.std(0)
    ok = np.all(np.abs(med - [241, 211, 171]) <= 8) and sd.max() <= 3.0
    say('OK' if ok else 'WARN', f'фон {nm}: {med.astype(int).tolist()} разброс {sd.round(1).tolist()} (эталон 241,211,171 / 1–2,5)')
f2 = grab(dur - 0.15)
r = f2[30:150, 60:500].reshape(-1, 3)
med, sd = np.median(r, 0), r.std(0)
card_ok = 244 <= med[0] <= 249 and 203 <= med[1] <= 216 and 155 <= med[2] <= 177 and sd.max() <= 1.0
say('OK' if card_ok else 'WARN',
    f'финальная карточка: фон {med.astype(int).tolist()} разброс {sd.round(1).tolist()} '
    '(эталоны: кола 247,214,175; перепись 246,205,158; ровный, без зерна)')

# 6. Темп речи
if use_asr:
    from faster_whisper import WhisperModel
    segs, _ = WhisperModel('small', device='cpu', compute_type='int8').transcribe(path, language='ru', word_timestamps=True)
    w = [(x.start, x.end) for s in segs for x in s.words]
    span = w[-1][1] - w[0][0]
    wps = len(w) / span
    say('OK' if 2.4 <= wps <= 3.1 else 'WARN', f'темп речи {wps:.2f} слова/с, слов {len(w)} (эталон 2,6–2,9)')
    say('OK' if w[0][0] <= 0.3 else 'WARN', f'первое слово на {w[0][0]:.2f} с (эталон 0,0–0,1)')

# 7. Контактный лист для глаз: 20 кадров равными шагами
subprocess.run(f'ffmpeg -v error -y -i "{path}" -vf "fps=20/{dur:.2f},scale=180:320,tile=5x4" -frames:v 1 -q:v 6 {sheet}', shell=True)
print(f'лист: {sheet} (смотреть глазами: титры не на объекте, пометы внизу, нет зелёной каймы)')
print('ИТОГ:', 'есть FAIL' if bad else 'FAIL нет')
sys.exit(1 if bad else 0)
