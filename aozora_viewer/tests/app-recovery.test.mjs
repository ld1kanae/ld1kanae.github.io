import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {gzipSync} from 'node:zlib';import {JSDOM} from 'jsdom';import {indexedDB} from 'fake-indexeddb';

test('last work is restored without its cache; missing or broken cache is rebuilt without losing saved state',async()=>{
 const dom=new JSDOM(await fs.readFile(new URL('../index.html',import.meta.url),'utf8'),{url:'https://reader.example/aozora_viewer/',pretendToBeVisual:true}),w=dom.window,d=w.document,$=id=>d.getElementById(id);
 for(const key of ['window','document','location','history','localStorage','navigator','HTMLElement','HTMLInputElement'])Object.defineProperty(globalThis,key,{value:w[key],configurable:true});
 Object.assign(globalThis,{indexedDB,innerWidth:390,innerHeight:844,addEventListener:w.addEventListener.bind(w),requestAnimationFrame:w.requestAnimationFrame.bind(w),cancelAnimationFrame:w.cancelAnimationFrame.bind(w),matchMedia:()=>({matches:true}),getComputedStyle:w.getComputedStyle.bind(w)});
 for(const dialog of d.querySelectorAll('dialog')){dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};}
 const book={id:624,title:'山月記',author:'中島敦',subtitle:'',kana:'さんげつき',spelling:'新字新仮名',path:'000119/files/624_ruby_5668',updated:'2010-11-02',encoding:'UTF-8'},source='山月記\n中島敦\n\n　最初の行。\n　次の行。\n底本：本';let reads=0;
 globalThis.fetch=async u=>String(u)==='./catalog.json.gz'?new Response(gzipSync(JSON.stringify({books:[book]}))):(reads++,new Response(source));
 const savedMarks=[{block:1,offset:1}];for(const [k,v] of Object.entries({lastWork:624,lastView:'reader',favorites:[624],'bookmarks:624':savedMarks,'position:624':{block:3,ratio:.5}}))w.localStorage.setItem('aozora:'+k,JSON.stringify(v));
 const wait=async fn=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,10));}throw Error('reader did not recover');};
 try{
  await import('../app.js?recovery-test');await wait(()=>$('state').hidden);assert.equal(reads,1);assert.equal(new URL(w.location.href).searchParams.get('work'),'624');assert.equal($('workTitle').textContent,'山月記');
  const {cacheGet,cachePut,cacheDelete}=await import('../cache.js');
  const reopen=async()=>{$('libraryBtn').click();await wait(()=>$('library').open&&d.querySelector('.book-row'));d.querySelector('.book-row').click();await wait(()=>$('state').hidden&&!$('library').open);};
  await cachePut({...await cacheGet(624),blocks:[]});await reopen();assert.equal(reads,1,'broken conversion reuses the saved source');assert((await cacheGet(624)).blocks.length>0);
  await cacheDelete(624);await reopen();assert.equal(reads,2,'missing cache fetches and converts automatically');
  await cachePut({...await cacheGet(624),blocks:[{text:'壊れた本文'}]});await reopen();assert.equal(reads,2);assert.equal((await cacheGet(624)).blocks[0].text,'　最初の行。');
  const broken=await cacheGet(624);broken.blocks[0].notes=[null];await cachePut(broken);await reopen();assert.equal(reads,3,'an unexpected cached render failure is rebuilt once automatically');assert.deepEqual((await cacheGet(624)).blocks[0].notes,[]);
  assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:favorites')),[624]);assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:bookmarks:624')),savedMarks);assert.equal(JSON.parse(w.localStorage.getItem('aozora:position:624')).block,3);
  $('libraryBtn').click();assert.equal(new URL(w.location.href).searchParams.has('work'),false);assert.equal(JSON.parse(w.localStorage.getItem('aozora:lastView')),'home');$('closeLibrary').click();assert.equal(new URL(w.location.href).searchParams.get('work'),'624');assert.equal(JSON.parse(w.localStorage.getItem('aozora:lastView')),'reader');

  const viewer=$('viewer');viewer.style.fontSize='16px';viewer.style.paddingTop='30px';Object.defineProperty(viewer,'clientWidth',{value:200});Object.defineProperty(viewer,'scrollWidth',{value:2000});
  const rect=x=>({left:x,right:x+10,top:30,bottom:180,width:10,height:150});viewer.getBoundingClientRect=()=>({left:0,right:200,top:0,bottom:200});$('stage').getBoundingClientRect=viewer.getBoundingClientRect;
  for(const p of viewer.querySelectorAll('[data-block]'))p.getBoundingClientRect=()=>({left:-200-viewer.scrollLeft,right:400-viewer.scrollLeft,top:30,bottom:180});
  d.createRange=()=>{let node,start=0,whole=false;return{selectNodeContents(n){node=n;whole=true;},setStart(n,o){node=n;start=o;},setEnd(){},getBoundingClientRect(){const base=Number(node.parentElement.closest('[data-block]').dataset.block)===0?300:0;return rect(base-Math.floor(start/2)*100-viewer.scrollLeft);},getClientRects(){if(!whole)return [this.getBoundingClientRect()];const base=Number(node.parentElement.closest('[data-block]').dataset.block)===0?300:0;return Array.from({length:Math.ceil(node.length/2)},(_,i)=>rect(base-i*100-viewer.scrollLeft));}};};
  viewer.scrollLeft=0;$('bookmarkBtn').click();let marks=JSON.parse(w.localStorage.getItem('aozora:bookmarks:624'));assert.deepEqual(marks,[{block:0,offset:4},{block:1,offset:1}]);assert.equal($('bookmarkBtn').getAttribute('aria-pressed'),'true');assert($('bookmarkMarkers').children.length>0);
  $('nextCh').click();assert.equal(viewer.scrollLeft,-95,'next arrow centers the saved line');viewer.dispatchEvent(new w.Event('scroll'));$('prevCh').click();assert.equal(Math.abs(viewer.scrollLeft),0,'previous arrow returns to the central-line bookmark');viewer.dispatchEvent(new w.Event('scroll'));$('bookmarkBtn').click();assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:bookmarks:624')),savedMarks);assert.deepEqual(JSON.parse(w.localStorage.getItem('aozora:favorites')),[624]);
 }finally{w.close();}
});
