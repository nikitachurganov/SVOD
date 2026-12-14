import { createRequire } from 'node:module';
import { readFile,readdir } from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/Nikit/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root='D:/Git/study/SVOD/artifacts/product-hunt';
const browser=await chromium.launch({headless:true,executablePath:'C:/Users/Nikit/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe'});
const page=await browser.newPage();
try{
 for(const [folder,file,width,height] of [['gallery','gallery-preview.jpg',1270,1240],['source/video-samples','video-check.jpg',1440,1840]]){
   const names=(await readdir(`${root}/${folder}`)).filter(n=>n.endsWith('.png'));
   let cells='';for(const name of names){const b=(await readFile(`${root}/${folder}/${name}`)).toString('base64');cells+=`<div><img src="data:image/png;base64,${b}"><p>${name}</p></div>`;}
   await page.setViewportSize({width,height});await page.setContent(`<meta charset="UTF-8"><style>body{margin:0;padding:24px;background:#ece9e3;font-family:'Segoe UI',sans-serif}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}img{width:100%;display:block;border-radius:8px}p{font-size:15px;margin:6px 0;color:#6b625a}</style><div class="grid">${cells}</div>`);
   await page.screenshot({path:`${root}/${file}`,type:'jpeg',quality:90});
 }
}finally{await browser.close();}
