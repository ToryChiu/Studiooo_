const fs=require('node:fs'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const errors=[];let copied='';
const dom=new JSDOM(html,{url:'https://torychiu.github.io/Studiooo_/#plan',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e)),beforeParse(w){
 const RealDate=w.Date;w.Date=class extends RealDate{constructor(...args){super(...(args.length?args:['2026-12-11T12:00:00Z']))}static now(){return RealDate.parse('2026-12-11T12:00:00Z')}};
 w.matchMedia=()=>({matches:false,addEventListener(){}});w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=function(){};
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async s=>{copied=s}}});
}});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),tick=()=>new Promise(r=>setImmediate(r));
async function run(){
 assert.equal(d.title,'秋鸽 Studiooo_｜婚纱拍摄&报价');
 assert.ok($('weddingDatesHeading').closest('section').textContent.includes('07 /'));
 assert.ok($('weddingWechatHeading').closest('section').textContent.includes('08 /'));
 const baseline=$('copy').dataset.text,baseTotal=$('total').textContent;
 const day=key=>d.querySelector('#calendar-days button[data-date="'+key+'"]');
 assert.equal(day('2026-12-10').disabled,true);
 $('date-range').click();for(const n of [12,17,19,21])day('2026-12-'+n).click();
 const dates='2026年12月12日—17日；2026年12月19日—21日';
 assert.equal($('wedding-date-value').value,dates);assert.equal($('total').textContent,baseTotal);
 assert.equal($('copy').dataset.text.replace(/\n意向拍摄时间：[^\n]*/,''),baseline);
 $('copy').click();await tick();assert.ok(copied.includes('意向拍摄时间：'+dates));
 d.querySelector('input[name="pkg"][value="B"]').click();assert.ok($('copy').dataset.text.includes(dates));assert.equal($('total').textContent,'¥8,988');
 $('resetPlan').click();assert.equal($('wedding-date-value').value,'');assert.equal($('copy').dataset.text,baseline);
 $('date-single').click();day('2026-12-15').click();assert.equal($('wedding-date-value').value,'2026年12月15日');
 d.querySelector('#weddingWechat [data-copy-wechat]').click();await tick();assert.equal(copied,'Studiooo_');
 assert.ok(fs.existsSync(__dirname+'/'+$('wechat-qr').getAttribute('src')));
 w.eval(fs.readFileSync(__dirname+'/studio-visual.js','utf8'));
 assert.equal(d.querySelectorAll('#sectionLinks button').length,9);
 assert.equal(d.querySelectorAll('#sectionLinks .line-index')[6].textContent,'07');
 assert.equal(d.querySelectorAll('#sectionLinks .line-index')[8].textContent,'08');
 assert.equal(errors.length,0,errors.map(e=>e.message).join('\n'));
 console.log('PASS wedding additions: title, 07 dates, multiple intervals, quote date integration without price changes, reset, 08 WeChat and chapter links');
}
run().finally(()=>dom.window.close()).catch(e=>{console.error(e);process.exitCode=1});
