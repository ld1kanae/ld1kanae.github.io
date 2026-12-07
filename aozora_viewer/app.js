import {VERSION,convert,convertBlock,sourceURL,searchBooks} from './engine.js';
import {cacheGet,cachePut,cacheDelete,storage} from './cache.js';
import {transformText} from './transform.js';

const $=id=>document.getElementById(id);
const viewer=$('viewer'), library=$('library');
let catalog, catalogPromise, active=null, record=null, ready=false;
const originalTargets=new WeakMap();
let ignoreOriginalBackdropUntil=0;
function registerOriginal(el,source){originalTargets.set(el,source);el.addEventListener('click',activateOriginal);}
function displayTitle(book){return convert(book.title,{spelling:book.spelling}).map(s=>s.text).join('');}
function activateOriginal(event){
  const el=event.currentTarget;
  if(event.detail>0&&activation?.el===el&&activation.moved){event.preventDefault();return;}
  if(event.detail>0&&(event.pointerType==='touch'||(!event.pointerType&&activation?.el===el&&activation.type==='touch'))){event.preventDefault();return;}
  showOriginal(el);
}
let renderEpoch=0, loadEpoch=0, controller=null, idleTimer, saveTimer, searchTimer, toastTimer;
let blocks=[], chapters=[], searchMatches=[], shown=0;
let recent=storage.get('recent',[]), scaleIdx=storage.get('scale',3);
const savedFavorites=storage.get('favorites',[]);
let favorites=Array.isArray(savedFavorites)?[...new Set(savedFavorites.filter(Number.isSafeInteger))]:[],favoriteOnly=false;
const starPath='m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.6l6.3-.9Z';
function updateFavoriteButton(button,book){
  const selected=favorites.includes(book.id),action=selected?'お気に入りから解除':'お気に入りに追加';
  button.dataset.favorite=book.id;button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',button.id==='favoriteBtn'?action:displayTitle(book)+'を'+action);button.title=action;button.disabled=false;
}
function toggleFavorite(book){
  favorites=favorites.includes(book.id)?favorites.filter(id=>id!==book.id):[book.id,...favorites];
  if(!storage.set('favorites',favorites))toast('この端末にお気に入りを保存できませんでした。');
  if(active)updateFavoriteButton($('favoriteBtn'),active);
  if(library.open)runSearch();
}
let showRuby=storage.get('ruby',true)!==false;
document.body.classList.toggle('hide-ruby',!showRuby);$('rubyToggle').checked=showRuby;
function updateRubyButton(){const label=showRuby?'ルビを非表示':'ルビを表示';$('rubyBtn').setAttribute('aria-pressed',String(showRuby));$('rubyBtn').setAttribute('aria-label',label);$('rubyBtn').title=label;}
updateRubyButton();
const scales=[.7,.8,.9,1,1.1,1.25,1.4,1.6,1.8,2];
scaleIdx=Number.isInteger(scaleIdx)?Math.max(0,Math.min(scales.length-1,scaleIdx)):3;
let scrollSign='neg', target=null, raf=0, anchor=0;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

function toast(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3500);}
function wake(){document.body.classList.remove('ui-dim');clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(ready&&!document.querySelector('dialog[open]')&&!document.activeElement?.closest('header,footer'))document.body.classList.add('ui-dim');},4000);}
function maxScroll(){return Math.max(0,viewer.scrollWidth-viewer.clientWidth);}
function getPos(){return scrollSign==='neg'?-viewer.scrollLeft:maxScroll()-viewer.scrollLeft;}
function setPos(p){p=Math.max(0,Math.min(maxScroll(),p));viewer.scrollLeft=scrollSign==='neg'?-p:maxScroll()-p;}
function detectSign(){const keep=viewer.scrollLeft;viewer.scrollLeft=-1;scrollSign=viewer.scrollLeft<0?'neg':'pos';viewer.scrollLeft=keep;}
function stopGlide(){cancelAnimationFrame(raf);raf=0;target=null;}
function glideTo(p){if(reduceMotion){stopGlide();setPos(p);return;}target=Math.max(0,Math.min(maxScroll(),p));if(!raf)raf=requestAnimationFrame(glideStep);}
function glideBy(delta){glideTo((target??getPos())+delta);}
function glideStep(){const diff=target-getPos();if(Math.abs(diff)<.6){setPos(target);stopGlide();return;}setPos(getPos()+diff*.2);raf=requestAnimationFrame(glideStep);}
function readingEdge(){return viewer.getBoundingClientRect().right-(parseFloat(getComputedStyle(viewer).paddingRight)||0);}
function anchorIndex(){
  if(!ready||!blocks.length||!viewer.clientWidth)return anchor;
  const edge=readingEdge()+1;
  let lo=0,hi=blocks.length-1,ans=anchor;
  while(lo<=hi){const mid=(lo+hi)>>1;if(blocks[mid].getBoundingClientRect().right<=edge){ans=mid;hi=mid-1;}else lo=mid+1;}
  anchor=ans;return ans;
}
function alignTo(el,smooth=false){if(!el)return;const p=getPos()+readingEdge()-el.getBoundingClientRect().right;if(smooth)glideTo(p);else{stopGlide();setPos(p);}}
function updateUI(){const p=maxScroll()?getPos()/maxScroll():0;$('seek').value=Math.round(p*1000);$('pct').textContent=Math.round(p*100)+'%';anchorIndex();}
function savePos(){if(!ready||!active)return;storage.set('position:'+active.id,{block:anchorIndex(),ratio:maxScroll()?getPos()/maxScroll():0,at:Date.now()});}
function applyScale(keep=true){
  const el=keep?blocks[anchorIndex()]:null;
  document.documentElement.style.setProperty('--fsz',(16*scales[scaleIdx]*(matchMedia('(max-width:640px)').matches?1:.9))+'px');
  $('zoomVal').textContent=Math.round(scales[scaleIdx]*100)+'%';$('zoomOut').disabled=scaleIdx===0;$('zoomIn').disabled=scaleIdx===scales.length-1;
  storage.set('scale',scaleIdx);if(el)requestAnimationFrame(()=>{alignTo(el);updateUI();});
}
function state(message,retry){
  $('state').hidden=false;$('state').replaceChildren();const p=document.createElement('p');p.textContent=message;$('state').append(p);
  if(retry){const b=document.createElement('button');b.className='btn';b.textContent='再試行';b.onclick=retry;$('state').append(b);}
  const b=document.createElement('button');b.className='btn';b.textContent='本を探す';b.onclick=showLibrary;$('state').append(b);
}

async function getCatalog(){
  if(!catalogPromise)catalogPromise=(async()=>{
    const response=await fetch('./catalog.json.gz');if(!response.ok)throw new Error('作品目録を読み込めませんでした。');
    const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();if(!Array.isArray(data.books))throw new Error('作品目録が正しくありません。');catalog=data;return data;
  })().catch(error=>{catalogPromise=null;throw error;});
  return catalogPromise;
}
async function showLibrary(){
  wake();if(!library.open)library.showModal();$('closeLibrary').hidden=!active;
  try{await getCatalog();runSearch();}catch(error){$('searchStatus').textContent=error.message;$('results').replaceChildren();const b=document.createElement('button');b.className='btn';b.textContent='再読み込み';b.onclick=showLibrary;$('results').append(b);}
}
function runSearch(){
  if(!catalog)return;
  const q=$('query').value.trim();
  const scope=favoriteOnly?favorites.map(id=>catalog.books.find(b=>b.id===id)).filter(Boolean):catalog.books;
  if(q){searchMatches=searchBooks(scope,q);$('searchStatus').textContent=(favoriteOnly?'お気に入り · ':'')+`${searchMatches.length.toLocaleString()}作品 · 作品目録 ${catalog.updated}`;}
  else if(favoriteOnly){searchMatches=scope;$('searchStatus').textContent='お気に入り · '+scope.length.toLocaleString()+'作品';}
  else{
    const recentIds=new Set(recent.map(x=>x.id));
    searchMatches=[...recent.map(x=>catalog.books.find(b=>b.id===x.id)).filter(Boolean),...catalog.books.filter(b=>!recentIds.has(b.id))];
    $('searchStatus').textContent='作品一覧 · '+catalog.books.length.toLocaleString()+'作品';
  }
  shown=0;$('results').replaceChildren();appendResults();
  if(!searchMatches.length)$('searchStatus').textContent=favoriteOnly&&!q?'お気に入りはまだありません。作品の星アイコンから登録できます。':'該当する作品がありません。作品名・作家名で検索できます。';
}
function appendResults(){
  const frag=document.createDocumentFragment();
  for(const book of searchMatches.slice(shown,shown+40)){
    const b=document.createElement('button');b.className='book-row';b.dataset.book=book.id;
    const copy=document.createElement('span');copy.className='book-copy';
    const title=document.createElement('span');title.className='book-title';title.textContent=displayTitle(book);copy.append(title);
    const meta=document.createElement('span');meta.className='book-meta';meta.textContent=book.author+(book.subtitle?' / '+book.subtitle:'');
    const last=recent.find(x=>x.id===book.id);if(last){const badge=document.createElementNS('http://www.w3.org/2000/svg','svg');badge.setAttribute('viewBox','0 0 24 24');badge.setAttribute('class','bookmark');badge.setAttribute('role','img');badge.setAttribute('aria-label','しおり');const shape=document.createElementNS('http://www.w3.org/2000/svg','path');shape.setAttribute('d','M6 3h12v18l-6-4-6 4Z');badge.append(shape);meta.append(badge);}
    copy.append(meta);b.append(copy);
    b.onclick=()=>navigate(book.id);
    const item=document.createElement('div');item.className='book-item';
    const favorite=document.createElement('button');favorite.type='button';favorite.className='btn icon-btn favorite-toggle';
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',starPath);icon.append(path);favorite.append(icon);updateFavoriteButton(favorite,book);favorite.onclick=()=>toggleFavorite(book);
    item.append(b,favorite);frag.append(item);
  }
  shown+=40;$('results').append(frag);$('moreResults').hidden=shown>=searchMatches.length;
}
function navigate(id){if(String(id)===new URLSearchParams(location.search).get('work')){openBook(id);return;}history.pushState({},'',`?work=${id}`);openBook(id);}

let worker, jobId=0;
const jobs=new Map();
function ensureWorker(){
  if(worker)return worker;
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{const job=jobs.get(data.id);if(!job)return;jobs.delete(data.id);clearTimeout(job.timer);data.error?job.reject(new Error(data.error)):job.resolve(data);};
  worker.onerror=()=>{for(const job of jobs.values()){clearTimeout(job.timer);job.reject(new Error('変換処理を開始できませんでした。'));}jobs.clear();worker.terminate();worker=null;};
  return worker;
}
async function transform(raw,book){
  try{return await new Promise((resolve,reject)=>{const w=ensureWorker(),id=++jobId;const timer=setTimeout(()=>{jobs.delete(id);reject(new Error('変換処理がタイムアウトしました。'));},120000);jobs.set(id,{resolve,reject,timer});w.postMessage({id,raw,book});});}
  catch {
    // Module workers can be disabled by browser settings. Still read locally.
    return transformText(raw,book,nextFrame);
  }
}
async function openBook(id,{refresh=false}={}){
  const epoch=++loadEpoch;++renderEpoch;savePos();ready=false;stopGlide();controller?.abort();controller=new AbortController();
  library.close();$('info').close();$('original').close();state('本文を準備しています…');wake();
  try{
    await getCatalog();if(epoch!==loadEpoch)return;
    const book=catalog.books.find(b=>b.id===Number(id));if(!book)throw new Error('この作品は目録にありません。');
    active=book;record=null;updateFavoriteButton($('favoriteBtn'),book);
    $('workTitle').textContent=displayTitle(book);$('workAuthor').textContent=book.author;document.title=displayTitle(book)+' ― '+book.author+' | 青空ビューワー';
    let cached=refresh?undefined:await cacheGet(book.id);if(epoch!==loadEpoch)return;
    const sourceKey=book.path+'@'+book.updated;
    let saved=true,fromCache=false;
    if(cached?.sourceKey===sourceKey&&cached?.version===VERSION&&Array.isArray(cached.blocks)) {record=cached;fromCache=true;}
    else{
      let raw=cached?.sourceKey===sourceKey?cached.raw:null;
      if(!raw){
        state('青空文庫の本文を取得しています…');
        const timeout=setTimeout(()=>controller.abort(),25000);
        try{const response=await fetch(sourceURL(book),{signal:controller.signal});if(!response.ok)throw new Error(response.status===404?'この作品の本文は配信元のミラーにまだありません。図書カードから原文を読めます。':'本文を取得できませんでした。通信状態を確認して再試行してください。');raw=new TextDecoder(book.encoding?.toLowerCase().includes('utf')?'utf-8':'shift_jis').decode(await response.arrayBuffer());}
        finally{clearTimeout(timeout);}
      }
      if(epoch!==loadEpoch)return;state('仮名遣いとルビを整えています…');
      const converted=await transform(raw,book);if(epoch!==loadEpoch)return;
      if(!converted.blocks.length)throw new Error('本文を読み取れませんでした。');
      record={...converted,id:book.id,sourceKey,raw,savedAt:Date.now()};saved=await cachePut(record);
    }
    if(epoch!==loadEpoch)return;
    await render();if(epoch!==loadEpoch)return;
    $('state').hidden=true;ready=true;detectSign();
    const pos=storage.get('position:'+book.id);if(pos&&Number.isInteger(pos.block)&&blocks[pos.block])alignTo(blocks[pos.block]);else setPos(0);
    updateUI();recent=[{id:book.id,at:Date.now()},...recent.filter(x=>x.id!==book.id)].slice(0,30);storage.set('recent',recent);
    viewer.focus({preventScroll:true});wake();
    if(!saved)toast('本文は読めますが、この端末に保存できませんでした。');else toast(fromCache?'保存した本文を開きました。':'変換した言葉はクリック・長押しで原文を表示できます。');
  }catch(error){
    if(epoch!==loadEpoch)return;
    state(error.name==='AbortError'?'本文の取得に時間がかかっています。通信状態を確認して再試行してください。':error.message,()=>openBook(id,{refresh}));
    if(active){const a=document.createElement('a');a.href=active.card;a.target='_blank';a.rel='noopener';a.textContent='青空文庫の図書カードを開く';$('state').append(a);}
  }
}

function appendSource(parent,block,start,end,modernReadings=false){
  let pos=start;
  for(const r of block.ruby.filter(r=>(modernReadings||!r.automatic)&&r.start>=start&&r.end<=end)){
    parent.append(document.createTextNode(block.text.slice(pos,r.start)));
    const ruby=document.createElement('ruby');ruby.append(document.createTextNode(block.text.slice(r.start,r.end)));const rt=document.createElement('rt');rt.textContent=modernReadings?(r.modern??r.reading):r.reading;ruby.append(rt);
    if(modernReadings&&r.modern&&r.modern!==r.reading){ruby.className='changed ruby-change';ruby.tabIndex=0;ruby.setAttribute('role','button');ruby.setAttribute('aria-label',r.modern+'：元のルビを表示');registerOriginal(ruby,{block,ruby:r});}
    parent.append(ruby);pos=r.end;
  }
  parent.append(document.createTextNode(block.text.slice(pos,end)));
}
function appendChanged(parent,block,segment){
  let pos=0;
  for(const r of block.ruby.filter(r=>r.start>=segment.start&&r.end<=segment.end)){
    const base=block.text.slice(r.start,r.end),at=segment.text.indexOf(base,pos);
    if(at<0)continue;
    parent.append(document.createTextNode(segment.text.slice(pos,at)));
    const ruby=document.createElement('ruby'),rt=document.createElement('rt');
    ruby.append(document.createTextNode(base));rt.textContent=r.modern??r.reading;ruby.append(rt);parent.append(ruby);pos=at+base.length;
  }
  parent.append(document.createTextNode(segment.text.slice(pos)));
}
function appendConverted(parent,block){
  for(const s of block.segments){
    if(s.changed){const button=document.createElement('button');button.type='button';button.className='changed';appendChanged(button,block,s);button.setAttribute('aria-label',s.text+'：原文を表示');registerOriginal(button,{block,segment:s});parent.append(button);}
    else appendSource(parent,block,s.start,s.end,true);
  }
}
async function render(){
  const epoch=++renderEpoch, frag=document.createDocumentFragment(),book=active,content=record;
  const title=document.createElement('h1');title.className='work-title';appendConverted(title,content.titleBlock||convertBlock({text:book.title,ruby:[],notes:[]},book));frag.append(title);
  const author=document.createElement('p');author.className='author';author.textContent=book.author;frag.append(author);
  for(let bi=0;bi<content.blocks.length;bi++){
    const block=content.blocks[bi],p=document.createElement(block.heading?'h2':'p');p.dataset.block=bi;block.index=bi;
    if(block.blank||!block.text){p.className='blank';p.append(document.createTextNode(block.text));if(!block.text)p.append(document.createElement('br'));}
    else{
      if(/^[「『（]/.test(block.text))p.className='q';
      appendConverted(p,block);
    }
    for(const note of block.notes){const mark=document.createElement('span');mark.className='source-note';mark.textContent='〔注〕';mark.title=note.text;mark.tabIndex=0;mark.setAttribute('role','button');mark.setAttribute('aria-label',note.text);mark.onclick=()=>{$('originalTitle').textContent='青空文庫の注記';$('originalWord').textContent=note.text;$('modernWord').textContent='';$('changeKind').textContent='原文の入力者注';$('original').showModal();};p.append(mark);}
    frag.append(p);if(bi%100===0){await nextFrame();if(epoch!==renderEpoch)return;}
  }
  const tail=document.createElement('p');tail.className='tail';tail.textContent='　';frag.append(tail);
  if(epoch!==renderEpoch)return;viewer.replaceChildren(frag);blocks=[...viewer.children];chapters=blocks.filter(b=>b.tagName==='H2');await nextFrame();
}
function showOriginal(el){
  const source=originalTargets.get(el);if(!source)return;const b=source.block;
  if(source.ruby){const r=source.ruby;$('originalTitle').textContent='もとのルビ';$('originalWord').replaceChildren();appendSource($('originalWord'),b,r.start,r.end);$('modernWord').textContent='いまのルビ：'+r.modern;$('changeKind').textContent='ルビの仮名遣いの変換';if(!$('original').open)$('original').showModal();return;}
  const s=source.segment;
  $('originalTitle').textContent='もとの言葉';$('originalWord').replaceChildren();appendSource($('originalWord'),b,s.start,s.end);$('modernWord').textContent='いまの表示：'+s.text;$('changeKind').textContent=s.kinds.join('・')+'の変換';if(!$('original').open)$('original').showModal();
}
function showInfo(){
  if(!active||!record){showLibrary();return;}
  $('bookInfo').replaceChildren();const p=document.createElement('p'),strong=document.createElement('strong');strong.textContent=active.title;p.append(strong,document.createElement('br'),document.createTextNode(active.author+' / '+active.spelling));$('bookInfo').append(p);
  const a=document.createElement('a');a.href=active.card;a.target='_blank';a.rel='noopener';a.textContent='青空文庫の図書カード';$('bookInfo').append(a);
  const count=record.blocks.reduce((n,b)=>n+b.segments.filter(s=>s.changed).length,0),meta=document.createElement('p');meta.textContent=count.toLocaleString()+'箇所を変換 · 辞書 '+VERSION;$('bookInfo').append(meta);$('credits').textContent=record.credits||'底本情報は図書カードをご確認ください。';$('info').showModal();wake();
}

$('libraryBtn').onclick=showLibrary;$('startBtn').onclick=showLibrary;
$('closeLibrary').onclick=()=>{if(active)library.close();};library.addEventListener('cancel',e=>{if(!active)e.preventDefault();});
$('searchForm').onsubmit=e=>{e.preventDefault();clearTimeout(searchTimer);runSearch();};
$('query').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,120);};
for(const b of document.querySelectorAll('[data-query]'))b.onclick=()=>{$('query').value=b.dataset.query;runSearch();};
$('moreResults').onclick=appendResults;
$('zoomOut').onclick=()=>{if(scaleIdx>0){scaleIdx--;applyScale();}};$('zoomIn').onclick=()=>{if(scaleIdx<scales.length-1){scaleIdx++;applyScale();}};
$('infoBtn').onclick=showInfo;$('closeOriginal').onclick=()=>$('original').close();$('closeInfo').onclick=()=>$('info').close();
$('settingsBtn').onclick=()=>{$('settings').showModal();wake();};$('closeSettings').onclick=()=>$('settings').close();
function setRubyVisible(value){showRuby=value;$('rubyToggle').checked=showRuby;storage.set('ruby',showRuby);document.body.classList.toggle('hide-ruby',!showRuby);updateRubyButton();}
$('rubyToggle').onchange=()=>setRubyVisible($('rubyToggle').checked);
$('rubyBtn').onclick=()=>setRubyVisible(!showRuby);
$('favoriteBtn').onclick=()=>{if(active)toggleFavorite(active);};
function setFavoriteFilter(value){favoriteOnly=value;$('favoritesFilter').setAttribute('aria-pressed',String(value));$('allBooksFilter').setAttribute('aria-pressed',String(!value));runSearch();}
$('favoritesFilter').onclick=()=>setFavoriteFilter(true);$('allBooksFilter').onclick=()=>setFavoriteFilter(false);
$('reconvertBtn').onclick=async()=>{const id=active.id;try{await cacheDelete(id);}catch{}openBook(id,{refresh:true});};
for(const d of document.querySelectorAll('dialog')){d.addEventListener('close',wake);d.addEventListener('click',e=>{if(e.target===d){if(d===$('original')&&Date.now()<ignoreOriginalBackdropUntil)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){if(d!==library||active)d.close();}}});}
$('topBtn').onclick=()=>glideTo(0);
function jumpChapter(dir){const i=anchorIndex();if(dir>0){const next=chapters.find(el=>blocks.indexOf(el)>i+1);if(next)alignTo(next,true);else glideTo(maxScroll());}else{const prev=chapters.filter(el=>blocks.indexOf(el)<=i-2).at(-1);if(prev)alignTo(prev,true);else glideTo(0);}}
$('nextCh').onclick=()=>jumpChapter(1);$('prevCh').onclick=()=>jumpChapter(-1);
$('seek').oninput=()=>{stopGlide();setPos(maxScroll()*(Number($('seek').value)/1000));updateUI();};
viewer.addEventListener('scroll',()=>{if(!ready)return;updateUI();clearTimeout(saveTimer);saveTimer=setTimeout(savePos,400);},{passive:true});
viewer.addEventListener('wheel',e=>{if(e.ctrlKey||!ready)return;e.preventDefault();const unit=e.deltaMode===1?20:e.deltaMode===2?viewer.clientWidth:1;glideBy((Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX)*unit*1.1);},{passive:false});
viewer.addEventListener('touchstart',stopGlide,{passive:true});

let press=null,activation=null;
const changedTarget=target=>(target?.closest?target:target?.parentElement)?.closest('.changed');
const cancelPress=()=>{if(press)clearTimeout(press.timer);press=null;};
viewer.addEventListener('pointerdown',e=>{
  cancelPress();const el=changedTarget(e.target);
  activation={el,type:e.pointerType,x:e.clientX,y:e.clientY,moved:false};
  if(el&&e.pointerType==='touch'){
    press={x:e.clientX,y:e.clientY,el,timer:setTimeout(()=>{if(press){ignoreOriginalBackdropUntil=Date.now()+1000;showOriginal(el);press=null;}},480)};
  }
},{passive:true});
document.addEventListener('pointermove',e=>{if(activation&&(Math.abs(e.clientX-activation.x)>8||Math.abs(e.clientY-activation.y)>8)){activation.moved=true;cancelPress();}},{passive:true});
document.addEventListener('pointerup',cancelPress,{passive:true});viewer.addEventListener('pointercancel',()=>{if(activation)activation.moved=true;cancelPress();},{passive:true});
viewer.addEventListener('contextmenu',e=>{if(changedTarget(e.target))e.preventDefault();});
viewer.addEventListener('keydown',e=>{const el=changedTarget(e.target);if(el?.tagName!=='BUTTON'&&el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();showOriginal(el);}});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.closest('input,button,summary,a,[role=button]')||e.metaKey||e.ctrlKey||e.altKey)return;
  const k=e.key,step=viewer.clientWidth*.85;
  if(['ArrowDown','ArrowLeft','PageDown',' '].includes(k)){e.preventDefault();glideBy(k===' '||k==='PageDown'?step:120);}
  else if(['ArrowUp','ArrowRight','PageUp'].includes(k)){e.preventDefault();glideBy(k==='PageUp'?-step:-120);}
  else if(k==='Home'){e.preventDefault();glideTo(0);}else if(k==='End'){e.preventDefault();glideTo(maxScroll());}
  if(k==='Escape')wake();
});
let uiDown=null;
document.addEventListener('pointerdown',e=>{uiDown={x:e.clientX,y:e.clientY,type:e.pointerType};},{passive:true});
document.addEventListener('pointerup',e=>{const p=uiDown;uiDown=null;if(!p||Math.abs(p.x-e.clientX)>10||Math.abs(p.y-e.clientY)>10)return;if(p.type!=='touch'||e.clientX<innerWidth*.18||e.clientX>innerWidth*.82||e.clientY<innerHeight*.14||e.clientY>innerHeight*.86)wake();},{passive:true});
document.addEventListener('focusin',wake);
let resizeTimer;
addEventListener('resize',()=>{const i=anchor;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{applyScale(false);if(ready){detectSign();alignTo(blocks[i]);updateUI();}},180);});
addEventListener('pagehide',savePos);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')savePos();});
addEventListener('popstate',()=>{const id=new URLSearchParams(location.search).get('work');if(id)openBook(id);else{loadEpoch++;controller?.abort();showLibrary();}});
applyScale(false);wake();
const initial=new URLSearchParams(location.search).get('work');
if(initial&&/^\d{1,6}$/.test(initial))openBook(Number(initial));else showLibrary();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
