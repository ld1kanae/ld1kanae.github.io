const version='bunko-editor-v7'
const files=['bunko-editor.html','../aozora_viewer/reader-points.js',...['app.js?v=7','formatter.js','reader.js','cloud.js','drive.js?v=7','versions.js','storage.js','history.js','style.css','book.svg','manifest.webmanifest','setup.html'].map(p=>'bunko-editor/'+p)]
const urls=files.map(s=>new URL(s,self.location).href)
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{
 await self.clients.claim()
 for(const key of await caches.keys()){
  if(/^bunko-editor-v[0-9]+$/.test(key)&&key!==version)await caches.delete(key)
 }
})())
self.onfetch=e=>{
 if(e.request.method!=='GET'||!urls.includes(e.request.url))return
 e.respondWith((async()=>{
  const c=await caches.open(version)
  try{
   const r=await fetch(e.request,{cache:'no-cache'})
   if(r.ok)await c.put(e.request,r.clone()).catch(()=>{})
   else if(r.status>=500)return (await c.match(e.request))||r
   return r
  }catch{return c.match(e.request)}
 })())
}
