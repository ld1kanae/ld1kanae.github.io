const CACHE='shiori-static-7'
const files=['./','./index.html','./style.css','./app.js','./genres.js','./cards.js','./manifest.webmanifest','./icon.svg','./192.png','./512.png']
self.oninstall=e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(path=>new Request(path+'?v=7',{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('shiori-static-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))
}
