const DB_NAME = 'aozora-viewer-v1';
let opened;
function open() {
  if (!opened) opened = new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB_NAME,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('works',{keyPath:'id'});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
    req.onblocked=()=>reject(new Error('保存領域を開けませんでした'));
  });
  return opened;
}
export async function cacheGet(id) {
  try {const db=await open();return await new Promise((resolve,reject)=>{const r=db.transaction('works').objectStore('works').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
  catch { return undefined; }
}
export async function cachePut(record) {
  try {const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction('works','readwrite');tx.objectStore('works').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});return true;}
  catch { return false; }
}
export async function cacheDelete(id) {
  const db=await open();await new Promise((resolve,reject)=>{const tx=db.transaction('works','readwrite');tx.objectStore('works').delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});
}
export const storage = {
  get(key, fallback=null) {try{return JSON.parse(localStorage.getItem('aozora:'+key))??fallback;}catch{return fallback;}},
  set(key, value) {try{localStorage.setItem('aozora:'+key,JSON.stringify(value));return true;}catch{return false;}}
};
