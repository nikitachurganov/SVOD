// Run from this directory. node scene.cjs [frame indices...] or pipe stdout to ffmpeg (RGBA).
const fs=require('node:fs'), {transformSync}=require('esbuild')
const {createCanvas,Path2D}=require(process.env.CANVAS_MODULE || process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas')
const original=fs.readFileSync('../../../src/shared/ui/survey/arkady.ts','utf8')
// Inject the pose at render time. The production paths, glasses and gradients stay intact.
const source=original.replace('const state = pose(time, distance);','const state = time;')
 .replace('103 - a.height','103 - Math.max(232, a.height) - Math.abs(a.roll)*.77')
 .replace('drawFace(g, state);','g.save();g.resetTransform();staticFeet(state.f,state.numb);g.restore();drawFace(g, state);')
const mod={}
new Function('module','Path2D','staticFeet',transformSync(source,{loader:'ts',format:'cjs'}).code)(mod,Path2D,staticFeet)
const {drawArkady}=mod.exports
const W=1080,H=1920, scene=createCanvas(W,H), bg=createCanvas(W,H), hero=createCanvas(1440,1120)
const {PI,sin,cos,max,min,exp,abs}=Math
let g=bg.getContext('2d')
function group(x,y,r,body,sx=1,sy=sx){g.save();g.translate(x,y);g.rotate(r);g.scale(sx,sy);body();g.restore()}
function paint(c,s,w){if(c){g.fillStyle=c;g.fill()}if(s){g.lineJoin=g.lineCap='round';g.lineWidth=w;g.strokeStyle=s;g.stroke()}}
function box(x,y,w,h,r,c,s,l){g.beginPath();g.roundRect(x,y,w,h,r);paint(c,s,l)}
function oval(x,y,rx,ry,c,s,l){g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*PI);paint(c,s,l)}
function path(d,c,s,w){const p=new Path2D(d);if(c){g.fillStyle=c;g.fill(p)}if(s){g.lineCap=g.lineJoin='round';g.lineWidth=w;g.strokeStyle=s;g.stroke(p)}return p}
function stops(a,cs){cs.forEach((v,i)=>a.addColorStop(i/(cs.length-1),v));return a}
const vert=(a,b,...c)=>stops(g.createLinearGradient(0,a,0,b),c), horiz=(a,b,...c)=>stops(g.createLinearGradient(a,0,b,0),c)
function spot(x,y,r,...c){return stops(g.createRadialGradient(x,y,0,x,y,r),c)}
function shadow(x,y,w,h,c='#69302544'){group(x,y,0,()=>oval(0,0,w,w,spot(0,0,w,c,'#75361b00')),1,h/w)}
function cast(f,blur=16,y=7,x=5,c='#68341f3d'){g.save();g.shadowColor=c;g.shadowBlur=blur*2;g.shadowOffsetX=2*x;g.shadowOffsetY=2*y;f();g.restore()}
const milk='#fffcf0', dark='#453035', sea='#2e807c'
function room(){
 g.scale(2,2)
 box(0,0,540,960,0,vert(0,670,'#ffebc8','#fbd5ac','#d29778'))
 for(let y=-55;y<630;y+=94)for(let x=-22;x<540;x+=94){
  const teal=y>260
  box(x,y,92,92,5,teal?vert(y,y+92,'#cae9d8','#a6d7ce'):vert(y,y+92,'#fff0d6','#ffe3bd'))
  box(x+5,y+1,81,1.5,1,'#ffffff68')
 }
 box(0,314,540,10,3,vert(314,324,'#dbf3df','#78bdb0','#65a99e'))
 box(0,595,540,31,2,vert(595,625,'#8dc6b8','#5faaa8','#559698'))
 path('M60 0H330L540 240V550Z','#fffbea46')
 path('M384 0H540V180Z','#fffcdf54')
 box(0,610,540,350,0,vert(610,960,'#d39576','#f3bd93','#ffdab2'))
 for(let j=-4;j<=4;j++)path('M'+(270+j*108)+' 610L'+(270+j*245)+' 970',null,'#b3684933',2)
 for(let y of [626,687,778,917])box(0,y,540,2,1,'#b36c4c30')
 // Tufted bath mat
 cast(()=>oval(242,774,299,107,'#419b98'),10,5)
 oval(242,768,299,107,vert(660,870,'#60bbb1','#86d7c6'))
 for(let j of [0,6])oval(242,768,278-j*1.7,94-j,null,'#fff6d999',j?2:4)
 // Bath behind a gathered, patterned curtain
 shadow(48,642,137,24)
 box(-84,464,213,173,32,horiz(-20,130,'#fffae9','#fffcf2','#becaca'))
 cast(()=>box(-50,460,189,29,14,vert(460,489,'#fffff6','#eae9d9')),7,5)
 box(-10,52,170,7,3,vert(52,59,'#f9ddaf','#ab724c'))
 oval(157,55,9,10,'#b7805a')
 for(let x=6;x<155;x+=34)oval(x,69,7,19,null,'#b7805a',4)
 const fabric='M-10 77Q10 70 28 78Q48 88 64 78Q80 69 98 77Q126 84 146 76C151 213 99 341 108 490Q89 504 69 494Q53 486 31 497Q8 507 -12 494Z'
 cast(()=>path(fabric,'#fff5db'))
 g.save();g.clip(new Path2D(fabric))
 for(let i=0;i<7;i++)for(let j=0;j<3;j++){
  group(12+j*58+16*(i%2),113+i*59,.45*sin(i+j),()=>{
   if((i+j)%2)path('M0 -21 Q4 -21 5 -6 Q22 -8 20 -3 Q20 0 8 5 Q15 23 9 20 L0 10 Q-14 23 -13 17 L-8 5 Q-29 -6 -18 -6 L-5 -6 Q-3 -21 0 -21','#60b6ac')
   else {path('M-6 14 Q-27 -2 -12 -7Q-9 -16 -3 -12Q4 -19 9 -10Q23 -7 7 14Z','#f3a277')
    for(let k=-1;k<=1;k++)path('M0 10L'+(k*9)+' -5',null,'#fff5da',1.5)}
   oval(25,18,3,3,'#e5af7e')
  },.87)
 }
 for(let x of [-18,34,94])path('M'+x+' 70l-27 440h55l24 -440Z',horiz(x-13,x+36,'#9b604700','#9455302e','#fffdea66','#fffdea00'))
 g.restore()
 // Wooden shelf and trailing plant
 cast(()=>box(366,205,202,15,7,vert(205,220,'#e2a36e','#c57c4d')))
 for(let i=0;i<2;i++){
  box(477-i*4,185-i*18,78,19,9,i?'#f58355':'#f9af7f')
  box(485-i*4,189-i*18,48,3,1,'#fff3c868')
 }
 shadow(411,204,36,6)
 for(let i=-3;i<=3;i++)group(415,164,i*.38,()=>{
  const h=54+18*cos(i*4)
  path('M0 4Q-32 '+(-h*.91)+' 0 '+(-h)+'Q30 '+(-h*.85)+' 0 4',i%2?'#3b9581':'#62b88e')
  path('M0 0L0 '+(-h*.68),null,'#216e5b66',2)
 })
 path('M383 159L389 195Q391 205 402 205H430Q442 205 443 193L449 159Z',horiz(383,449,'#fff8df','#fce8cb','#ddb18e'))
 box(379,155,73,11,5,milk)
 path('M404 155Q370 136 373 202T351 262',null,'#418a70',3)
 for(let i=0;i<7;i++)group(373-(i/6)**4*21,170+i*15,(i%2?-.88:.85)+i*.09,()=>oval(0,10,7,13,i%2?'#338770':'#66ae7a'))
 // Roll and paper
 box(163,370,10,65,5,'#b9825c')
 box(165,397,53,8,4,'#a4674f')
 cast(()=>box(177,371,56,60,8,horiz(177,233,'#fcf2df','#fffdf1')))
 oval(230,401,17,30,'#edd7bb');oval(230,401,8,15,'#92624a')
 path('M175 400H213V438Q213 455 202 459L169 455Q176 451 175 437Z',vert(400,458,'#fffbef','#f8e6d1'))
 g.setLineDash([3,3]);path('M177 426H211',null,'#dcb999',1);g.setLineDash([])
 // Clock
 cast(()=>oval(253,172,67,67,'#91533c'))
 oval(251,168,67,67,vert(100,231,'#df9f6b','#b86d49'))
 oval(251,168,58,58,vert(110,225,'#eacbaa','#fffbeb','#fff6da'))
 for(let i=0;i<12;i++)group(251,168,i*PI/6,()=>box(-1.6,-51,3.2,i%3?5:10,1.6,'#ad7653'))
 // Toilet in three-quarter view
 shadow(373,668,181,38,'#67392888')
 cast(()=>box(374,354,139,189,23,horiz(374,513,'#fffdf3','#f9f3e6','#c1ccca')))
 box(385,343,112,12,6,'#e6e9de')
 box(430,339,33,7,3,'#979e9a')
 box(368,348,151,23,11,vert(348,371,'#ffffff','#f0f0e2','#d7dcd5'))
 box(480,380,21,6,3,'#fffdf4')
 // raised lid
 group(411,546,.15,()=>{
  box(-53,-207,103,214,51,horiz(-54,50,'#ffffff','#cfd7d2','#9db2b6'))
  box(-58,-207,94,211,47,horiz(-58,36,'#fffcf2','#fbf7ea','#e6eae2'))
  box(-46,-191,70,177,35,horiz(-46,24,'#c7d4d1','#f4f4e9'))
 })
 const china=horiz(166,469,'#fffef7','#fffdf5','#f2f0e8','#bbcacd')
 path('M282 571Q321 590 301 637Q287 665 306 671Q389 687 454 667Q464 661 453 643Q445 622 468 569Z',horiz(288,462,'#f6f7ee','#d7dedd','#afbec0'))
 path('M166 550C167 597 210 634 313 632Q423 631 460 591Q475 576 474 548Z',china)
 path('M174 560Q320 601 471 558L465 574Q325 610 180 577Z','#67809338')
 oval(320,555,159,35,horiz(160,480,'#fffcf2','#e1e6e2','#a3b6b9'))
 oval(320,546,159,34,milk)
 oval(316,543,124,23,vert(520,566,'#7f979d','#c8d6d5'))
 oval(317,551,103,14,'#a6d5d0')
 // Bath duck
 shadow(55,696,53,11)
 group(54,676,.08,()=>{
  path('M-40 -13Q-18 -1 -5 -12C25 -29 45 4 22 17Q-30 36 -40 -13',vert(-15,22,'#ffdd52','#f6a622'))
  oval(-8,4,16,8,'#ffce42')
  oval(15,-17,19,19,spot(9,-29,33,'#fff48c','#ffbe22'))
  oval(20,-20,2.6,3.1,dark);oval(36,-12,10,5,'#eb6626')
 })
}
room()


const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)}
const mix=(x,y,t)=>x+(y-x)*t
function key(t,frames){let [last,v]=frames[0];for(let [f,a] of frames.slice(1)){if(t<f)return mix(v,a,ease((t-last)/(f-last)));last=f;v=a}return v}
function clock(t){
 const a=ease((t-.05)/1.52)
 group(251,168,0,()=>{
  for(let [r,h,w,c] of [[-1.1,30,6,dark],[.7+a*2*PI,43,4,dark],[2.5+t*PI/4,47,2,'#ee6341']])group(0,0,r,()=>box(-w/2,-h,w,h+6,w/2,c))
  oval(0,0,5,5,'#e56f45')
 })
}
const hc=hero.getContext('2d')
const snow=createCanvas(303,122),sg=snow.getContext('2d'),im=sg.createImageData(303,122)
function staticFeet(f,power){
 if(power<.001)return
 let seed=f*27993+1
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 for(let y=0;y<122;y++){
  const line=rand()*22
  for(let x=0;x<303;x++){
   const k=(y*303+x)*4,v=rand()**1.85*289+line*.45
   im.data[k]=v+13;im.data[k+1]=v+12;im.data[k+2]=v+26
   im.data[k+3]=255*ease((y-112+power*78+rand()*22+sin(x*.07+f)*3)/25)
  }
 }
 sg.putImageData(im,0,0)
 hc.save();hc.globalCompositeOperation='source-atop';hc.imageSmoothingEnabled=false
 hc.drawImage(snow,0,1120-122*3,1440,366)
 for(let i=0;i<8;i++){
  hc.fillStyle=['#a5fff18a','#ff869772','#ffffff99'][i%3]
  hc.fillRect(rand()*1250,1120-rand()*power*190,rand()*130+30,3+rand()*6)
 }
 hc.restore()
}
function hand(x,y,r=17){
 cast(()=>oval(x,y,r,r,spot(x-r*.5,y-r*.6,r*1.6,'#ffe099','#ffb23b','#f39024')),4,2,1,'#aa431639')
}
function phone(t,swipe){
 group(0,0,-.24+.085*swipe,()=>{
  cast(()=>box(-29,-54,58,108,11,horiz(-29,29,'#25323c','#4f5863','#23222e')),5,3)
  box(-29,-54,54,104,10,vert(-54,50,'#505264','#282a3c'))
  box(-25,-50,26,27,7,'#36374a')
  for(let [x,y] of [[-17,-42],[-7,-31]]){oval(x,y,5.6,5.6,'#191826','#777783',.8);oval(x-1,y-1,2,2,'#547385')}
  oval(-6,-43,2.4,2.4,'#ffe2b2')
  path('M-8 9Q-2 -3 4 9',null,'#898998',4)
  hand(23,26-swipe*28,14)
 })
}
function ticks(x,y,r,p,c){
 group(x,y,r,()=>{for(let i=-1;i<=1;i++)group(0,0,i*.53,()=>box(-2.8,-25,5.6,17,3,c))},p)
}
function bolt(x,y,r,p){
 group(x,y,r,()=>path('M0 0L10 -19L-2 -17L9 -36',null,'#fffae5',5),p)
}
function frame(f){
 const t=f/30,E=(a,b)=>ease((t-a)/(b-a)),P=(a,b,c,d)=>E(a,b)-E(c,d),K=(...a)=>key(t,a)
 const numb=P(1.37,1.79,7.15,7.68)
 const shock=P(1.57,1.73,2.09,2.3),prep=P(2.42,2.74,2.75,2.94)
 const away=P(2.8,3.38,6.53,7.01), panic=P(4.22,4.51,6.48,6.95)
 const tremor=(P(1.49,1.69,2.26,2.55)+P(3.43,3.69,4.32,4.48)+panic*.8)
 const swipe=P(.03,.19,.27,.39)+P(.62,.77,.88,1.06)+P(1.13,1.27,1.31,1.47)
 const breath=sin(t*PI/2)
 const down=P(1.9,2.1,2.43,2.85)+P(3.39,3.63,4.4,4.56)
 const hide=P(1.61,2.07,7.32,7.76)
 const x=K([0,283],[2.42,283],[2.79,267],[3.32,251],[3.62,254],[3.97,262],[4.4,263],[4.72,241],[5.06,243],[5.52,291],[5.88,282],[6.24,250],[6.51,254],[7,283])
 const y=K([0,550],[2.75,550],[2.98,488],[3.35,706],[4.4,706],[4.69,777],[5.13,777],[5.45,807],[6.53,807],[6.83,485],[7.02,550],[7.15,539],[7.29,550])
 const s=K([0,.87],[2.74,.87],[3.35,1.03],[4.39,1.03],[4.72,1.17],[5.45,1.25],[6.52,1.25],[7.02,.87])
 const tilt=K([0,-3],[1.56,-3],[1.78,4],[2.14,-9],[2.65,-4],[3.16,4],[3.42,-3],[3.72,0],[4.16,10],[4.43,14],[4.78,-17],[5.05,-13],[5.54,16],[5.95,-7],[6.18,-11],[6.58,2],[6.83,-7],[7.11,4],[7.44,0],[7.95,-3])+tremor*sin(t*53)*1.5
 const h=K([0,230],[1.55,230],[1.78,249],[2.19,225],[2.41,232],[2.75,197],[2.98,259],[3.26,241],[3.37,193],[3.56,243],[3.71,233],[4.23,249],[4.46,239],[4.74,195],[5.03,231],[5.3,247],[5.48,199],[5.69,245],[6.09,224],[6.32,230],[6.53,193],[6.76,253],[6.95,237],[7.04,193],[7.2,240],[7.39,230])+2*breath+sin(t*45)*tremor*2
 const turn=K([0,-.81],[1.58,-.81],[1.8,0],[2.2,-.55],[2.59,-.3],[3.03,0],[3.58,-.34],[4.26,-.59],[4.72,-.83],[5.45,.62],[5.95,-.41],[6.19,0],[7.45,0],[7.91,-.81])
 const blink=[.47,1.51,2.74,3.37,4.74,5.49,6.36,7.03,7.59].reduce((v,b)=>v+P(b-.074,b,b+.035,b+.12),0)
 const left=K([0,0],[2.85,0],[3.11,17],[3.35,0],[3.83,0],[4.22,41],[4.41,38],[4.67,0],[5.41,0],[5.71,22],[6.04,0],[6.63,0],[6.82,23],[7.02,0])
 const right=K([0,0],[2.95,0],[3.24,33],[3.48,0],[4.5,0],[4.89,47],[5.07,41],[5.46,0],[6.1,0],[6.25,12],[6.49,0])
 const spread=K([0,0],[4.02,0],[4.47,-12],[4.76,12],[5.2,-7],[5.51,14],[5.92,0])
 const a={f,numb,height:225+(h-225)*(h<225?.38:1),lean:tilt*1.81,roll:tilt,turn:turn*.86,eyesX:turn*13+K([0,-3],[1.45,-3],[1.69,1],[1.97,-7],[2.26,11],[2.55,0],[4.64,0],[5.05,15],[5.57,-13],[6.04,1],[7.38,1],[7.68,-3]),
 eyesY:8*(1-hide)+down*15-shock*7-panic*4+swipe*4,blink,lag:breath+2.7*sin(t*15)*panic,
 left:{x:-102-spread+sin(62*t)*tremor*3,lift:left},right:{x:102+spread+sin(67*t)*tremor*3,lift:right}}
 hc.resetTransform();hc.clearRect(0,0,1440,1120);hc.scale(4,4)
 // drawArkady locates the origin using the physical canvas width and height.
 hc.translate(-540,-840);drawArkady(hc,a,0)
 hc.resetTransform()
 g=scene.getContext('2d')
 g.resetTransform();g.scale(2,2)
 const zoom=1+.088*P(1.65,4.65,6.52,7.39)
 group(270,520,0,()=>{
  g.translate(-270,-520);g.drawImage(bg,0,0,540,960)
  clock(t)
  shadow(289,550,145,25,'#4e302854')
  const floor=K([0,702],[3.35,706],[4.4,706],[4.69,777],[5.13,777],[5.45,807])
  if(away){g.save();g.globalAlpha=away;shadow(x,floor,204,36,'#283b3c70');g.restore()}
  group(x,y,0,()=>{
   for(let foot of [a.left,a.right]){
    g.save();g.globalAlpha=max(0,1-foot.lift/45-abs(floor-y)*away/60-abs(550-y)*(1-away)/60)
    shadow(foot.x,0,69,13,'#442d3299');g.restore()
   }
   const wave=sin(t*19)*panic
   const phX=max((80-x)/s,-124-28*hide+13*wave)
   const phY=-58-43*hide-42*panic-wave*26+swipe*3+tilt*1.4+109*P(4.37,4.65,5.09,5.36)+88*P(5.81,6.03,6.34,6.66)
   const rx=min((502-x)/s,140+13*shock+9*panic+12*wave)
   const ry=-52-shock*68-88*panic+wave*31-tilt*1.6
   cast(()=>g.drawImage(hero,-180,-280,360,280),10,10,5,'#72371932')
   hand(rx,ry)
   group(phX,min(-54,phY),-.4*hide+.47*wave,()=>phone(t,swipe),.92)
   if(shock>.01)ticks(104,-205,.74,shock,'#f37136')
   if(tremor>.02)for(let side of [-1,1]){
    let lift=side===-1?left:right
    bolt(side*162,-6-lift,side*1.29,tremor*(.9+.15*sin(t*41)))
    bolt(side*162,-29-lift,side*.88,tremor*(.65+.18*cos(t*51)))
   }
  },s)
 },zoom)
 return scene
}
async function render(){
 if(process.argv.length>2){for(const i of process.argv.slice(2))fs.writeFileSync('frame'+i+'.jpg',frame(+i).toBuffer('image/jpeg',94));return}
 for(let f=0;f<240;f++){
  if(!process.stdout.write(Buffer.from(frame(f).data())))await new Promise(r=>process.stdout.once('drain',r))
 }
}
if (require.main === module) render()
module.exports = { frame }

