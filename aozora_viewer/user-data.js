// Small personal data is independent of the disposable novel/dictionary cache.
const PREFIX='aozora:',BACKUP=PREFIX+'backup:',DB='aozora-reader-data-v1';
const memory=new Map();let opened;
const listeners=new Set();
export function subscribePersonal(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
// Remote application deliberately bypasses the local change journal.
export function applyRemotePersonal(key,value){
 if(!personalKey(key)||!valid(key,value))throw Error('保存データの形式が正しくありません。');
 if(!writeLocal(key,value))throw Error('同期データをこの端末に保存できませんでした。');
 memory.set(key,structuredClone(value));void backup(key,value);
}
export const personalKey=key=>key==='favorites'||/^bookmarks:\d+$/.test(key);
const valid=(key,value)=>Array.isArray(value)&&(key==='favorites'?value.every(id=>Number.isSafeInteger(id)&&id>0):value.every(p=>p&&Number.isInteger(p.block)&&p.block>=0&&Number.isInteger(p.offset)&&p.offset>=0));
const bounded=(promise,fallback)=>{let timer;return Promise.race([promise,new Promise(resolve=>timer=setTimeout(()=>resolve(fallback),1200))]).finally(()=>clearTimeout(timer));};
function parse(raw){try{return JSON.parse(raw);}catch{return undefined;}}
function local(key){try{return {available:true,value:parse(localStorage.getItem(PREFIX+key)),backup:parse(localStorage.getItem(BACKUP+key))};}catch{return {available:false};}}
function writeLocal(key,value){
 let backupSaved=false,primarySaved=false;const entry={value,at:Date.now()};
 try{localStorage.setItem(BACKUP+key,JSON.stringify(entry));backupSaved=true;}catch{}
 try{localStorage.setItem(PREFIX+key,JSON.stringify(value));primarySaved=true;}catch{}
 if(backupSaved&&!primarySaved)try{localStorage.setItem(BACKUP+key,JSON.stringify({...entry,primaryFailed:true}));}catch{}
 return primarySaved||backupSaved;
}
async function db(){
 if(!opened)opened=bounded(new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore('values',{keyPath:'key'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('blocked'));}),null).catch(()=>null);
 const result=await opened;if(!result)opened=null;return result;
}
async function readBackups(){try{const database=await db();if(!database)return [];return await bounded(new Promise((resolve,reject)=>{const req=database.transaction('values').objectStore('values').getAll();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);}),[]);}catch{return [];}}
function backup(key,value){
 const entry={key,value:structuredClone(value),at:Date.now()};
 const save=async()=>{try{const database=await db();if(!database)return false;return await bounded(new Promise((resolve,reject)=>{const tx=database.transaction('values','readwrite'),store=tx.objectStore('values'),req=store.get(key);req.onsuccess=()=>{if(!req.result||req.result.at<=entry.at)store.put(entry);};tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);}),false);}catch{return false;}};
 return save();
}
export function getPersonal(key,fallback=null){
 const stored=local(key);
 if(valid(key,stored.value)&&!stored.backup?.primaryFailed){memory.set(key,stored.value);return structuredClone(stored.value);}
 const value=valid(key,stored.backup?.value)?stored.backup.value:memory.get(key);
 if(!valid(key,value))return fallback;
 memory.set(key,value);if(stored.available)writeLocal(key,value);return structuredClone(value);
}
export async function savePersonal(key,value){
 if(!personalKey(key)||!valid(key,value))throw Error('保存データの形式が正しくありません。');
 const previous=getPersonal(key,[]),before=local(key),known=memory.has(key)||valid(key,before.value)||valid(key,before.backup?.value);
 if(!known){const copy=(await readBackups()).find(row=>row.key===key);if(valid(key,copy?.value))value=key==='favorites'?[...new Set([...copy.value,...value])]:[...new Map([...copy.value,...value].map(p=>[p.block+':'+p.offset,p])).values()];}
 memory.set(key,structuredClone(value));const localSaved=writeLocal(key,value),pending=backup(key,value);for(const fn of listeners)fn(key,previous,value);return localSaved||await pending;
}
export async function initPersonal(){
 const copies=await readBackups(),keys=new Set(copies.map(x=>x.key).filter(personalKey));let restored=0;
 try{for(let i=0;i<localStorage.length;i++){const name=localStorage.key(i);const key=name.startsWith(BACKUP)?name.slice(BACKUP.length):name.startsWith(PREFIX)?name.slice(PREFIX.length):'';if(personalKey(key))keys.add(key);}}catch{}
 for(const copy of copies)if(personalKey(copy.key)&&valid(copy.key,copy.value))memory.set(copy.key,copy.value);
 for(const key of keys){const before=local(key),value=getPersonal(key);if(value!==null){if(!valid(key,before.value))restored++;backup(key,value);}}
 return {restored};
}
export function exportPersonal(){
 const values={};for(const key of memory.keys()){const value=getPersonal(key);if(personalKey(key)&&valid(key,value))values[key]=value;}
 return {app:'aozora-viewer',version:1,values};
}
export async function importPersonal(data){
 if(data?.app!=='aozora-viewer'||data.version!==1||!data.values||typeof data.values!=='object')throw Error('青空ビューワーの保存ファイルではありません。');
 const entries=Object.entries(data.values);if(entries.some(([key,value])=>!personalKey(key)||!valid(key,value)))throw Error('保存ファイルの内容が正しくありません。');
 for(const [key,incoming] of entries){const current=getPersonal(key,[]),merged=key==='favorites'?[...new Set([...current,...incoming])]:[...new Map([...current,...incoming].map(point=>[point.block+':'+point.offset,point])).values()].sort((a,b)=>a.block-b.block||a.offset-b.offset);if(!await savePersonal(key,merged))throw Error('この端末に保存できませんでした。');}
 return entries.length;
}
