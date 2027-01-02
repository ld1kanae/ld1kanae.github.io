const CACHE='shiori-static-36'
const files=['./','./index.html','./style.css','./app.js','./genres.js','./cards.js','./scene-tags.js','./manifest.webmanifest','./icon.svg','./192.png','./512.png']
const fontURL='https://fonts.gstatic.com/s/notoserifjp/v34/xn71YHs72GKoTvER4Gn3b5eMRtWGkp6o7MjQ2bwxOubA.ttf'
self.oninstall=e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(path=>new Request(path+'?v=36',{cache:'reload'})))).then(async()=>{
 const cache=await caches.open(CACHE)
 // Keep the reader usable if the font host is temporarily unavailable.
 await cache.add(fontURL).catch(()=>{})
 return self.skipWaiting()
}))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('shiori-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 if(e.request.method==='GET'&&e.request.url===fontURL){
  e.respondWith(caches.open(CACHE).then(async cache=>{
   const hit=await cache.match(fontURL)
   if(hit)return hit
   const response=await fetch(e.request)
   if(response.ok)await cache.put(fontURL,response.clone()).catch(()=>{})
   return response
  }))
  return
 }
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))
}
