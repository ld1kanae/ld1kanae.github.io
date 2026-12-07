import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {JSDOM} from 'jsdom';
import {indexedDB} from 'fake-indexeddb';

test('search → fetch → transform → original dialog → cached reopen; touch movement cancels long press',async()=>{
  const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
  const dom=new JSDOM(html,{url:'https://reader.example/aozora_viewer/',pretendToBeVisual:true});
  const {window:w}=dom;
  for(const key of ['window','document','location','history','localStorage','navigator','HTMLElement','HTMLInputElement'])Object.defineProperty(globalThis,key,{value:w[key],configurable:true});
  globalThis.indexedDB=indexedDB;globalThis.innerWidth=390;globalThis.innerHeight=844;
  globalThis.addEventListener=w.addEventListener.bind(w);globalThis.requestAnimationFrame=w.requestAnimationFrame.bind(w);globalThis.cancelAnimationFrame=w.cancelAnimationFrame.bind(w);
  globalThis.matchMedia=()=>({matches:false});
  globalThis.getComputedStyle=w.getComputedStyle.bind(w);
  for(const dialog of w.document.querySelectorAll('dialog')){dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{if(dialog.open){dialog.open=false;dialog.dispatchEvent(new w.Event('close'));}};}
  const book={id:46349,title:'檸檬',subtitle:'',author:'梶井基次郎',spelling:'旧字旧仮名',path:'000074/files/46349_ruby_23599',kana:'れもん',encoding:'UTF-8',updated:'2011-04-27',card:'https://www.aozora.gr.jp/cards/000074/card46349.html'};
  const source='檸檬\n梶井基次郎\n　壓へつけてゐた。宿醉《ふつかよひ》があるやうに。蘇《よみがへ》つて来た。\n底本：創作　檸檬\n入力：高柳典子\n';
  let bodyFetches=0;const calls=[];
  globalThis.fetch=async url=>{calls.push(String(url));if(String(url)==='./catalog.json.gz')return new Response(gzipSync(JSON.stringify({updated:'2026-12-07',books:[book]})));bodyFetches++;return new Response(source);};
  const waitFor=async condition=>{for(let i=0;i<150;i++){if(condition())return;await new Promise(r=>setTimeout(r,10));}throw new Error('UI did not reach expected state');};
  try{
    await import('../app.js?dom-test');
    await waitFor(()=>w.document.querySelector('.book-row'));
    const query=w.document.getElementById('query');query.value='梶井 レモン';w.document.getElementById('searchForm').dispatchEvent(new w.Event('submit',{cancelable:true}));assert.equal(w.document.querySelectorAll('.book-row').length,1);
    w.document.querySelector('.book-row').click();
    await waitFor(()=>w.document.getElementById('state').hidden);
    assert.match(w.document.getElementById('viewer').textContent,/壓えつけていた/);assert.equal(bodyFetches,1);
    const ruby=w.document.querySelector('.ruby-change');assert(ruby);assert.equal(ruby.querySelector('rt').textContent,'ふつかよい');ruby.click();assert.equal(w.document.getElementById('originalWord').querySelector('rt').textContent,'ふつかよひ');w.document.getElementById('closeOriginal').click();
    assert.equal(w.document.querySelector('[aria-label="蘇って：原文を表示"] rt').textContent,'よみがえ');
    w.document.getElementById('settingsBtn').click();assert(w.document.getElementById('settings').open);w.document.getElementById('rubyToggle').click();assert(w.document.body.classList.contains('hide-ruby'));assert.equal(w.localStorage.getItem('aozora:ruby'),'false');w.document.getElementById('closeSettings').click();
    const changed=w.document.querySelector('.changed');changed.click();assert(w.document.getElementById('original').open);assert.match(w.document.getElementById('originalWord').textContent,/壓へつけ/);w.document.getElementById('closeOriginal').click();
    const touch=(type,x)=>{const e=new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:100});Object.defineProperty(e,'pointerType',{value:'touch'});changed.dispatchEvent(e);};
    touch('pointerdown',100);touch('pointermove',120);await new Promise(r=>setTimeout(r,520));assert(!w.document.getElementById('original').open);
    touch('pointerdown',100);await new Promise(r=>setTimeout(r,520));assert(w.document.getElementById('original').open);touch('pointerup',100);w.document.getElementById('closeOriginal').click();
    w.document.getElementById('modeBtn').click();await waitFor(()=>w.document.getElementById('viewer').textContent.includes('壓へつけてゐた')&&!w.document.getElementById('modeBtn').disabled);assert.equal(w.document.querySelectorAll('.changed').length,0);
    w.document.getElementById('modeBtn').click();await waitFor(()=>w.document.querySelector('.changed'));
    w.document.getElementById('libraryBtn').click();await waitFor(()=>w.document.querySelector('.book-row'));w.document.querySelector('.book-row').click();await waitFor(()=>w.document.getElementById('state').hidden);assert.equal(bodyFetches,1,'reopen must use saved raw and translation');
    assert(w.document.body.classList.contains('hide-ruby'));assert.equal(w.document.getElementById('rubyToggle').checked,false);
    assert(calls.every(url=>url==='./catalog.json.gz'||url.startsWith('https://raw.githubusercontent.com/aozorahack/aozorabunko_text/')));
  }finally{w.close();}
});
