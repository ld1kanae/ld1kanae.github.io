import {VERSION,convert,convertBlock,sourceURL,searchBooks} from './engine.js';
import {cacheGet,cachePut,cacheDelete,storage,usableRecord} from './cache.js';
import {transformBase,enhanceText} from './transform.js';
import {centerPoint,pointRect} from './reader-points.js';
import {installViewport} from './viewport.js';
import {rankedBooks,searchableBooks,sortBooks,rankingById} from './book-order.js';
import {RANKING_YEAR} from './ranking.js';
import {initPersonal,savePersonal,exportPersonal,importPersonal} from './user-data.js';
import {startFirebaseSync} from './firebase-sync.js';
import {SYNOPSES} from './synopses.js';
import {cleanHistory,rememberSearch,forgetSearch} from './search-history.js';
import {attachBookPreview,bodyCount} from './book-preview.js';
import {installNavigation} from './navigation.js';

// Older HTML may survive a browser restore while JavaScript has updated.
// Recover the shell instead of dereferencing missing controls and stopping.
if(!['bookmarkBtn','bookmarkMarkers','favoritesFilter','allBooksFilter','rankingFilter','kanaOrder','rankingOrder','rubyBtn','jumpMode','exportData','importData','savedDataMessage','syncStatus','syncLogin','syncRetry','syncEmailForm','syncEmail','syncPassword','syncEmailLogin','syncEmailRegister','syncEmailLink','bookPreview','previewTitle','previewAuthor','previewSummary','previewCount','closePreview','readPreview','searchHistory','deleteSearchDialog','deleteSearchWord','cancelSearchDelete','confirmSearchDelete'].every(id=>document.getElementById(id))){
  if(window.__aozoraBoot)window.__aozoraBoot.recover();
  else{const url=new URL(location.href);if(!url.searchParams.has('_recover')){url.searchParams.set('_recover',Date.now());location.replace(url.href);}else{const state=document.getElementById('state');if(state)state.textContent='画面を読み込めませんでした。通信状態を確認して再読み込みしてください。';}}
}else{
const personalRecovery=await initPersonal();
const $=id=>document.getElementById(id);
const viewer=$('viewer'), library=$('library');
let navigation;
function setHomeVisible(visible){for(const id of ['readerHeader','stage','readerFooter'])$(id).inert=visible;document.body.classList.toggle('home-open',visible);}
let catalog, catalogPromise, active=null, record=null, ready=false;
const originalTargets=new WeakMap();
let ignoreOriginalBackdropUntil=0;
function registerOriginal(el,source){originalTargets.set(el,source);el.addEventListener('click',activateOriginal);}
function displayTitle(book){if(book.external)return book.title;return convert(book.title,{spelling:book.spelling}).map(s=>s.text).join('');}
function activateOriginal(event){
  const el=event.currentTarget;
  if(event.detail>0&&activation?.el===el&&activation.moved){event.preventDefault();return;}
  if(event.detail>0&&(event.pointerType==='touch'||(!event.pointerType&&activation?.el===el&&activation.type==='touch'))){event.preventDefault();return;}
  showOriginal(el);
}
let renderEpoch=0, loadEpoch=0, controller=null, idleTimer, saveTimer, searchTimer, toastTimer;
let blocks=[], chapters=[], searchMatches=[], shown=0,jumpMode='chapter';
let librarySearchKey=null,libraryScroll=0;
const searchKey=()=>JSON.stringify([libraryMode,$('query').value.trim(),searchOrder]);
let recent=storage.get('recent',[]), scaleIdx=storage.get('scale',3);
const savedFavorites=storage.get('favorites',[]);
let favorites=Array.isArray(savedFavorites)?[...new Set(savedFavorites.filter(Number.isSafeInteger))]:[],libraryMode='all',searchOrder='kana';
const starPath='m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.6l6.3-.9Z';
function updateFavoriteButton(button,book){
  const selected=favorites.includes(book.id),action=selected?'お気に入りから解除':'お気に入りに追加';
  button.dataset.favorite=book.id;button.setAttribute('aria-pressed',String(selected));button.setAttribute('aria-label',displayTitle(book)+'を'+action);button.title=action;button.disabled=false;
}
async function toggleFavorite(book){
  favorites=storage.get('favorites',favorites);
  favorites=favorites.includes(book.id)?favorites.filter(id=>id!==book.id):[book.id,...favorites];
  if(!await savePersonal('favorites',favorites))toast('この端末にお気に入りを保存できませんでした。');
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

function toast(text){const surface=[...document.querySelectorAll('dialog[open]')].at(-1)||document.body;if($('toast').parentElement!==surface)surface.append($('toast'));$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3500);}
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
function updateUI(){const p=maxScroll()?getPos()/maxScroll():0;$('seek').value=Math.round(p*1000);$('pct').textContent=Math.round(p*100)+'%';anchorIndex();updateBookmarks();}
function savePos(){if(!ready||!active)return;storage.set('position:'+active.id,{block:anchorIndex(),ratio:maxScroll()?getPos()/maxScroll():0,point:centerPoint(viewer,viewer.querySelectorAll('[data-block]'),record.blocks),at:Date.now()});storage.set('lastWork',active.id);}
function rememberReader(id){storage.set('lastWork',id);storage.set('lastView','reader');}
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
    const request=new AbortController(),timer=setTimeout(()=>request.abort(),15000);
    try{const response=await fetch('./catalog.json.gz',{signal:request.signal});if(!response.ok)throw new Error('作品目録を読み込めませんでした。');
    const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();if(!Array.isArray(data.books))throw new Error('作品目録が正しくありません。');catalog=data;return data;}
    catch(error){if(error.name==='AbortError')throw new Error('作品目録の取得に時間がかかっています。通信状態を確認して再読み込みしてください。');throw error;}finally{clearTimeout(timer);}
  })().catch(error=>{catalogPromise=null;throw error;});
  return catalogPromise;
}
async function showLibrary({fromNavigation=false}={}){
  if(!fromNavigation&&navigation?.work!==null){navigation.home();return;}
  savePos();loadEpoch++;renderEpoch++;controller?.abort();storage.set('lastView','home');
  wake();setHomeVisible(true);if(!library.open)library.show();if($('toast').classList.contains('show'))library.append($('toast'));$('closeLibrary').hidden=!active;
  try{await getCatalog();if(library.open)runSearch({restore:true});}catch(error){$('searchStatus').textContent=error.message;$('results').replaceChildren();const b=document.createElement('button');b.className='btn';b.textContent='再読み込み';b.onclick=showLibrary;$('results').append(b);}
}
function runSearch({restore=false}={}){
  if(!catalog)return;
  const key=searchKey(),same=key===librarySearchKey;
  const limit=same?Math.max(40,shown):40;
  const scroll=same?(restore?libraryScroll:library.scrollTop):0;
  librarySearchKey=key;
  const q=$('query').value.trim();
  const favoriteOnly=libraryMode==='favorites',ranking=libraryMode==='ranking';
  const scope=favoriteOnly?favorites.map(id=>catalog.books.find(b=>b.id===id)).filter(Boolean):ranking?(q?searchableBooks(catalog.books):rankedBooks(catalog.books)):catalog.books;
  $('searchOrder').hidden=!q;$('rankingSource').hidden=!ranking;
  if(q){searchMatches=sortBooks(searchBooks(scope,q),searchOrder);$('searchStatus').textContent=(favoriteOnly?'お気に入り · ':'')+`${searchMatches.length.toLocaleString()}作品 · 作品目録 ${catalog.updated}`;}
  else if(ranking){searchMatches=scope;$('searchStatus').textContent=RANKING_YEAR+'年 アクセスランキング · '+scope.length.toLocaleString()+'作品';}
  else if(favoriteOnly){searchMatches=scope;$('searchStatus').textContent='お気に入り · '+scope.length.toLocaleString()+'作品';}
  else{
    const recentIds=new Set(recent.map(x=>x.id));
    searchMatches=[...recent.map(x=>catalog.books.find(b=>b.id===x.id)).filter(Boolean),...catalog.books.filter(b=>!recentIds.has(b.id))];
    $('searchStatus').textContent='作品一覧 · '+catalog.books.length.toLocaleString()+'作品';
  }
  shown=0;$('results').replaceChildren();appendResults(limit);
  library.scrollTop=scroll;libraryScroll=library.scrollTop;
  if(!searchMatches.length)$('searchStatus').textContent=favoriteOnly&&!q?'お気に入りはまだありません。作品の星アイコンから登録できます。':'該当する作品がありません。作品名・作家名で検索できます。';
}
function appendResults(limit=40){
  const frag=document.createDocumentFragment();
  for(const book of searchMatches.slice(shown,shown+limit)){
    const b=document.createElement(book.external?'a':'button');b.className='book-row';b.dataset.book=book.id;if(book.external){b.href=book.card;b.target='_blank';b.rel='noopener';}
    const rank=rankingById.get(book.id),showRank=libraryMode==='ranking'||($('query').value.trim()&&searchOrder==='ranking');
    if(showRank&&rank){const number=document.createElement('span');number.className='rank-number';number.textContent=rank.rank+'位';b.append(number);}
    const copy=document.createElement('span');copy.className='book-copy';
    const title=document.createElement('span');title.className='book-title';title.textContent=displayTitle(book);copy.append(title);
    const meta=document.createElement('span');meta.className='book-meta';meta.textContent=book.author+(book.subtitle?' / '+book.subtitle:'');
    if(showRank&&rank)meta.append(document.createTextNode(' · '+rank.access.toLocaleString()+'アクセス'));if(book.external)meta.append(document.createTextNode(' · 青空文庫で開く'));
    const last=recent.find(x=>x.id===book.id);if(last){const badge=document.createElementNS('http://www.w3.org/2000/svg','svg');badge.setAttribute('viewBox','0 0 24 24');badge.setAttribute('class','bookmark');badge.setAttribute('role','img');badge.setAttribute('aria-label','しおり');const shape=document.createElementNS('http://www.w3.org/2000/svg','path');shape.setAttribute('d','M6 3h12v18l-6-4-6 4Z');badge.append(shape);meta.append(badge);}
    copy.append(meta);b.append(copy);
    if(!book.external)b.onclick=()=>navigate(book.id);
    if(rank?.rank<=500&&SYNOPSES[book.id])attachBookPreview(b,()=>showBookPreview(book));
    const item=document.createElement('div');item.className='book-item';
    const favorite=document.createElement('button');favorite.type='button';favorite.className='btn icon-btn favorite-toggle';
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',starPath);icon.append(path);favorite.append(icon);updateFavoriteButton(favorite,book);favorite.onclick=()=>toggleFavorite(book);
    item.append(b);if(!book.external)item.append(favorite);frag.append(item);
  }
  shown=Math.min(shown+limit,searchMatches.length);$('results').append(frag);$('moreResults').hidden=shown>=searchMatches.length;
}
let previewController=null,previewEpoch=0;
async function showBookPreview(book){
  const dialog=$('bookPreview');if(dialog.open)return;
  const epoch=++previewEpoch;previewController?.abort();const request=new AbortController();previewController=request;
  $('previewTitle').textContent=displayTitle(book);$('previewAuthor').textContent=book.author;
  $('previewSummary').textContent=SYNOPSES[book.id];$('previewCount').textContent='本文文字数：集計中…';
  $('readPreview').onclick=()=>{dialog.close();if(book.external)window.open(book.card,'_blank','noopener');else navigate(book.id);};
  dialog.showModal();const timer=setTimeout(()=>request.abort(),25000);
  try{const count=await bodyCount(book,cacheGet,request.signal);if(dialog.open&&epoch===previewEpoch)$('previewCount').textContent='本文文字数：'+count.toLocaleString('ja-JP')+'字';}
  catch{if(dialog.open&&epoch===previewEpoch)$('previewCount').textContent='本文文字数：取得できません（'+(book.external?'アプリ内に本文データなし':'通信または本文データを確認してください')+'）';}
  finally{clearTimeout(timer);}
}
$('closePreview').onclick=()=>$('bookPreview').close();
$('bookPreview').addEventListener('close',()=>{previewEpoch++;previewController?.abort();});
function navigate(id){commitSearch();navigation.open(id);}

let worker, jobId=0;
const jobs=new Map();
function ensureWorker(){
  if(worker)return worker;
  worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
  worker.onmessage=({data})=>{const job=jobs.get(data.id);if(!job)return;if(data.phase==='base'){job.preview=true;job.resolve(data);return;}jobs.delete(data.id);clearTimeout(job.timer);if(data.error){if(job.preview)job.complete({rubyWarning:data.error});else job.reject(new Error(data.error));}else{if(!job.preview)job.resolve(data);job.complete(data);}};
  worker.onerror=()=>{for(const job of jobs.values()){clearTimeout(job.timer);if(job.preview)job.complete({rubyWarning:'自動ルビの処理を続けられませんでした。'});else job.reject(new Error('変換処理を開始できませんでした。'));}jobs.clear();worker.terminate();worker=null;};
  return worker;
}
function transform(raw,book){
  let finish;const enhanced=new Promise(resolve=>finish=resolve);
  const base=(async()=>{
    try{return await new Promise((resolve,reject)=>{const w=ensureWorker(),id=++jobId;const timer=setTimeout(()=>{const job=jobs.get(id);if(!job)return;jobs.delete(id);if(job.preview)finish({rubyWarning:'自動ルビの準備がタイムアウトしました。'});else reject(new Error('変換処理がタイムアウトしました。'));if(!jobs.size){w.terminate();if(worker===w)worker=null;}},30000);jobs.set(id,{resolve,reject,complete:finish,timer,preview:false});w.postMessage({id,raw,book,preview:true});});}
    catch{
      const converted=transformBase(raw,book);let settled=false;
      const timer=setTimeout(()=>{if(!settled){settled=true;finish({rubyWarning:'自動ルビの準備がタイムアウトしました。'});}},30000);
      enhanceText(converted,nextFrame).then(value=>{if(!settled){settled=true;clearTimeout(timer);finish(value);}},error=>{if(!settled){settled=true;clearTimeout(timer);finish({rubyWarning:error.message});}});
      return converted;
    }
  })();
  return {base,enhanced};
}
async function applyEnhancement(converted,epoch,bookId){
  if(epoch!==loadEpoch||active?.id!==bookId||!ready)return;
  if(converted.rubyWarning){record={...record,rubyPending:false,rubyWarning:converted.rubyWarning};cachePut(record);toast('自動ルビを追加できませんでした。本文はそのまま読めます。');return;}
  const point=centerPoint(viewer,viewer.querySelectorAll('[data-block]'),record.blocks),position=getPos();
  record={...record,...converted,id:bookId,rubyWarning:null,savedAt:Date.now()};await render();if(epoch!==loadEpoch)return;
  if(point&&record.blocks[point.block]){const r=bookmarkRect(point),box=viewer.getBoundingClientRect();if(r)setPos(getPos()+(box.left+box.right)/2-(r.left+r.right)/2);else setPos(position);}else setPos(position);
  updateUI();cachePut(record);
}
async function openBook(id,{refresh=false}={}){
  const epoch=++loadEpoch;++renderEpoch;savePos();ready=false;stopGlide();controller?.abort();controller=new AbortController();const requestController=controller;
  if(library.open)libraryScroll=library.scrollTop;
  if(library.contains(document.activeElement))document.activeElement.blur();
  library.close();setHomeVisible(false);viewportLayout.sync();$('info').close();$('original').close();state('本文を準備しています…');wake();
  let restoringCache=false,enhanced=null;
  try{
    await getCatalog();if(epoch!==loadEpoch)return;
    const book=catalog.books.find(b=>b.id===Number(id));if(!book)throw new Error('この作品は目録にありません。');
    active=book;record=null;$('bookmarkBtn').disabled=true;$('jumpMode').disabled=true;$('bookmarkMarkers').replaceChildren();
    $('workTitle').textContent=displayTitle(book);$('workAuthor').textContent=book.author;document.title=displayTitle(book)+' ― '+book.author+' | 青空ビューワー';
    let cached=refresh?undefined:await cacheGet(book.id);if(epoch!==loadEpoch)return;
    const sourceKey=book.path+'@'+book.updated;
    let saved=true,fromCache=false;
    if(usableRecord(cached,sourceKey,VERSION)) {record=cached;fromCache=true;restoringCache=true;if((cached.rubyPending||cached.rubyWarning)&&typeof cached.raw==='string'){const work=transform(cached.raw,book);enhanced=work.base.then(()=>work.enhanced).catch(error=>({rubyWarning:error.message}));}}
    else{
      let raw=cached?.sourceKey===sourceKey&&typeof cached.raw==='string'?cached.raw:null;
      if(!raw){
        state('青空文庫の本文を取得しています…');
        const timeout=setTimeout(()=>requestController.abort(),25000);
        try{const response=await fetch(sourceURL(book),{signal:requestController.signal});if(!response.ok)throw new Error(response.status===404?'この作品の本文は配信元のミラーにまだありません。図書カードから原文を読めます。':'本文を取得できませんでした。通信状態を確認して再試行してください。');raw=new TextDecoder(book.encoding?.toLowerCase().includes('utf')?'utf-8':'shift_jis').decode(await response.arrayBuffer());}
        finally{clearTimeout(timeout);}
      }
      if(epoch!==loadEpoch)return;state('仮名遣いとルビを整えています…');
      const work=transform(raw,book),converted=await work.base;enhanced=work.enhanced;if(epoch!==loadEpoch)return;
      if(!converted.blocks.some(b=>b.text.trim()))throw new Error('本文を読み取れませんでした。');
      record={...converted,id:book.id,sourceKey,raw,savedAt:Date.now()};cachePut(record).then(ok=>{if(!ok&&epoch===loadEpoch&&ready)toast('本文は読めますが、この端末に保存できませんでした。');});
    }
    if(epoch!==loadEpoch)return;
    await render();if(epoch!==loadEpoch)return;
    $('state').hidden=true;ready=true;detectSign();
    const pos=storage.get('position:'+book.id),point=pos?.point;
    if(point&&Number.isInteger(point.block)&&Number.isInteger(point.offset)&&record.blocks[point.block]&&point.offset>=0&&point.offset<record.blocks[point.block].text.length){const r=bookmarkRect(point),box=viewer.getBoundingClientRect();if(r)setPos(getPos()+(box.left+box.right)/2-(r.left+r.right)/2);else setPos(0);}
    else if(pos&&Number.isInteger(pos.block)&&blocks[pos.block]){anchor=pos.block;alignTo(blocks[pos.block]);}else setPos(0);
    updateUI();rememberReader(book.id);recent=[{id:book.id,at:Date.now()},...recent.filter(x=>x.id!==book.id)].slice(0,30);storage.set('recent',recent);
    viewer.focus({preventScroll:true});wake();if(enhanced)enhanced.then(value=>applyEnhancement(value,epoch,book.id)).catch(()=>{});
    if(!saved)toast('本文は読めますが、この端末に保存できませんでした。');else toast(fromCache?'保存した本文を開きました。':'変換した言葉はクリック・長押しで原文を表示できます。');
  }catch(error){
    if(epoch!==loadEpoch)return;
    if(restoringCache){try{await cacheDelete(Number(id));}catch{}return openBook(id,{refresh:true});}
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
function bookmarks(){
  if(!active||!record)return [];
  const saved=storage.get('bookmarks:'+active.id,[]);
  return Array.isArray(saved)?saved.filter(p=>p&&Number.isInteger(p.block)&&Number.isInteger(p.offset)&&p.offset>=0&&record.blocks[p.block]&&p.offset<record.blocks[p.block].text.length):[];
}
function bookmarkRect(point){return pointRect(viewer.querySelector('[data-block="'+point.block+'"]'),record.blocks[point.block],point);}
function bookmarkTargets(dir){
  const box=viewer.getBoundingClientRect(),middle=(box.left+box.right)/2,tolerance=parseFloat(getComputedStyle(viewer).fontSize)*.6;
  return bookmarks().map(point=>({point,rect:bookmarkRect(point)})).filter(x=>x.rect&&(dir>0?(x.rect.left+x.rect.right)/2<middle-tolerance:(x.rect.left+x.rect.right)/2>middle+tolerance)).sort((a,b)=>dir>0?b.rect.left-a.rect.left:a.rect.left-b.rect.left);
}
function updateBookmarks(){
  if(!ready||!record)return;
  const marks=bookmarks(),box=viewer.getBoundingClientRect(),stage=$('stage').getBoundingClientRect(),middle=(box.left+box.right)/2,tolerance=parseFloat(getComputedStyle(viewer).fontSize)*.6;
  let marked=false;const fragment=document.createDocumentFragment();
  for(const point of marks){const r=bookmarkRect(point);if(!r)continue;const x=(r.left+r.right)/2;if(Math.abs(x-middle)<tolerance)marked=true;if(x<box.left||x>box.right)continue;const mark=document.createElement('span');mark.className='reading-bookmark';mark.style.left=(x-stage.left)+'px';mark.style.top=(box.top-stage.top+(parseFloat(getComputedStyle(viewer).paddingTop)||0)-18)+'px';fragment.append(mark);}
  $('bookmarkMarkers').replaceChildren(fragment);$('bookmarkBtn').disabled=false;$('jumpMode').disabled=false;$('bookmarkBtn').setAttribute('aria-pressed',String(marked));$('bookmarkBtn').setAttribute('aria-label',marked?'中央の行の栞を外す':'中央の行に栞を挟む');$('bookmarkBtn').title=$('bookmarkBtn').getAttribute('aria-label');
  $('jumpMode').textContent=jumpMode==='chapter'?'章':'栞';$('jumpMode').setAttribute('aria-label',jumpMode==='chapter'?'章送り中：栞送りに切り替える':'栞送り中：章送りに切り替える');
  $('nextCh').setAttribute('aria-label',jumpMode==='bookmark'?'次の栞へ':'次の章へ');$('prevCh').setAttribute('aria-label',jumpMode==='bookmark'?'前の栞へ':'前の章へ');
  $('nextCh').disabled=jumpMode==='bookmark'&&!bookmarkTargets(1).length;$('prevCh').disabled=jumpMode==='bookmark'&&!bookmarkTargets(-1).length;
}
async function toggleBookmark(){
  if(!ready||!record)return;
  const point=centerPoint(viewer,viewer.querySelectorAll('[data-block]'),record.blocks);
  if(!point){toast('栞を挟む行を取得できませんでした。');return;}
  const saved=storage.get('bookmarks:'+active.id,[]),r=bookmarkRect(point),tolerance=parseFloat(getComputedStyle(viewer).fontSize)*.6;
  const found=saved.findIndex(p=>{if(!record.blocks[p.block]||p.offset>=record.blocks[p.block].text.length)return false;const old=bookmarkRect(p);return r&&old&&Math.abs((r.left+r.right-old.left-old.right)/2)<tolerance;});
  if(found>=0)saved.splice(found,1);else saved.push(point);
  saved.sort((a,b)=>a.block-b.block||a.offset-b.offset);
  if(!await savePersonal('bookmarks:'+active.id,saved))toast('この端末に栞を保存できませんでした。');
  updateBookmarks();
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
$('closeLibrary').onclick=()=>{if(active)navigate(active.id);};library.addEventListener('cancel',e=>e.preventDefault());
$('searchForm').onsubmit=e=>{e.preventDefault();clearTimeout(searchTimer);commitSearch();runSearch();};
$('query').oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,120);};
let searchHistory=cleanHistory(storage.get('searchHistory',null)),pendingDelete=null;
function storeHistory(){storage.set('searchHistory',searchHistory);}
function renderHistory(){
  const box=$('searchHistory');box.replaceChildren();
  for(const query of searchHistory){
    const chip=document.createElement('button');chip.type='button';chip.textContent=query;
    chip.onclick=()=>{$('query').value=query;clearTimeout(searchTimer);commitSearch();runSearch();};
    attachBookPreview(chip,()=>{pendingDelete=query;$('deleteSearchWord').textContent=query;$('deleteSearchDialog').showModal();});
    box.append(chip);
  }
  box.scrollLeft=0;
}
function commitSearch(){const query=$('query').value.trim();if(!query)return;searchHistory=rememberSearch(searchHistory,query);storeHistory();renderHistory();}
$('cancelSearchDelete').onclick=()=>$('deleteSearchDialog').close();
$('confirmSearchDelete').onclick=()=>{if(pendingDelete!==null){searchHistory=forgetSearch(searchHistory,pendingDelete);storeHistory();renderHistory();}$('deleteSearchDialog').close();};
$('deleteSearchDialog').addEventListener('close',()=>{pendingDelete=null;});
renderHistory();
$('moreResults').onclick=()=>appendResults();
$('zoomOut').onclick=()=>{if(scaleIdx>0){scaleIdx--;applyScale();}};$('zoomIn').onclick=()=>{if(scaleIdx<scales.length-1){scaleIdx++;applyScale();}};
$('infoBtn').onclick=showInfo;$('closeOriginal').onclick=()=>$('original').close();$('closeInfo').onclick=()=>$('info').close();
$('settingsBtn').onclick=()=>{$('savedDataMessage').textContent='お気に入り '+storage.get('favorites',[]).length+'件・栞 '+Object.entries(exportPersonal().values).filter(([k])=>k.startsWith('bookmarks:')).reduce((n,[,v])=>n+v.length,0)+'件';$('settings').showModal();wake();};$('closeSettings').onclick=()=>$('settings').close();
function setRubyVisible(value){showRuby=value;$('rubyToggle').checked=showRuby;storage.set('ruby',showRuby);document.body.classList.toggle('hide-ruby',!showRuby);updateRubyButton();}
$('rubyToggle').onchange=()=>setRubyVisible($('rubyToggle').checked);
$('rubyBtn').onclick=()=>setRubyVisible(!showRuby);
$('bookmarkBtn').onclick=toggleBookmark;
$('jumpMode').onclick=()=>{jumpMode=jumpMode==='chapter'?'bookmark':'chapter';updateBookmarks();};
function setLibraryMode(value){libraryMode=value;for(const [id,mode] of [['allBooksFilter','all'],['favoritesFilter','favorites'],['rankingFilter','ranking']])$(id).setAttribute('aria-pressed',String(value===mode));runSearch();}
$('favoritesFilter').onclick=()=>setLibraryMode('favorites');$('allBooksFilter').onclick=()=>setLibraryMode('all');$('rankingFilter').onclick=()=>setLibraryMode('ranking');
function setSearchOrder(value){searchOrder=value;$('kanaOrder').setAttribute('aria-pressed',String(value==='kana'));$('rankingOrder').setAttribute('aria-pressed',String(value==='ranking'));runSearch();}
$('kanaOrder').onclick=()=>setSearchOrder('kana');$('rankingOrder').onclick=()=>setSearchOrder('ranking');
$('exportData').onclick=()=>{const blob=new Blob([JSON.stringify(exportPersonal(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='aozora-favorites-bookmarks.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('importData').onchange=async()=>{const file=$('importData').files?.[0];if(!file)return;try{if(file.size>5e6)throw Error('保存ファイルが大きすぎます。');await importPersonal(JSON.parse(await file.text()));favorites=storage.get('favorites',[]);if(library.open)runSearch();if(ready)updateBookmarks();$('savedDataMessage').textContent='お気に入りと栞を復元しました。';}catch(error){$('savedDataMessage').textContent=error.message;}finally{$('importData').value='';}};
addEventListener('storage',event=>{if(event.key==='aozora:favorites'){favorites=storage.get('favorites',[]);if(library.open)runSearch();}if(event.key?.startsWith('aozora:bookmarks:')&&ready)updateBookmarks();});
$('reconvertBtn').onclick=async()=>{const id=active.id;try{await cacheDelete(id);}catch{}openBook(id,{refresh:true});};
for(const d of document.querySelectorAll('dialog')){d.addEventListener('close',wake);d.addEventListener('click',e=>{if(e.target===d&&d!==library){if(d===$('original')&&Date.now()<ignoreOriginalBackdropUntil)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});}
$('topBtn').onclick=()=>glideTo(0);
function jumpChapter(dir){if(jumpMode==='bookmark'){const target=bookmarkTargets(dir)[0];if(target){const box=viewer.getBoundingClientRect();glideTo(getPos()+(box.left+box.right)/2-(target.rect.left+target.rect.right)/2);}return;}const i=anchorIndex();if(dir>0){const next=chapters.find(el=>blocks.indexOf(el)>i+1);if(next)alignTo(next,true);else glideTo(maxScroll());}else{const prev=chapters.filter(el=>blocks.indexOf(el)<=i-2).at(-1);if(prev)alignTo(prev,true);else glideTo(0);}}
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
let resizeTimer,resizePoint=null;
function resizeLayout(){
  if(ready&&!resizePoint)resizePoint=centerPoint(viewer,viewer.querySelectorAll('[data-block]'),record.blocks);
  const i=anchor,wasReady=ready,epoch=loadEpoch;clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{applyScale(false);if(ready&&wasReady&&epoch===loadEpoch){detectSign();const r=resizePoint&&record.blocks[resizePoint.block]?bookmarkRect(resizePoint):null;if(r){const box=viewer.getBoundingClientRect();setPos(getPos()+(box.left+box.right)/2-(r.left+r.right)/2);}else alignTo(blocks[i]);updateUI();}resizePoint=null;},180);
}
const viewportLayout=installViewport(window,document.documentElement,resizeLayout);
addEventListener('pagehide',savePos);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')savePos();});
applyScale(false);wake();if(personalRecovery.restored)toast('予備コピーに残っていたお気に入り・栞を読み込みました。');
const initial=new URLSearchParams(location.search).get('work');
const lastWork=storage.get('lastWork',recent[0]?.id);
const initialWork=initial&&/^\d{1,6}$/.test(initial)?Number(initial):storage.get('lastView')!=='home'&&Number.isSafeInteger(lastWork)&&lastWork>0?lastWork:null;
navigation=installNavigation(window,{initialWork,onHome:()=>showLibrary({fromNavigation:true}),onWork:openBook,onExitPrompt:()=>toast('もう一度戻ると終了します'),dismissOverlay:()=>{const dialog=[...document.querySelectorAll('dialog[open]')].filter(d=>d!==library).at(-1);if(!dialog)return false;dialog.close();return true;}});
if(initialWork!==null)openBook(initialWork);else showLibrary({fromNavigation:true});
window.__aozoraBoot?.ready();
startFirebaseSync({status:$('syncStatus'),button:$('syncLogin'),retry:$('syncRetry'),emailForm:$('syncEmailForm'),emailInput:$('syncEmail'),passwordInput:$('syncPassword'),emailLogin:$('syncEmailLogin'),emailRegister:$('syncEmailRegister'),emailLink:$('syncEmailLink'),onChange:()=>{favorites=storage.get('favorites',[]);if(library.open)runSearch();if(ready)updateBookmarks();}});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{});
}
