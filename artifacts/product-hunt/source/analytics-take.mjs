import { createServer } from 'vite';
import { writeFile,readFile } from 'node:fs/promises';
process.env.VITE_API_URL='https://api.demo.invalid';
const server=await createServer({root:'D:/Git/study/SVOD',server:{host:'127.0.0.1',port:5190,strictPort:true,watch:{ignored:['**/artifacts/**','**/storybook-static/**']}}});await server.listen();
const { context,browser,results }=await import('./session.mjs');
results.first_response_at='2026-12-05T03:00:00Z';
const page=await context.newPage();const begun=Date.now();const dir='D:/Git/study/SVOD/artifacts/product-hunt';
try{
 await page.goto('http://127.0.0.1:5190/surveys/study-one/results/overview',{waitUntil:'domcontentloaded',timeout:60000});
 await page.getByText('78% участников положительно оценили доставку.',{exact:false}).waitFor({timeout:60000});
 await page.waitForTimeout(1000);
 const start=(Date.now()-begun)/1000;
 await page.waitForTimeout(2200);
 await page.getByText('78% участников положительно оценили доставку.',{exact:false}).scrollIntoViewIfNeeded();
 await page.waitForTimeout(900);
 await page.screenshot({path:dir+'/screens/03-analytics.png',animations:'disabled'});
 await page.waitForTimeout(3500);
 await page.getByRole('tab',{name:'Вопросы',exact:true}).click();
 await page.waitForTimeout(1400);
 await page.screenshot({path:dir+'/screens/04-questions.png',animations:'disabled'});
 await page.waitForTimeout(3000);
 const end=(Date.now()-begun)/1000;
 const meta=JSON.parse(await readFile(dir+'/source/clips.json','utf8'));
 Object.assign(meta.clips.find(c=>c.name==='analytics'),{start,end,source:'analytics-recording.webm'});
 await writeFile(dir+'/source/clips.json',JSON.stringify(meta,null,2));
 console.log('Analytics take',start,end);
}finally{const video=page.video();await context.close();await video.saveAs(dir+'/video/analytics-recording.webm');await browser.close();await server.close();}
