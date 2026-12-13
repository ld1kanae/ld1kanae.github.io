import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {JSDOM} from 'jsdom';
import {indexedDB} from 'fake-indexeddb';

test('home controls, source spacing, original click/long press, bookmarks and cached reopen',async()=>{
  const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:'https://reader.example/aozora_viewer/',pretendToBeVisual:true});
  const {window:w}=dom,doc=w.document,$=id=>doc.getElementById(id);
  const baseText=el=>{const copy=el.cloneNode(true);for(const rt of copy.querySelectorAll('rt'))rt.remove();return copy.textContent;};
  const css=doc.createElement('style');css.textContent=await fs.readFile(new URL('../style.css',import.meta.url),'utf8');doc.head.append(css);
  for(const key of ['window','document','location','history','localStorage','navigator','HTMLElement','HTMLInputElement'])Object.defineProperty(globalThis,key,{value:w[key],configurable:true});
  globalThis.indexedDB=indexedDB;globalThis.innerWidth=390;globalThis.innerHeight=844;
  globalThis.addEventListener=w.addEventListener.bind(w);globalThis.requestAnimationFrame=w.requestAnimationFrame.bind(w);globalThis.cancelAnimationFrame=w.cancelAnimationFrame.bind(w);
  globalThis.matchMedia=()=>({matches:false});globalThis.getComputedStyle=w.getComputedStyle.bind(w);
  for(const dialog of doc.querySelectorAll('dialog')){dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{if(dialog.open){dialog.open=false;dialog.dispatchEvent(new w.Event('close'));}};}
  const book={id:46349,title:'檸檬',subtitle:'',author:'梶井基次郎',spelling:'旧字旧仮名',path:'000074/files/46349_ruby_23599',kana:'れもん',encoding:'UTF-8',updated:'2011-04-27',card:'https://www.aozora.gr.jp/cards/000074/card46349.html'};
  const unrankedBook={...book,id:999999,title:'ランキング外の検証作品',author:'検証著者',kana:'らんきんぐがいのけんしょうさくひん',subtitle:'',spelling:'新字新仮名'};
  const modernBook={...book,id:42,title:'鼻',author:'芥川竜之介',kana:'はな',spelling:'新字新仮名'};
  const source='檸檬\n梶井基次郎\n\n  壓へつけてゐた。宿醉《ふつかよひ》があるやうに。蘇《よみがへ》つて来た。\n\n\n　次の行。\n\t末尾。\n\n底本：創作　檸檬\n入力：高柳典子\n';
  let bodyFetches=0;const calls=[];
  globalThis.fetch=async url=>{calls.push(String(url));if(String(url).includes('/dict/'))return new Response(await fs.readFile(new URL('../node_modules/kuromoji/dict/'+String(url).split('/').at(-1),import.meta.url)));if(String(url).includes('rare-readings.json.gz'))return new Response(await fs.readFile(new URL('../rare-readings.json.gz',import.meta.url)));if(String(url)==='./catalog.json.gz')return new Response(gzipSync(JSON.stringify({updated:'2026-12-07',books:[book,modernBook,unrankedBook]})));bodyFetches++;return new Response(source);};
  const waitFor=async condition=>{for(let i=0;i<500;i++){if(condition())return;await new Promise(r=>setTimeout(r,10));}throw new Error('UI did not reach expected state');};
  const pointer=(el,type,pointerType,x=100)=>{const e=new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:100,detail:type==='click'?1:0});Object.defineProperty(e,'pointerType',{value:pointerType});el.dispatchEvent(e);};
  try{
    await import('../app.js?dom-test');await waitFor(()=>doc.querySelector('.book-row'));
    assert.equal(doc.querySelectorAll('.book-row').length,3,'new and old spelling works appear together');
    assert(!$('results').textContent.includes('旧字旧仮名'));assert(!$('results').textContent.includes('新字新仮名'));
    assert($('settingsBtn').closest('#library'));assert(!$('readerHeader').querySelector('#settingsBtn'));assert.equal($('modeBtn'),null);
    assert.equal($('rubyBtn').nextElementSibling,$('infoBtn'));
    assert.equal($('bookmarkBtn').disabled,true);assert.equal($('favoriteBtn'),null);
    const star=doc.querySelector('[data-favorite="46349"]');star.click();await waitFor(()=>doc.querySelector('[data-favorite="46349"]').getAttribute('aria-pressed')==='true');assert.equal(bodyFetches,0,'favoriting a work must not open or fetch it');assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:favorites')),[46349]);assert.equal(doc.querySelector('[data-favorite="46349"]').getAttribute('aria-pressed'),'true');
    $('favoritesFilter').click();assert.equal(doc.querySelectorAll('.book-row').length,1);assert.equal($('favoritesFilter').getAttribute('aria-pressed'),'true');
    $('query').value='鼻';$('searchForm').dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(doc.querySelectorAll('.book-row').length,0,'search stays within favorites');$('query').value='';$('allBooksFilter').click();assert.equal(doc.querySelectorAll('.book-row').length,3);

    assert.equal($('rankingFilter').parentElement.lastElementChild,$('rankingFilter'));assert.equal(w.getComputedStyle($('rankingFilter')).marginLeft,'auto');assert.equal($('searchOrder').parentElement.lastElementChild,$('searchOrder'));
    $('rankingFilter').click();assert.equal($('rankingFilter').getAttribute('aria-pressed'),'true');assert.equal($('rankingSource').hidden,false);assert.match($('searchStatus').textContent,/2022.*500作品/);assert.equal(doc.querySelector('.book-row').dataset.book,'45630');assert.equal(doc.querySelector('.rank-number').textContent,'1位');assert.equal(doc.querySelectorAll('.book-row').length,40);$('moreResults').click();assert.equal(doc.querySelectorAll('.book-row').length,80);
    $('query').value='山月記';$('searchForm').dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal($('searchOrder').hidden,false);assert.deepEqual([...doc.querySelectorAll('.book-row')].map(b=>b.dataset.book),['623','624']);$('rankingOrder').click();assert.deepEqual([...doc.querySelectorAll('.book-row')].map(b=>b.dataset.book),['624','623']);assert.equal($('rankingOrder').getAttribute('aria-pressed'),'true');assert.equal(doc.querySelector('.book-row').tagName,'A');assert.match(doc.querySelector('.book-row').href,/card624.html$/);$('kanaOrder').click();assert.deepEqual([...doc.querySelectorAll('.book-row')].map(b=>b.dataset.book),['623','624']);assert.equal($('rankingOrder').getAttribute('aria-pressed'),'false');
    $('query').value='ランキング外の検証作品';$('searchForm').dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(doc.querySelectorAll('.book-row').length,1);assert.equal(doc.querySelector('.book-row').dataset.book,'999999');assert.equal(doc.querySelector('.book-row').tagName,'BUTTON');assert.equal(doc.querySelector('.rank-number'),null);assert(!$('searchStatus').textContent.includes('2022年ランキング'));$('rankingOrder').click();assert.equal(doc.querySelector('.book-row').dataset.book,'999999','rank ordering must not remove unranked matches');$('kanaOrder').click();assert.equal(doc.querySelector('.book-row').dataset.book,'999999');
    $('query').value='';$('allBooksFilter').click();assert.equal(doc.querySelectorAll('.book-row').length,3);assert.equal($('rankingSource').hidden,true);assert.equal($('searchOrder').hidden,true);assert.equal(bodyFetches,0,'ranking display never imports novel bodies');
    assert.equal($('libraryBtn').getAttribute('aria-label'),'ホーム');assert($('libraryBtn').querySelector('svg'));assert.equal($('libraryBtn').textContent,'');
    $('query').value='梶井 レモン';$('searchForm').dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(doc.querySelectorAll('.book-row').length,1);
    let searchBlurred=0;$('query').addEventListener('blur',()=>searchBlurred++);$('query').focus();doc.querySelector('.book-row').click();await waitFor(()=>$('state').hidden);await waitFor(()=>doc.querySelector('.work-title rt'));assert.equal(searchBlurred,1,'opening a work releases search input focus');assert.equal(w.getComputedStyle(doc.body).position,'fixed');
    assert.equal(doc.querySelector('.work-title rt').textContent,'れもん');assert.match(baseText($('viewer')),/壓えつけていた/);assert.equal(bodyFetches,1);assert.equal($('bookmarkBtn').disabled,false);assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:favorites')),[46349]);
    const paragraphs=[...doc.querySelectorAll('#viewer [data-block]')];assert(baseText(paragraphs[0]).startsWith('  壓え'));assert.equal(paragraphs[1].textContent,'');assert.equal(paragraphs[2].textContent,'');assert.equal(paragraphs[3].textContent,'　次の行。');assert.equal(paragraphs[4].textContent,'\t末尾。');
    assert.equal(w.getComputedStyle(paragraphs[0]).whiteSpace,'pre-wrap');assert.equal(parseFloat(w.getComputedStyle(paragraphs[0]).textIndent),0);
    const ruby=doc.querySelector('.ruby-change');assert(ruby);assert.equal(ruby.querySelector('rt').textContent,'ふつかよい');ruby.click();assert.equal($('originalWord').querySelector('rt').textContent,'ふつかよひ');$('closeOriginal').click();
    assert.equal(doc.querySelector('[aria-label="蘇って：原文を表示"] rt').textContent,'よみがえ');
    const changed=doc.querySelector('button.changed');assert(changed);
    pointer(changed,'pointerdown','mouse');pointer(changed,'pointerup','mouse');pointer(changed,'click','mouse');assert($('original').open);assert.match($('originalWord').textContent,/壓へつけ/);$('closeOriginal').click();
    pointer(changed,'pointerdown','touch');pointer(changed,'pointermove','touch',120);pointer(changed,'pointerup','touch',120);await new Promise(r=>setTimeout(r,520));assert(!$('original').open);
    pointer(changed,'pointerdown','mouse');pointer(changed,'pointerup','mouse');pointer(changed,'click','mouse');assert($('original').open,'previous touch must not suppress a mouse click');$('closeOriginal').click();
    pointer(changed,'pointerdown','touch');await new Promise(r=>setTimeout(r,520));assert($('original').open);pointer(changed,'pointerup','touch');$('original').dispatchEvent(new w.MouseEvent('click',{bubbles:true,clientX:999,clientY:999}));assert($('original').open,'releasing a long press must not immediately close its dialog');$('closeOriginal').click();
    $('libraryBtn').click();await waitFor(()=>$('library').open);await waitFor(()=>doc.querySelector('.bookmark'));assert(!$('results').textContent.includes('読書履歴あり'));assert.equal(doc.querySelector('.bookmark').getAttribute('aria-label'),'しおり');
    $('settingsBtn').click();assert($('settings').open);$('rubyToggle').click();assert(doc.body.classList.contains('hide-ruby'));assert.equal(w.localStorage.getItem('aozora:ruby'),'false');$('closeSettings').click();
    doc.querySelector('.book-row').click();await waitFor(()=>$('state').hidden);assert.equal(bodyFetches,1,'reopen must use saved raw and translation');
    const reopened=doc.querySelector('button.changed');reopened.click();assert($('original').open,'original remains available for cached content');$('closeOriginal').click();
    assert(doc.body.classList.contains('hide-ruby'));assert.equal($('rubyToggle').checked,false);
    assert.equal(w.getComputedStyle(doc.querySelector('#viewer rt')).visibility,'hidden');assert.notEqual(w.getComputedStyle(doc.querySelector('#viewer rt')).display,'none');$('viewer').scrollLeft=-123;
    assert.equal($('rubyBtn').getAttribute('aria-pressed'),'false');$('rubyBtn').click();assert(!doc.body.classList.contains('hide-ruby'));assert.equal($('rubyToggle').checked,true);assert.equal(w.getComputedStyle(doc.querySelector('#viewer rt')).visibility,'visible');await new Promise(r=>setTimeout(r,40));assert.equal($('viewer').scrollLeft,-123,'ruby toggle must preserve the exact scroll position');assert.equal(w.localStorage.getItem('aozora:ruby'),'true');$('rubyBtn').click();assert(doc.body.classList.contains('hide-ruby'));assert.equal($('rubyToggle').checked,false);
    $('libraryBtn').click();await waitFor(()=>$('library').open);$('query').value='';$('favoritesFilter').click();assert.equal(doc.querySelectorAll('.book-row').length,1);doc.querySelector('#results .favorite-toggle').click();await waitFor(()=>doc.querySelectorAll('.book-row').length===0);assert.equal(doc.querySelectorAll('.book-row').length,0);assert.match($('searchStatus').textContent,/お気に入りはまだありません/);assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:favorites')),[]);
    assert(calls.every(url=>url==='./catalog.json.gz'||url.startsWith('https://raw.githubusercontent.com/aozorahack/aozorabunko_text/')||url.startsWith('https://cdn.jsdelivr.net/npm/kuromoji@0.1.2/dict/')||url.endsWith('/rare-readings.json.gz')));
  }finally{w.close();}
});
