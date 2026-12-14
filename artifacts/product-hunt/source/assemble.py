from pathlib import Path
import json,subprocess
root=Path(__file__).resolve().parents[1]
ffmpeg=next((root/'.tools/imageio_ffmpeg/binaries').glob('ffmpeg*.exe'))
video=root/'video'
segments=video/'segments'
segments.mkdir(exist_ok=True)
meta=json.loads((root/'source/clips.json').read_text(encoding='utf-8'))
def run(args):
    result=subprocess.run([str(ffmpeg),'-y','-hide_banner','-loglevel','error',*args],capture_output=True,text=True)
    if result.returncode: raise RuntimeError(result.stderr)
enc=['-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-r','30','-an','-movflags','+faststart']
timeline=[]
offset=0
def card(name,duration):
    global offset
    output=segments/(name+'.mp4')
    run(['-loop','1','-i',str(video/(name+'.png')),'-t',str(duration),'-vf',f'fade=t=in:st=0:d=0.25,fade=t=out:st={duration-.25}:d=0.25',*enc,str(output)])
    timeline.append((name,offset,duration));offset+=duration
    return output
files=[card('intro',3)]
for c in meta['clips']:
    speed=1.6 if c['name']=='builder' else 1
    duration=(c['end']-c['start'])/speed
    output=segments/(c['name']+'.mp4')
    source=video/c.get('source','source-recording.webm')
    graph=f'[0:v]setpts=(PTS-STARTPTS)/{speed},scale=1440:900,fps=30[v];[1:v][v]overlay=240:130:shortest=1,fade=t=in:st=0:d=0.15,fade=t=out:st={duration-.15}:d=0.15[out]'
    run(['-ss',str(c['start']),'-t',str(c['end']-c['start']),'-i',str(source),'-loop','1','-i',str(video/f'bg-{c["name"]}.png'),'-filter_complex',graph,'-map','[out]','-t',str(duration),*enc,str(output)])
    files.append(output);timeline.append((c['name'],offset,duration));offset+=duration
    print('Encoded',c['name'],round(duration,2),flush=True)
files.append(card('outro',3.5))
manifest=segments/'concat.txt'
manifest.write_text('\n'.join("file '"+p.as_posix()+"'" for p in files),encoding='utf-8')
run(['-f','concat','-safe','0','-i',str(manifest),'-c','copy','-movflags','+faststart',str(video/'svod-product-hunt-ru.mp4')])
(root/'source/video-timeline.json').write_text(json.dumps({'duration':offset,'segments':timeline},indent=2),encoding='utf-8')
print('Finished',round(offset,2),'seconds',flush=True)
