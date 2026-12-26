const version='clalingo-10'
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(['./','index.html','style.css','firebase-config.json','history.js','sync.js','app.js','lessons.js','wordnet-license.txt','app.webmanifest','192.png','512.png'].map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('clalingo-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(!url.pathname.startsWith("/__/")&&e.request.method==='GET'&&url.href.startsWith(self.registration.scope))
 e.respondWith(caches.open(version).then(async c=>await c.match(e.request,{ignoreSearch:true})||fetch(e.request)))
}
