const DB_NAME = 'aozora-viewer-v1';
let opened;
function open() {
  if (!opened) opened = new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('works',{keyPath:'id'});
    req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();opened=null;};resolve(db);};
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('保存領域を開けませんでした'));
  }).catch(error=>{opened=null;throw error;});
  return opened;
}
export async function cacheGet(id) {
  try {const db=await open();return await new Promise((resolve,reject)=>{const r=db.transaction('works').objectStore('works').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
  catch { opened=null;return undefined; }
}
export async function cachePut(record) {
  try {const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction('works','readwrite');tx.objectStore('works').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});return true;}
  catch { opened=null;return false; }
}
export async function cacheDelete(id) {
  const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction('works','readwrite');tx.objectStore('works').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
}
export function usableRecord(record,sourceKey,version){
  if(record?.sourceKey!==sourceKey||record.version!==version||!Array.isArray(record.blocks)||!record.blocks.length)return false;
  return record.blocks.some(b=>typeof b?.text==='string'&&b.text.trim())&&record.blocks.every(b=>typeof b?.text==='string'&&Array.isArray(b.ruby)&&Array.isArray(b.notes)&&Array.isArray(b.segments)&&
    b.ruby.every(r=>Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end<=b.text.length&&r.end>r.start&&typeof r.reading==='string')&&
    b.segments.every(s=>typeof s?.text==='string'&&typeof s.original==='string'&&Number.isInteger(s.start)&&Number.isInteger(s.end))&&b.segments.map(s=>s.original).join('')===b.text);
}
export const storage = {
  get(key, fallback=null) {try{return JSON.parse(localStorage.getItem('aozora:'+key))??fallback;}catch{return fallback;}},
  set(key, value) {try{localStorage.setItem('aozora:'+key,JSON.stringify(value));return true;}catch{return false;}}
};
