const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { JSDOM, VirtualConsole } = require('jsdom');
const root = __dirname + '/travel/';
const html = fs.readFileSync(root + 'index.html', 'utf8');
for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
const requests = [], errors = [];
let copied = '', mapWidth = 358;
const dom = new JSDOM(html, {
  url: 'https://torychiu.github.io/Studiooo_/travel/', runScripts: 'dangerously',
  virtualConsole: new VirtualConsole().on('jsdomError', e => errors.push(e)),
  beforeParse(w) {
    w.matchMedia = () => ({ matches: false });
    const RealDate = w.Date;
    w.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : ['2026-12-11T12:00:00Z'])); } static now() { return RealDate.parse('2026-12-11T12:00:00Z'); } };
    Object.defineProperties(w.HTMLElement.prototype, {
      clientWidth: { get() { return mapWidth; } }, clientHeight: { get() { return 480; } }
    });
    w.fetch = async url => {
      requests.push(String(url));
      if (/^https?:/.test(url)) throw Error('External request: ' + url);
      return { ok: true, json: async () => JSON.parse(fs.readFileSync(root + url.replace('./', ''), 'utf8')) };
    };
    w.navigator.clipboard = { writeText: async s => { copied = s; } };
    w.prompt = () => assert.fail('Clipboard unexpectedly fell back to prompt');
  }
});
const d = dom.window.document, $ = id => d.getElementById(id);
const tick = () => new Promise(r => setImmediate(r));
async function run() {
  await tick();
  assert.equal(errors.length, 0, errors.map(e => e.message).join('\n'));
  for (const [group, price, deposit, balance] of [[1,'¥988','¥300','¥688'],[2,'¥1,314','¥400','¥914'],[3,'¥1,500','¥450','¥1,050']]) {
    d.querySelector(`.plan[data-n="${group}"]`).click();
    assert.equal($('total').textContent, price);
    assert.equal($('deposit').textContent, deposit);
    assert.equal($('balance').textContent, balance);
    assert.ok($('quote-text').value.includes('拍摄套餐：'));
  }
  assert.equal($('minus').disabled, true);
  $('minus').click(); assert.equal($('people').textContent, '3');
  $('plus').click(); assert.equal($('total').textContent, '¥2,000');
  assert.equal($('deposit').textContent, '¥600');
  $('minus').click(); assert.equal($('total').textContent, '¥1,500');
  const before = $('points').innerHTML;
  $('zoom-in').click(); assert.notEqual($('points').innerHTML, before);
  $('zoom-out').click(); $('reset-map').click();
  assert.equal($('points').innerHTML, before);
  for (let i = 0; i < 20; i++) $('zoom-out').click();
  const overview = $('tiles').querySelector('img');
  assert.ok(parseFloat(overview.style.width) >= 358 && parseFloat(overview.style.height) >= 480, 'Zooming out must keep the local map covering the viewport');
  assert.equal($('zoom-out').disabled, true);
  $('reset-map').click();
  const names = [...$('spot-list').children].map(b => b.textContent);
  assert.equal(names.length, 12);
  for (let i = 0; i < names.length; i++) {
    $('spot-list').children[i].click(); await tick();
    assert.equal($('spot-name').textContent, names[i]);
    assert.ok($('spot-ru').textContent && $('spot-metro').textContent);
    assert.ok($('spot-photo').getAttribute('src')?.startsWith('images/'), 'Local photo: ' + names[i]);
    assert.ok(fs.existsSync(root + $('spot-photo').getAttribute('src')));
    assert.equal($('save-spot'), null);
    assert.equal($('selected'), null);
  }
  assert.equal($('copy').disabled, true);
  const day = iso => d.querySelector('#calendar-days button[data-date="' + iso + '"]');
  assert.equal(day('2026-12-10').disabled, true);
  day('2026-12-12').click();
  assert.equal($('copy').disabled, false);
  day('2026-12-13').click();
  assert.ok($('quote-text').value.includes('2026年12月13日'));
  assert.ok(!$('quote-text').value.includes('12日'));
  $('date-clear').click(); $('date-range').click();
  day('2026-12-17').click(); assert.equal($('copy').disabled, true);
  day('2026-12-12').click();
  day('2026-12-19').click(); day('2026-12-21').click();
  assert.equal(d.querySelectorAll('#date-ranges button').length, 2);
  d.querySelector('.plan[data-n="2"]').click();
  $('copy').click(); await tick();
  assert.equal(copied, '我的拍摄计划｜秋鸽 Studiooo_\n拍摄套餐：双人写真（2人）\n意向拍摄时间：2026年12月12日—17日；2026年12月19日—21日');
  assert.equal($('quote-text').value, copied);
  day('2026-12-16').click(); day('2026-12-19').click();
  assert.equal(d.querySelectorAll('#date-ranges button').length, 1, 'Merge overlapping ranges');
  d.querySelector('#date-ranges button').click(); assert.equal($('copy').disabled, true);
  day('2026-12-30').click(); $('month-next').click(); day('2027-01-03').click();
  assert.ok($('quote-text').value.includes('2026年12月30日—2027年1月3日'));
  day('2027-01-05').click(); assert.equal($('copy').disabled, true);
  $('date-cancel').click(); assert.equal($('copy').disabled, false);
  $('date-clear').click(); $('date-single').click();
  for (let i = 0; i < 13; i++) $('month-next').click();
  assert.ok(day('2028-02-29'), 'Leap-year February'); day('2028-02-29').click();
  assert.ok($('quote-text').value.includes('2028年2月29日'));
  d.querySelector('#wechat [data-copy-wechat]').click(); await tick(); assert.equal(copied, 'Studiooo_');
  assert.ok(fs.existsSync(root + $('wechat-qr').getAttribute('src')));
  const oldTheme = d.documentElement.dataset.theme;
  $('themeToggle').click(); assert.notEqual(d.documentElement.dataset.theme, oldTheme);
  $('themeToggle').click(); assert.equal(d.documentElement.dataset.theme, oldTheme);
  assert.equal(d.querySelectorAll('#gallery-grid a').length, 10);
  for (const a of d.querySelectorAll('#gallery-grid a')) {
    assert.match(a.href, /^https:\/\/www.xiaohongshu.com\/discovery\/item\/[a-f0-9]{24}$/);
    assert.ok(fs.existsSync(root + a.querySelector('img').getAttribute('src')));
  }
  assert.ok($('tiles').querySelector('img').getAttribute('src').startsWith('./moscow.svg'));
  assert.ok(requests.every(url => !/^https?:/.test(url)), requests.join('\n'));
  mapWidth = 578;
  $('reset-map').click();
  const allPins = [...$('points').children].map(b => b.getAttribute('aria-label')).join('、');
  assert.ok(names.every(name => allPins.includes(name)), 'Wide-screen panorama must include all 12 places');
  console.log('PASS travel: script syntax, quote amounts, people limit, clipboard, date intervals/plan copy/WeChat, 12 reference places/photos, map zoom/reset, theme, 10 genuine client cards, local-only resources');
}
run().finally(() => dom.window.close()).catch(e => { console.error(e); process.exitCode = 1; });
