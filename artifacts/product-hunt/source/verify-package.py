from pathlib import Path
from PIL import Image
import json,subprocess,zipfile
root=Path(__file__).resolve().parents[1]
ffmpeg=next((root/'.tools/imageio_ffmpeg/binaries').glob('ffmpeg*.exe'))
timeline=json.loads((root/'source/video-timeline.json').read_text())
checks=[]
for path in sorted((root/'gallery').glob('*.png')):
    with Image.open(path) as im: assert im.size==(1270,760),path
    assert path.stat().st_size<2_000_000
    checks.append({'file':str(path.relative_to(root)),'size':path.stat().st_size,'dimensions':[1270,760]})
with Image.open(root/'logo/svod-logo-240.png') as im: assert im.size==(240,240)
with Image.open(root/'logo/svod-symbol-transparent-1024.png') as im:
    assert im.mode=='RGBA' and im.getextrema()[3][0]==0
info=subprocess.run([str(ffmpeg),'-hide_banner','-i',str(root/'video/svod-product-hunt-ru.mp4'),'-f','null','-'],capture_output=True,text=True)
assert info.returncode==0,info.stderr
print('\n'.join(line for line in info.stderr.splitlines() if 'Duration:' in line or 'Video:' in line))
samples=root/'source/video-samples';samples.mkdir(exist_ok=True)
for i,(name,start,duration) in enumerate(timeline['segments']):
    when=start+duration*.55
    subprocess.run([str(ffmpeg),'-y','-loglevel','error','-ss',str(when),'-i',str(root/'video/svod-product-hunt-ru.mp4'),'-frames:v','1',str(samples/f'{i:02}-{name}.png')],check=True)
def stamp(s):
    ms=round(s*1000);h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);sec,ms=divmod(ms,1000)
    return f'{h:02}:{m:02}:{sec:02},{ms:03}'
clips={c['name']:c for c in json.loads((root/'source/clips.json').read_text(encoding='utf-8'))['clips']}
subs=[]
for i,(name,start,duration) in enumerate(timeline['segments'],1):
    label='СВОД — от вопроса до вывода.' if name=='intro' else 'Создайте исследование: surveys.svodservice.ru' if name=='outro' else clips[name]['title']+'\n'+clips[name]['subtitle']
    subs.append(f'{i}\n{stamp(start)} --> {stamp(start+duration)}\n{label}\n')
(root/'video/svod-product-hunt-ru.srt').write_text('\n'.join(subs),encoding='utf-8-sig')
report={'gallery':checks,'video_duration':timeline['duration'],'video_decode':'passed','transparent_logo_alpha':'passed'}
(root/'source/validation.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
files=[root/'README.md',*sorted((root/'logo').glob('*')),*sorted((root/'gallery').glob('*.png')),root/'video/svod-product-hunt-ru.mp4',root/'video/svod-product-hunt-ru.srt',root/'video/video-cover.png']
with zipfile.ZipFile(root/'SVOD-Product-Hunt-RU.zip','w',zipfile.ZIP_DEFLATED) as z:
    for path in files:z.write(path,path.relative_to(root))
print('Packaged',len(files),'files;',round(timeline['duration'],1),'seconds')
