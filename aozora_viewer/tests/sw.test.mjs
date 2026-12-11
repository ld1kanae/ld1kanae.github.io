import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs/promises';
const source=await fs.readFile(new URL('../sw.js',import.meta.url),'utf8');
function worker({openFails=false,putFails=false,cacheHit,networkFails=false,offlineInstall=false}={}){
 const handlers={},calls=[];const cache={match:async()=>cacheHit?.clone(),put:async()=>{if(putFails)throw new DOMException('full','QuotaExceededError');},addAll:async()=>{if(offlineInstall)throw new TypeError('offline');}};
 const self={location:new URL('https://reader.example/aozora_viewer/sw.js'),addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting:async()=>calls.push('skipWaiting'),clients:{claim:async()=>calls.push('claim')}};
 const context=vm.createContext({self,URL,Request,Response,Set,Error,setTimeout,clearTimeout,caches:{open:async()=>{if(openFails)throw Error('blocked');return cache;},keys:async()=>[],delete:async()=>true},fetch:async request=>{calls.push(String(request.url||request));if(networkFails)throw Error('offline');return new Response('fresh');}});vm.runInContext(source,context);
 const fetch=async(path,mode='cors')=>{let response;handlers.fetch({request:{url:'https://reader.example/aozora_viewer/'+path,method:'GET',mode},respondWith:p=>response=p});return response;};
 const lifecycle=async name=>{let promise;handlers[name]({waitUntil:p=>promise=p});await promise;};return{fetch,lifecycle,calls};
}
test('cache unavailable or full never discards a successful online response',async()=>{
 for(const options of [{openFails:true},{putFails:true}]){const w=worker(options),r=await w.fetch('app.js');assert.equal(await r.text(),'fresh');assert.equal(w.calls.length,1);}
});
test('missing shell entries are fetched and an offline saved entry remains readable',async()=>{
 assert.equal(await (await worker().fetch('engine.js')).text(),'fresh');const w=worker({cacheHit:new Response('installed'),networkFails:true});assert.equal(await (await w.fetch('app.js')).text(),'installed');assert.equal(w.calls.length,0);
});
test('shell HTML and modules use the installed version rather than mixing network versions',async()=>{
 const w=worker({cacheHit:new Response('same build')});assert.equal(await (await w.fetch('?work=624','navigate')).text(),'same build');assert.equal(await (await w.fetch('app.js?build=10')).text(),'same build');assert.equal(w.calls.length,0);
});
test('explicit startup recovery bypasses the saved HTML',async()=>{
 const w=worker({cacheHit:new Response('broken shell')});assert.equal(await (await w.fetch('?_recover=1','navigate')).text(),'fresh');assert.equal(w.calls.length,1);
});
test('failed offline shell installation does not replace a working installed version',async()=>{
 const w=worker({offlineInstall:true});await assert.rejects(w.lifecycle('install'));assert(!w.calls.includes('skipWaiting'));
 const blocked=worker({openFails:true});await blocked.lifecycle('install');await blocked.lifecycle('activate');assert(blocked.calls.includes('claim'));
});
