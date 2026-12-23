import assert from 'node:assert/strict';
import test from 'node:test';
import { captureAttribution, attributionGoalParams, rememberSignupSource, signupGoalParams } from '../src/shared/analytics/attribution.ts';

const storage = () => {
  const values = new Map();
  return {
    getItem: k => values.get(k) ?? null,
    setItem: (k,v) => values.set(k,v),
    removeItem: k => values.delete(k),
  };
};
function visit(p, referrer = '') {
  globalThis.window = { location: new URL(p, 'https://surveys.svodservice.ru') };
  document.referrer = referrer;
  captureAttribution();
  return attributionGoalParams();
}
test.beforeEach(() => {
  globalThis.sessionStorage = storage();
  globalThis.localStorage = storage();
  globalThis.document = { cookie: '' };
});
test('Разные источники регистрации, рекламного клика и публикации', () => {
  visit('/auth?utm_source=ads&utm_medium=cpc&yclid=123');
  const search = visit('/auth?svod_search=google','https://svodservice.ru/');
  assert.deepEqual(search, {utm_source:'google',utm_medium:'organic',last_tagged_source:'ads',last_tagged_medium:'cpc'});
  for(const p of ['/auth/oauth#access_token=example','/auth?oauth_error=failed','/plans?payment=example']) {
    assert.deepEqual(visit(p),search);
  }
  rememberSignupSource('a');
  const direct = visit('/surveys');
  assert.equal(direct.utm_source,undefined);
  assert.equal(direct.last_tagged_source,'ads');
  assert.deepEqual(signupGoalParams('a'), {signup_source:'google',signup_medium:'organic'});
  assert.deepEqual(signupGoalParams('b'),{});
  assert.ok(!JSON.stringify(search).includes('123'));
});
test('Нельзя перенести старые метки из сервиса на чистый переход с лендинга',()=>{
  visit('/auth?utm_medium=cpc');
  assert.equal(visit('/surveys/templates','https://svodservice.ru/').utm_medium,undefined);
  assert.equal(visit('/auth','https://www.yandex.ru/').utm_medium,'organic');
  assert.equal(visit('/auth','https://mail.google.com/').utm_medium,undefined);
});
test('Истёкшие записи не участвуют в целях',()=>{
  localStorage.setItem('svod_attr',JSON.stringify({query:'utm_medium=cpc',savedAt:1}));
  sessionStorage.setItem('svod_visit',JSON.stringify({query:'utm_medium=cpc',at:1}));
  localStorage.setItem('svod_signup_source',JSON.stringify({userId:'a',utm_medium:'organic',at:1}));
  assert.deepEqual(visit('/auth/oauth'),{});
  assert.deepEqual(signupGoalParams('a'),{});
});
