import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require('C:/Users/Nikit/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const output='D:/Git/study/SVOD/artifacts/product-hunt';
export const browser=await chromium.launch({headless:true,executablePath:'C:/Users/Nikit/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe'});
const timestamp = '2026-12-11T03:00:00Z';
const org = { id: 'team-one', name: 'Продуктовая команда', owner_user_id: 'tester', is_personal: true, my_role: 'owner', members_count: 1 };
const team = { ...org, id: 'team-two', name: 'Другая команда', is_personal: false };
const project = { id: 'project-one', organization_id: org.id, name: 'Клиентский опыт', color: 'orange', description: 'Проверка гипотез', surveys_count: 1, created_at: timestamp, updated_at: timestamp };
let survey = { id: 'study-one', name: 'Опыт доставки', description: '', status: 'draft', organization_id: org.id, project_id: project.id, project_name: project.name, author: { id: 'tester', first_name: 'Анна', last_name: 'Исследователь', middle_name: null, email: 'test@example.invalid' }, methodology_names: [], questions_count: 1, responses_count: 2, public_token: 'fixture-token', created_at: timestamp, updated_at: timestamp, anonymous: true, closes_at: null, methodology_meta: null, methodology_summary: null, pages: [{ id: 'page-one', title: 'Вопросы', fields: [{ id: 'q-one', type: 'radio', label: 'Удобна ли доставка?', required: true, options: [{ id: 'yes', label: 'Да' }, { id: 'no', label: 'Нет' }] }] }] };
const templates = [['usability', 'Юзабилити-тестирование нового продукта', 5], ['insights', 'Сбор инсайтов о функциях', 4], ['cta', 'Тестирование расположения CTA', 4], ['nps', 'Лояльность клиентов — NPS', 2], ['csat', 'Удовлетворённость клиентов — CSAT', 2], ['ces', 'Простота взаимодействия — CES', 2], ['sus', 'Удобство продукта — SUS', 10], ['ueq', 'Впечатление от продукта — UEQ', 26], ['needs', 'Потребности клиентов', 5], ['purchase', 'Обратная связь после покупки', 5], ['brand', 'Узнаваемость бренда', 4], ['event', 'Отзыв о мероприятии', 6], ['employee', 'Вовлечённость сотрудников', 6], ['course', 'Оценка обучения', 5], ['price', 'Восприятие цены', 4]].map(([id, name, questions_count]) => ({ id, name, questions_count, description: 'Готовая анкета', methodology_id: id }));
const question = { field_id: 'q-one', label: 'Удобна ли доставка?', type: 'radio', methodology: null, kind: 'choice', answered: 2, shown: 2, options: [{ label: 'Да', count: 1, percent: 50 }, { label: 'Нет', count: 1, percent: 50 }], mean: null, median: null, mode: null, std: null, distribution: [], samples: [] };
const results = { total: 2, used: 2, excluded: 0, exclude_flagged: true, median_duration_seconds: 20, mean_duration_seconds: 20, completion_rate: 100, first_response_at: timestamp, last_response_at: timestamp, responses_by_day: [{ date: '2026-11-10', count: 2 }], metrics: [], questions: [question] };
let readonly = false;
let failResults = false;
let failPublish = false;
let aiCalls = 0;
let createCalls = 0;
let templateCalls = 0;
let templateCreated = null;
let failTemplate = false;
let failHome = false;
let extraSurveys = [];
let projectList = [project];
let delayCatalog = false;
let oldCatalogPending = false;
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: output + '/video/raw', size: { width: 1440, height: 900 } } });
// The research card with six tabs is the new design; DesignGuard keeps it only for an application administrator
await context.addInitScript(() => { localStorage.setItem('access_token', 'fixture-only'); localStorage.setItem('active_organization_id', 'team-one'); localStorage.setItem('svod.design', 'new'); localStorage.setItem('svod.design-update-seen:v1:tester','1'); localStorage.setItem('svod.release-announcement-seen:mcp-2026-12-11:tester','1'); });
await context.route('**/*', async (route) => {
  const request = route.request(); if (/^https:\/\/(api.iconify.design|api.unisvg.com|api.simplesvg.com)\//.test(request.url())) return route.continue();
  if (!['xhr', 'fetch'].includes(request.resourceType())) return route.continue();
  const url = new URL(request.url());
  const path = url.pathname.replace(/^.*?(?=\/(?:auth|organizations|surveys|survey-projects|survey-templates|billing|notifications|methodologies)(?:\/|$))/, '');
  const method = request.method();
  const reply = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  if (url.pathname.endsWith('/mcp/connections')) return reply({url:'https://surveys.svodservice.ru/api/mcp',connections:[{id:'demo-claude',client_name:'Claude',team_name:org.name,allow_write:true,created_at:timestamp},{id:'demo-chatgpt',client_name:'ChatGPT',team_name:org.name,allow_write:true,created_at:timestamp}]});
  if (path.endsWith('/external-analyses')) return reply({items:[{id:'external-demo',title:'Что улучшить в доставке',body:'## Главный вывод\nКлиенты ценят скорость доставки, но хотят точнее понимать время приезда курьера.\n\n## Следующий шаг\nПроверить уведомления с узким интервалом доставки.',client_name:'Claude',created_at:timestamp}],next_offset:null});
  if (url.pathname.includes('/public/surveys/')) return reply({...survey,organization_name:org.name});
  if (path === '/auth/me') return reply({ id: 'tester', firstName: 'Анна', lastName: 'Исследователь', email: 'test@example.invalid', emailVerified: true, createdAt: timestamp, role: 'admin', onboarding: { surveyCompleted: true, needsSurvey: false, tourStatus: 'completed', tourStep: null } });
  if (path === '/organizations/default') return reply({ ...org, my_role: readonly ? 'reader' : 'owner' });
  if (path === '/organizations/my') return reply([{ ...org, my_role: readonly ? 'reader' : 'owner' }, team]);
  if (path.endsWith('/seat-usage')) return reply({ billing_enabled: false });
  if (path === '/billing/subscription') return reply({ billing_enabled: false, enforced: false, plan: { code: 'start', title: 'Старт', limits: {}, features: [] }, usage: { ai_tokens: { used: 0, max: 100000 } } });
  if (path === '/billing/plans') return reply({ plans: [], payments_enabled: false });
  if (path === '/notifications') return reply({ items: [], unread_count: 0 });
  if (path.includes('invitations')) return reply([]);
  if (path === '/survey-projects' && method === 'POST') {
    const created = { ...project, ...request.postDataJSON(), id: 'new-project', surveys_count: 0 };
    projectList.push(created);
    return reply(created, 201);
  }
  if (path === '/survey-projects') return reply(url.searchParams.get('organization_id') === team.id ? [] : projectList);
  if (path.startsWith('/survey-projects/')) {
    const id = path.split('/').at(-1);
    const item = projectList.find((candidate) => candidate.id === id);
    if (!item) return reply({ detail: 'Project not found' }, 404);
    if (method === 'PUT') Object.assign(item, request.postDataJSON());
    if (method === 'DELETE') {
      if (item.surveys_count) return reply({ detail: 'project_not_empty' }, 409);
      projectList = projectList.filter((candidate) => candidate.id !== id);
      return route.fulfill({ status: 204, body: '' });
    }
    return reply(item);
  }
  if (path === '/surveys/ai-builder') {
    aiCalls++;
    await new Promise(r=>setTimeout(r,850));
    return reply({title:'Опыт доставки', reply:'Подготовила опрос об опыте доставки: оценка сервиса, выбор удобного интервала и открытый вопрос. Формулировки нейтральные — можно проверить и дополнить.', pages:survey.pages, methodology_meta:null, methodology_summary:null});
  }
  if (path === '/surveys' && method === 'POST') {
    createCalls++;
    const body = request.postDataJSON();
    survey = { ...survey, ...body, id: 'created-study', project_id: body.project_id || project.id, questions_count: 1 };
    return reply(survey);
  }
  if (path === '/surveys/from-template' && method === 'POST') {
    templateCalls++;
    if (failTemplate) return reply({ detail: 'fixture_failure' }, 500);
    const body = request.postDataJSON();
    assert(body.project_id === undefined, 'Template creation lets the server select the default project');
    templateCreated = { ...survey, ...body, project_id: project.id, project_name: project.name, id: 'template-created', status: 'draft', responses_count: 0 };
    return reply(templateCreated, 201);
  }
  if (path === '/surveys') {
    const snapshot = url.searchParams.get('organization_id') === team.id ? [] : [survey, ...extraSurveys];
    if (delayCatalog && url.searchParams.get('organization_id') === org.id) {
      oldCatalogPending = true;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    return failHome ? reply({ detail: 'fixture_failure' }, 500) : reply(snapshot);
  }
  if (path === `/surveys/${survey.id}/project` && method === 'PATCH') {
    const target = projectList.find((item) => item.id === request.postDataJSON().project_id);
    survey = { ...survey, project_id: target.id, project_name: target.name };
    return reply(survey);
  }
  if (path.match(/^\/surveys\/[^/]+\/status$/)) {
    if (failPublish) return reply({ detail: 'network_test' }, 500);
    survey = { ...survey, status: request.postDataJSON().status };
    return reply(survey);
  }
  if (path.match(/^\/surveys\/[^/]+\/results$/)) return failResults ? reply({ detail: 'fixture_failure' }, 500) : reply(results);
  if (path.endsWith('/ai-summary')) return reply({ bullets: ['78% участников положительно оценили доставку.', 'Вечерний интервал выбирают чаще всего — его отметили 48% участников.', 'В открытых ответах просят точнее сообщать время приезда курьера.'], evidence: [['q-one'], ['q-two'], ['q-three']], generated_at: timestamp, responses_used: 128, exclude_flagged: true, stale: false });
  if (path.match(/^\/surveys\/[^/]+\/responses$/)) return reply({ total: 0, items: [], limit: 20, offset: 0 });
  if (path.match(/^\/surveys\/[^/]+$/)) {
    if (method === 'DELETE') { survey = { ...survey, status: 'archived' }; return route.fulfill({ status: 204, body: '' }); }
    if (path === '/surveys/template-created') return reply(templateCreated);
    if (method === 'PUT') survey = { ...survey, ...request.postDataJSON() };
    return reply(survey);
  }
  if (path === '/survey-templates') return reply(templates);
  if (path.startsWith('/survey-templates/')) return reply({ ...templates.find((item) => path.endsWith(item.id)), pages: survey.pages, methodology_meta: {} });
  if (path === '/methodologies') return reply({ version: '1', categories: [], methodologies: [] });
  // Unknown API endpoints are refused, so fixture omissions cannot reach live data.
  if (/^\/(auth|organizations|surveys|survey-projects|survey-templates|billing|notifications|methodologies)(\/|$)/.test(path)) return reply({ detail: 'unhandled_fixture', path }, 404);
  return route.abort();
});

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

export { context, survey, results };
