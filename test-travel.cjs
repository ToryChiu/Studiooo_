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
    assert.ok($('quote-text').value.includes('摄影报价：' + price));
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
    $('save-spot').click(); assert.ok($('selected').textContent.includes(names[i]));
  }
  $('copy').click(); await tick();
  assert.ok(copied.includes('摄影报价：¥1,500'));
  assert.ok(names.every(n => copied.includes(n)));
  assert.equal($('quote-text').value, copied);
  $('save-spot').click(); assert.ok(!$('selected').textContent.includes(names.at(-1)));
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
  console.log('PASS travel: script syntax, quote amounts, people limit, clipboard, 12 places/photos/selections, map zoom/reset, theme, 10 genuine client cards, local-only resources');
}
run().finally(() => dom.window.close()).catch(e => { console.error(e); process.exitCode = 1; });
