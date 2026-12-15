const version='bunko-editor-v1'
const files=['bunko-editor.html','../aozora_viewer/reader-points.js',...['app.js','formatter.js','reader.js','cloud.js','storage.js','style.css','book.svg','manifest.webmanifest','setup.html'].map(p=>'bunko-editor/'+p)]
const urls=files.map(s=>new URL(s,self.location).href)
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(urls)))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 if(e.request.method!=='GET'||!urls.includes(e.request.url))return
 e.respondWith((async()=>{
  const c=await caches.open(version)
  try{
   const r=await fetch(e.request,{cache:'no-cache'})
   if(r.ok)await c.put(e.request,r.clone())
   return r
  }catch{return c.match(e.request)}
 })())
}
