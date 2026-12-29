const CACHE='aozora-viewer-shell-20261216-sync-5-name-startup-ranking-preview-history-favicon-more-500-shiori-source-53013';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon-180.png','./icons/icon-192.png','./icons/icon-512.png','./style.css','./app.js','./ranking.js','./synopses.js','./synopses-101.js','./synopses-151.js','./synopses-201.js','./synopses-251.js','./synopses-301.js','./synopses-351.js','./synopses-401.js','./synopses-446.js','./search-history.js','./book-preview.js','./book-order.js','./engine.js','./rules.js','./ruby-rules.js','./gaiji.js','./cache.js','./user-data.js','./firebase-config.js','./firebase-sync.js','./email-auth.js','./sync-model.js','./reader-points.js','./viewport.js','./worker.js','./transform.js','./auto-ruby.js','./reading-hints.js','./joyo.js','./vendor/kuromoji.js','./catalog.json.gz'];
const base=new URL('./',self.location);
const shellPaths=new Set(FILES.map(file=>new URL(file,base).pathname));
const limited=async(promise)=>{let timer;try{return await Promise.race([promise,new Promise(resolve=>timer=setTimeout(()=>resolve(undefined),700))]);}finally{clearTimeout(timer);}};
async function openCache(){try{return await limited(caches.open(CACHE));}catch{return null;}}
async function match(cache,request,options){try{return await limited(cache?.match(request,options));}catch{return undefined;}}
async function store(cache,request,response){if(cache&&response.ok){try{await limited(cache.put(request,response.clone()));}catch{}}}
self.addEventListener('install',event=>{event.waitUntil((async()=>{
  const cache=await openCache();
  if(cache){try{await cache.addAll(FILES.map(file=>new Request(new URL(file,base),{cache:'reload'})));}catch(error){if(!['QuotaExceededError','SecurityError'].includes(error.name))throw error;}}
  await self.skipWaiting();
})());});
self.addEventListener('activate',event=>{event.waitUntil((async()=>{
  try{for(const key of await limited(caches.keys())||[])if(key.startsWith('aozora-viewer-shell-')&&key!==CACHE)await caches.delete(key);}catch{}
  await self.clients.claim();
})());});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;
  event.respondWith((async()=>{
    const cache=await openCache();
    // The HTML and its modules come from one installed shell version. Missing
    // entries are fetched afresh; failure to persist never discards a response.
    const isShell=shellPaths.has(url.pathname),navigation=event.request.mode==='navigate';
    const key=navigation?new URL('./',base).href:event.request;
    const cached=await match(cache,key,{ignoreSearch:isShell});
    if(isShell&&cached&&!(navigation&&url.searchParams.has('_recover')))return cached;
    try{
      const response=await fetch(event.request,{cache:isShell?'reload':'default'});
      if(!response.ok&&cached)return cached;
      await store(cache,key,response);return response;
    }catch{return cached||Response.error();}
  })());
});
