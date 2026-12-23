/** Isolated browser checks against local builds. Every request is intercepted. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { preview } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const landing = path.resolve(process.env.LANDING_DIST || '../Landing/dist');
const site = 'https://svodservice.ru';
const service = 'https://surveys.svodservice.ru';
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE });
const server = await preview({configFile:false, build:{outDir:'storybook-static'},preview:{host:'127.0.0.1',port:0}});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const local = server.resolvedUrls.local[0];
  const transfers = [];
  let internal = false, demo = 'error', tags = 0;
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.href.startsWith(local)) return route.continue();
    if (url.hostname === 'mc.yandex.ru') {
      tags++;
      return route.fulfill({ contentType:'application/javascript', body:`
        const queue = window.ym.a;
        window.events = [];
        window.ym = (id, method, ...args) => {
          if(method==='getClientID') args[0]('77777');
          else window.events.push([method,...args.slice(0,2)]);
        };
        queue.forEach(args=>window.ym(...args));` });
    }
    if (url.origin === service && url.pathname === '/analytics-session.html')
      return route.fulfill({path:path.resolve('public/analytics-session.html')});
    if (url.origin === service && url.pathname === '/api/auth/analytics-status')
      return route.fulfill({ json:{excluded:internal} });
    if (url.origin === service) return route.fulfill({body:'service'});
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/api/public/demo/transition') {
      transfers.push(req.postDataJSON());
      return route.fulfill({status:204});
    }
    if (url.pathname === '/api/public/demo/generate') {
      if (demo==='error') return route.fulfill({status:429,json:{detail:'Проверка ошибки'}});
      if (demo==='fallback') return route.fulfill({json:{}});
      return route.fulfill({json:{draft_id:'demo-test',title:'Тест',questions:[{text:'Вопрос',type:'text'}]}});
    }
    const file = path.join(landing,url.pathname,url.pathname.endsWith('/')?'index.html':'');
    if (!file.startsWith(landing+path.sep) || !fs.existsSync(file)) return route.abort();
    return route.fulfill({path:file});
  });
  for (const theme of process.env.LANDING_ONLY ? [] : ['light','dark']) {
    await page.setViewportSize({width:theme==='light'?720:375,height:760});
    for (const state of ['excluded','paused','failure','shared']) {
      await page.goto(local+'iframe.html?viewMode=story&id=profile-analytics--'+state+'&globals=theme:'+theme);
      const section=page.locator('html[data-theme="'+theme+'"] #storybook-root section.profile-page__section');
      await section.waitFor();
      assert.equal(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
      if (state==='shared') assert.equal(await section.locator('button').count(),0);
      else {
        await section.locator('button').click();
        if (state==='failure') await section.getByRole('alert').waitFor();
        else await section.getByText(state==='excluded'?'Исключение временно отключено':'Этот браузер исключён из аналитики').waitFor();
      }
    }
  }
  await page.setViewportSize({width:1280,height:850});
  await page.goto(site+'/?utm_source=test&utm_campaign=first#ai');
  await page.waitForFunction(()=>window.events?.some(e=>e[0]==='hit'));
  const hits=()=>page.evaluate(()=>window.events.filter(e=>e[0]==='hit').map(e=>e[1]));
  const goals=()=>page.evaluate(()=>window.events.filter(e=>e[0]==='reachGoal'));
  assert.deepEqual(await hits(),[site+'/']);
  for (const step of ['error','fallback','real']) {
    demo=step;
    await page.fill('#prompt','Проверка '+step);
    await page.press('#prompt','Enter');
    const dialog=page.getByRole('dialog');
    await dialog.waitFor();
    if(step==='real') {
      await page.waitForFunction(()=>window.events.some(e=>e[1]==='demo_generated'));
      assert.deepEqual(await goals(),[['reachGoal','demo_generated',{page:'/',page_type:'home',position:'hero',input_type:'own'}]]);
      const recorded=await page.evaluate(()=>{
        const original=window.ym;
        window.ym=(...args)=>{original(...args)};
        document.querySelector('.survey-modal__foot button').click();
        return window.events.filter(e=>e[0]==='reachGoal').map(e=>e[1]);
      });
      assert.deepEqual(recorded,['demo_generated','demo_continue']);
      await page.waitForURL(service+'/demo/**');
    } else {
      await dialog.getByText(step==='error'?'Проверка ошибки':'Создать опрос в сервисе',{exact:true}).waitFor();
      assert.deepEqual(await goals(),[]);
      await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
      await dialog.waitFor({state:'hidden'});
    }
  }
  assert.equal(transfers[0].client_id,'77777');
  assert.equal(transfers[0].button,'demo_continue');
  assert(!JSON.stringify(transfers).includes('Проверка'));
  await page.goto(site+'/studies/nps/');
  await page.waitForFunction(()=>window.events?.length);
  await page.locator('a[data-position="hero"]').first().click();
  await page.waitForURL(service+'/surveys/templates**');
  assert.equal(transfers[1].source,'test');
  assert.equal(transfers[1].page,'/studies/nps/');
  assert.equal(transfers[1].entry,'/');
  assert.equal(transfers[1].button,'create_template');
  await page.goto(site+'/');
  await page.waitForFunction(()=>window.events?.length);
  await page.evaluate(()=>{
    document.addEventListener('click',event=>event.preventDefault(),true);
    for(const a of document.querySelectorAll('header .login, a[data-position="pricing"]')) a.click();
  });
  const clicks=await goals();
  assert.deepEqual(clicks.map(([,goal,params])=>[goal,params.position,params.button]),
    ['register','choose_plus','choose_pro','choose_package'].map(button=>['service_click','pricing',button]));
  await page.context().addCookies([{name:'svod_internal',value:'1',domain:'.svodservice.ru',path:'/'}]);
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert.equal(await page.evaluate(()=>window.events.at(-1)[0]),'destruct');
  await page.context().clearCookies({name:'svod_internal'});
  const before=tags;
  internal=true;
  await page.addInitScript(()=>{ if(location.host==='surveys.svodservice.ru') localStorage.setItem('access_token','test'); });
  await page.goto(site+'/');
  await page.waitForFunction(()=>!document.querySelector('iframe[src*="analytics-session"]'));
  assert.equal(await page.evaluate(()=>typeof window.ym),'undefined');
  assert.equal(tags,before);
  await page.context().addCookies([{name:'svod_internal',value:'1',domain:'.svodservice.ru',path:'/'}]);
  await page.goto(site+'/tools/nps-calculator/');
  assert.equal(tags,before);
  assert.deepEqual(errors,[]);
  console.log('PASS profile, session gate, pageviews, demo, CTA, first touch');
} finally {
  await browser.close();
  server.httpServer.close();
}
