from pathlib import Path
root = Path(__file__).resolve().parents[3]
out = root / 'artifacts/product-hunt'
for folder in ['logo', 'gallery', 'screens', 'video', 'source']:
    (out / folder).mkdir(parents=True, exist_ok=True)
original = (root / 'scripts/test-research-workflow.mjs').read_text(encoding='utf-8')
base = original[original.index("const timestamp ="):original.index("const page = await context.newPage();")]
base = base.replace("'2026-11-10T10:00:00Z'", "'2026-12-11T03:00:00Z'")
base = base.replace("const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });", "const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: output + '/video/raw', size: { width: 1440, height: 900 } } });")
base = base.replace("localStorage.setItem('svod.design', 'new');", "localStorage.setItem('svod.design', 'new'); localStorage.setItem('svod.design-update-seen:v1:tester','1'); localStorage.setItem('svod.release-announcement-seen:mcp-2026-12-11:tester','1');")
base = base.replace("emailVerified: true, createdAt: timestamp, role: 'admin'", "emailVerified: true, createdAt: timestamp, role: 'admin', onboarding: { surveyCompleted: true, needsSurvey: false, tourStatus: 'completed', tourStep: null }")
base = base.replace("const method = request.method();", "const method = request.method();")
base = base.replace("const request = route.request();", "const request = route.request(); if (/^https:\\/\\/(api.iconify.design|api.unisvg.com|api.simplesvg.com)\\//.test(request.url())) return route.continue();")
base = base.replace("if (path === '/auth/me')", """if (url.pathname.endsWith('/mcp/connections')) return reply({url:'https://surveys.svodservice.ru/api/mcp',connections:[{id:'demo-claude',client_name:'Claude',team_name:org.name,allow_write:true,created_at:timestamp},{id:'demo-chatgpt',client_name:'ChatGPT',team_name:org.name,allow_write:true,created_at:timestamp}]});
  if (path.endsWith('/external-analyses')) return reply({items:[{id:'external-demo',title:'Что улучшить в доставке',body:'## Главный вывод\\nКлиенты ценят скорость доставки, но хотят точнее понимать время приезда курьера.\\n\\n## Следующий шаг\\nПроверить уведомления с узким интервалом доставки.',client_name:'Claude',created_at:timestamp}],next_offset:null});
  if (url.pathname.includes('/public/surveys/')) return reply({...survey,organization_name:org.name});
  if (path === '/auth/me')""")
base = base.replace("return reply({ title: aiCalls", "return reply({ title: aiCalls")
start = base.index("    return reply({ title: aiCalls")
end = base.index("\n  }", start)
base = base[:start] + """    await new Promise(r=>setTimeout(r,850));
    return reply({title:'Опыт доставки', reply:'Подготовила опрос об опыте доставки: оценка сервиса, выбор удобного интервала и открытый вопрос. Формулировки нейтральные — можно проверить и дополнить.', pages:survey.pages, methodology_meta:null, methodology_summary:null});""" + base[end:]
base = base.replace("{ bullets: ['Мнения о доставке разделились'], evidence: [['q-one']], generated_at: timestamp, responses_used: 2", "{ bullets: ['78% участников положительно оценили доставку.', 'Вечерний интервал выбирают чаще всего — его отметили 48% участников.', 'В открытых ответах просят точнее сообщать время приезда курьера.'], evidence: [['q-one'], ['q-two'], ['q-three']], generated_at: timestamp, responses_used: 128")
enrich = """
org.name = 'Команда СВОД'; org.is_personal = false;
project.surveys_count = 4;
survey.name = 'Опыт доставки'; survey.status='open'; survey.responses_count=128; survey.real_responses_count=128; survey.description='Помогите сделать доставку удобнее. Опрос займёт около двух минут.';
survey.questions_count=3; survey.methodology_names=[];
survey.pages=[{id:'page-one',title:'Ваш последний заказ',fields:[
 {id:'q-one',type:'radio',label:'Как вы оцениваете последнюю доставку?',required:true,options:[{id:'excellent',label:'Отлично'},{id:'good',label:'Хорошо'},{id:'neutral',label:'Нейтрально'},{id:'bad',label:'Плохо'}]},
 {id:'q-two',type:'radio',label:'Какой интервал доставки вам удобнее?',required:true,options:[{id:'morning',label:'Утром, 9:00–12:00'},{id:'day',label:'Днём, 12:00–18:00'},{id:'evening',label:'Вечером, 18:00–22:00'}]},
 {id:'q-three',type:'textarea',label:'Что мы можем улучшить?',required:false}
]}];
Object.assign(question,{label:survey.pages[0].fields[0].label,answered:128,shown:128,options:[{label:'Отлично',count:64,percent:50},{label:'Хорошо',count:36,percent:28.1},{label:'Нейтрально',count:20,percent:15.6},{label:'Плохо',count:8,percent:6.3}]});
Object.assign(results,{total:128,used:128,median_duration_seconds:96,mean_duration_seconds:108,completion_rate:94,responses_by_day:[{date:'2026-12-05',count:12},{date:'2026-12-06',count:19},{date:'2026-12-07',count:15},{date:'2026-12-08',count:23},{date:'2026-12-09',count:17},{date:'2026-12-10',count:28},{date:'2026-12-11',count:14}],questions:[question,{...question,field_id:'q-two',label:survey.pages[0].fields[1].label,options:[{label:'Утром',count:24,percent:18.8},{label:'Днём',count:43,percent:33.6},{label:'Вечером',count:61,percent:47.7}]},{...question,field_id:'q-three',label:'Что мы можем улучшить?',kind:'text',type:'textarea',answered:84,options:[],samples:['Точнее сообщать время приезда курьера','Добавить вечерние интервалы','Всё понравилось, спасибо!']}]});
extraSurveys = [
 ['Лояльность клиентов — NPS', 'open', 86, 'NPS'],
 ['Первые впечатления от продукта', 'closed', 64, 'SUS'],
 ['Новые функции: что важнее?', 'draft', 0, '']
].map(([name,status,responses_count,m],i)=>({...survey,id:'demo-'+i,name,status,responses_count,methodology_names:m?[m]:[],questions_count:i+4}));
"""
imports = """import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/Nikit/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output='D:/Git/study/SVOD/artifacts/product-hunt';
export const browser=await chromium.launch({headless:true,executablePath:'C:/Users/Nikit/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe'});
"""
(out/'source/session.mjs').write_text(imports+base+enrich+"\nexport { context, survey, results };\n",encoding='utf-8')
print('Created isolated capture fixtures')
