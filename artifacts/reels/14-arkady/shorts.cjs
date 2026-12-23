// From this directory: node shorts.cjs [preview|instagram|shorts]
const {frame} = require('./scene.cjs')
const {createCanvas,GlobalFonts} = require(process.env.CANVAS_MODULE || process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas')
const {spawn}=require('node:child_process'), {once}=require('node:events')
const fs=require('node:fs')
const ffmpeg=process.env.FFMPEG || '../../product-hunt/.tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
GlobalFonts.registerFromPath('C:/Windows/Fonts/seguibl.ttf','Title')
const video=createCanvas(1080,1920), c=video.getContext('2d')
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const ink='#301f20', accent='#be440e'
const editions = new Map([
 ['instagram', ['Инсту', 'Arkady-Instagram-Reels']],
 ['shorts', ['Shorts', 'Arkady-YouTube-Shorts']],
 ['threads', ['Threads', 'Arkady-Shorts-Reels']]
])
const mode=process.argv[2] || 'threads'
const [platform,filename]=editions.get(mode==='preview'?'threads':mode)
const lines=[
 [0, [['Когда зашёл в туалет',73],['на пять минут',76,accent],['и открыл '+platform+'.',73]]],
 [3.4,[['Проведём быстрый опрос.',61],['Много тут таких?',79,accent,true]]],
 [5.8,[['Наберём 1 000 лайков —',67,accent],['проведём полноценное',65],['исследование.',70]]],
 [9.05,[['Выясним, на какой',71],['минуте перестают',71],['работать ноги.',80,accent]]]
]
function eyes(x,y){
 for(const dx of [-23,23]){
  c.beginPath();c.ellipse(x+dx,y,20,30,0,0,Math.PI*2);c.fillStyle='#fffcf4';c.fill()
  c.strokeStyle='#4b3131';c.lineWidth=3;c.stroke()
  c.beginPath();c.ellipse(x+dx-7,y+3,11,17,0,0,Math.PI*2);c.fillStyle=ink;c.fill()
  c.beginPath();c.arc(x+dx-10,y-4,4,0,Math.PI*2);c.fillStyle='#fff';c.fill()
 }
}
function draw(i){
 const t=i/30, stage=t/1.5
 const offset=Math.round(365-535*(smooth((stage-2.52)/1.93)-smooth((stage-6.02)/1.29)))
 c.fillStyle='#ffebc8';c.fillRect(0,0,1080,1920)
 const original=frame(i/1.5)
 c.drawImage(original,0,offset)
 if(offset<0){
  c.drawImage(original,0,1919,1080,1,0,1920+offset,1080,-offset)
  const floor=c.createLinearGradient(0,1770,0,1920)
  floor.addColorStop(0,'#ffddb800');floor.addColorStop(1,'#ffddb8')
  c.fillStyle=floor;c.fillRect(0,1770,1080,150)
 }
 const fade=c.createLinearGradient(0,0,0,615)
 fade.addColorStop(0,'#ffe2b7');fade.addColorStop(.74,'#ffebc8');fade.addColorStop(.82,'#ffebc8f8');fade.addColorStop(1,'#ffebc800')
 c.fillStyle=fade;c.fillRect(0,0,1080,615)
 const [start,rows]=lines.findLast(([s])=>s<=t)
 c.save()
 const reveal=start?smooth((t-start+.033)/.127):1
 c.globalAlpha=reveal;c.translate(0,12*(1-reveal))
 c.textBaseline='middle';c.textAlign='center'
 rows.forEach(([text,size,color,emoji],k)=>{
  c.font=size+'px Title'
  while(c.measureText(text).width>(emoji?735:844))c.font=(--size)+'px Title'
  const y=368+(k-(rows.length-1)/2)*87
  const x=521-(emoji?56:0)
  c.fillStyle=color||ink;c.fillText(text,x,y)
  if(emoji)eyes(x+c.measureText(text).width/2+68,y+6)
 })
 c.restore()
 return video
}
async function main(){
 if(process.argv[2]==='preview'){
  const sheet=createCanvas(1280,1138)
  for(const [j,i] of [0,65,123,155,183,229,285,328].entries())sheet.getContext('2d').drawImage(draw(i),j%4*320,Math.floor(j/4)*569,320,569)
  fs.writeFileSync('shorts-preview.jpg',sheet.toBuffer('image/jpeg',96))
  return
 }
 const out=spawn(ffmpeg,['-v','error','-y','-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-r','30','-i','pipe:0','-i','Arkady.mp4','-map','0:v','-map','1:a','-af','asetrate=32000,aresample=48000,apad,atrim=duration=12,loudnorm=I=-14:TP=-1.6:LRA=4,volume=-0.8dB','-ar','48000','-c:a','aac','-b:a','192k','-c:v','libx264','-threads','5','-crf','17','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',filename+'.mp4'],{stdio:['pipe','ignore','inherit']})
 for(let i=0;i<360;i++){
  const picture=draw(i)
  if(i===80)fs.writeFileSync(filename+'-cover.jpg',picture.toBuffer('image/jpeg',96))
  if(!out.stdin.write(Buffer.from(picture.data())))await once(out.stdin,'drain')
 }
 out.stdin.end()
 process.exitCode=(await once(out,'exit'))[0]
}
main()

