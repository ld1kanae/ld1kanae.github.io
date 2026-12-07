const CACHE='aozora-viewer-shell-20261207-9';
const FILES=['./','./index.html','./style.css','./app.js','./engine.js','./rules.js','./ruby-rules.js','./gaiji.js','./cache.js','./worker.js','./transform.js','./auto-ruby.js','./reading-hints.js','./joyo.js','./vendor/kuromoji.js','./catalog.json.gz'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('aozora-viewer-shell-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})());});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(new URL('./',self.location).pathname))return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);try{const response=await fetch(event.request);if(response.ok)await cache.put(event.request,response.clone());return response;}catch{const cached=await cache.match(event.request,{ignoreSearch:event.request.mode==='navigate'});return cached||Response.error();}})());
});
