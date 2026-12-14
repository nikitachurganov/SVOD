import { context,browser } from './session.mjs';
const page=await context.newPage();
page.on('pageerror',e=>console.log('PAGE ERROR:',e.message));
page.on('requestfailed',r=>console.log('REQUEST FAILED',r.url(),r.failure()));
page.on('console',m=>{ if(m.type()==='error') console.log('CONSOLE',m.text().slice(0,200)); });
try {
 await page.goto('http://127.0.0.1:5189/surveys');
 await page.getByText('Недавние исследования',{exact:true}).waitFor({timeout:60000}).catch(()=>{});
 console.log((await page.locator('body').innerText()).slice(0,3500));
 await page.screenshot({path:'D:/Git/study/SVOD/artifacts/product-hunt/screens/home.png'});
 await page.goto('http://127.0.0.1:5189/surveys/create');
 await page.locator('.ai-composer textarea').waitFor({timeout:60000}).catch(()=>{});
 console.log('CREATE:',(await page.locator('body').innerText()).slice(0,3000));
 await page.screenshot({path:'D:/Git/study/SVOD/artifacts/product-hunt/screens/create.png'});
} finally { await context.close(); await browser.close(); }

