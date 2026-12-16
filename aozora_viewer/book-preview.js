import {parseAozora,sourceURL} from './engine.js';
export function countBody(blocks){return blocks.reduce((sum,b)=>sum+Array.from(b.text.replace(/\s/gu,'')).length,0);}
export async function bodyCount(book,cacheGet,signal){
  if(book.external)throw Error('アプリ内に本文データがありません。');
  const cached=await cacheGet(book.id);
  if(cached?.sourceKey===book.path+'@'+book.updated){
    if(typeof cached.raw==='string')return countBody(parseAozora(cached.raw).blocks);
    if(Array.isArray(cached.blocks))return countBody(cached.blocks);
  }
  const response=await fetch(sourceURL(book),{signal});
  if(!response.ok)throw Error('本文を取得できませんでした。');
  const raw=new TextDecoder(book.encoding?.toLowerCase().includes('utf')?'utf-8':'shift_jis').decode(await response.arrayBuffer());
  const blocks=parseAozora(raw).blocks;
  if(!blocks.some(b=>b.text.trim()))throw Error('本文を読み取れませんでした。');
  return countBody(blocks);
}
export function attachBookPreview(el,show){
  let press=null,swallow=false;
  const cancel=()=>{if(press)clearTimeout(press.timer);press=null;};
  el.classList.add('has-preview');
  el.setAttribute('aria-haspopup','dialog');
  el.addEventListener('pointerdown',e=>{
    cancel();swallow=false;if(!e.isPrimary||e.button!==0)return;
    const p={x:e.clientX,y:e.clientY,id:e.pointerId};
    p.timer=setTimeout(()=>{if(press!==p)return;press=null;swallow=true;show();},500);press=p;
  });
  el.addEventListener('pointermove',e=>{if(press&&(Math.abs(e.clientX-press.x)>10||Math.abs(e.clientY-press.y)>10))cancel();},{passive:true});
  for(const type of ['pointerup','pointercancel','pointerleave'])el.addEventListener(type,cancel,{passive:true});
  el.addEventListener('click',e=>{if(swallow){swallow=false;e.preventDefault();e.stopImmediatePropagation();}},true);
  el.addEventListener('contextmenu',e=>{e.preventDefault();cancel();if(!swallow){swallow=true;show();}});
  el.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();show();}});
}
