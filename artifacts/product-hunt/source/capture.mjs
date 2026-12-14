import { context,browser,survey } from './session.mjs';
import { writeFile } from 'node:fs/promises';
const dir='D:/Git/study/SVOD/artifacts/product-hunt';
const origin='http://127.0.0.1:5189';
const page=await context.newPage();
const begun=Date.now();
const clips=[];
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const pause=ms=>page.waitForTimeout(ms);
const stamp=()=> (Date.now()-begun)/1000;
const snap=async name=>{await pause(700);await page.screenshot({path:`${dir}/screens/${name}.png`,animations:'disabled'}); console.log('SCREEN',name);};
const goto=async (path,ready)=>{await page.goto(origin+path); await ready(); await pause(900);};
const move=async loc=>{const b=await loc.boundingBox();if(b) await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:20});await pause(180);};
const click=async loc=>{await move(loc);await loc.click();};
async function cursor(){await page.evaluate(()=>{if(document.querySelector('#demo-cursor'))return;const el=document.createElement('div');el.id='demo-cursor';el.style.cssText='position:fixed;left:1200px;top:800px;width:18px;height:18px;border:3px solid #ff8100;background:#ffffffbb;border-radius:50%;box-shadow:0 2px 6px #0002;pointer-events:none;z-index:2147483647;transform:translate(-50%,-50%);';document.body.appendChild(el);document.addEventListener('mousemove',e=>{el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';});});}
try {
 await goto('/surveys',()=>page.getByText('Недавние исследования',{exact:true}).waitFor({timeout:60000}));
 await snap('01-home');
 let start=stamp();await cursor();await move(page.getByRole('button',{name:'Новое исследование',exact:true}));await pause(2600);clips.push({name:'home',start,end:stamp(),title:'Исследования в одном пространстве',subtitle:'Вопросы, ответы и выводы — рядом с командой'});

 await goto('/surveys/create',()=>page.locator('.ai-composer textarea').waitFor({timeout:60000}));
 await cursor();start=stamp();
 const input=page.locator('.ai-composer textarea');await click(input);
 await input.pressSequentially('Хочу узнать, как клиенты оценивают доставку и что можно улучшить. Составь короткий опрос.',{delay:32});
 await pause(700);await click(page.getByRole('button',{name:'Отправить',exact:true}));
 await page.getByRole('button',{name:'Применить изменения',exact:true}).waitFor({timeout:20000});
 await pause(1200);await click(page.getByRole('button',{name:'Применить изменения',exact:true}));
 await pause(1800);await page.mouse.move(1410,870,{steps:10});await snap('02-ai-builder');
 await pause(2000);clips.push({name:'builder',start,end:stamp(),title:'Начните с исследовательской задачи',subtitle:'ИИ предложит вопросы. Вы решаете, что применить.'});
 await click(page.getByRole('button',{name:'Сохранить',exact:true}));await pause(1200);

 await goto(`/surveys/${survey.id}/results/overview`,()=>page.getByText('78% участников положительно оценили доставку.',{exact:false}).waitFor({timeout:60000}));
 await snap('03-analytics');await cursor();start=stamp();await pause(3000);
 await click(page.getByRole('tab',{name:'Вопросы',exact:true}));
 await page.getByText('Как вы оцениваете последнюю доставку?',{exact:false}).first().waitFor();await pause(1800);
 await page.mouse.move(1410,870,{steps:10});await snap('04-questions');await pause(2200);
 clips.push({name:'analytics',start,end:stamp(),title:'От ответов — к понятным выводам',subtitle:'Графики по вопросам и ИИ-резюме со ссылками на данные'});

 await goto('/surveys/templates',()=>page.getByRole('button',{name:/Лояльность клиентов — NPS/}).waitFor({timeout:60000}));
 await snap('05-templates');await cursor();start=stamp();await move(page.getByRole('button',{name:/Лояльность клиентов — NPS/}));await pause(3000);
 clips.push({name:'templates',start,end:stamp(),title:'Не начинайте с пустого листа',subtitle:'Готовые шаблоны NPS, CSAT, CES, SUS и UEQ'});

 await goto('/profile?tab=integrations',()=>page.getByText('MCP-подключения',{exact:true}).waitFor({timeout:60000}));
 await page.getByText('Claude',{exact:true}).waitFor();await snap('06-mcp');await cursor();start=stamp();await pause(4000);
 clips.push({name:'mcp',start,end:stamp(),title:'Подключите привычный ИИ через MCP',subtitle:'Создавайте исследования и сохраняйте анализ из ИИ-чата'});
 await writeFile(`${dir}/source/clips.json`,JSON.stringify({clips,errors},null,2));
 console.log('CLIPS',JSON.stringify(clips));console.log('ERRORS',JSON.stringify(errors));
} catch(e){await page.screenshot({path:`${dir}/screens/capture-error.png`});console.log('BODY',(await page.locator('body').innerText()).slice(-5000));throw e;}
finally {const video=page.video();await context.close();await video.saveAs(`${dir}/video/source-recording.webm`);await browser.close();}
