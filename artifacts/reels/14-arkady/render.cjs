const { spawn } = require('node:child_process')
const ffmpeg=process.env.FFMPEG || '../../product-hunt/.tools/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe'
const input=spawn(process.execPath,['scene.cjs'],{stdio:['ignore','pipe','inherit']})
const encoder=spawn(ffmpeg, ['-loglevel','warning','-stats','-y','-f','rawvideo','-pix_fmt','rgba','-s','1080x1920','-r','30','-i','pipe:0','-an','-c:v','libx264','-threads','6','-crf','17','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart','silent.mp4'],{stdio:['pipe','ignore','inherit']})
input.stdout.pipe(encoder.stdin)
for (const child of [input,encoder]) child.on('exit',code=>{if(code)process.exitCode=1})

