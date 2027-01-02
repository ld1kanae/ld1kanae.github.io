const version='bunko-editor-v86'
const files=['bunko-editor.html','../aozora_viewer/reader-points.js',...['app.js?v=77','suggest.js?v=2','nouns.txt','words.txt','key-samples.js?v=1','journal.js?v=2','formatter.js','reader.js?v=21','zoom.js','zoom.js?v=2','cloud.js','drive.js?v=19','firebase.js?v=3','versions.js','storage.js','history.js','style.css?v=43','icon-192.png','icon-512.png','book.svg','manifest.webmanifest?v=9','setup.html'].map(p=>'bunko-editor/'+p)]
const urls=files.map(s=>new URL(s,self.location).href)
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{
 await self.clients.claim()
 for(const key of await caches.keys()){
  if(/^bunko-editor-v[0-9]+$/.test(key)&&key!==version)await caches.delete(key)
 }
})())
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.mode==='navigate'&&url.pathname.endsWith('/bunko-editor.html'))url.search=''
 if(e.request.method!=='GET'||!urls.includes(url.href))return
 e.respondWith((async()=>{
  const c=await caches.open(version)
  try{
   const r=await fetch(e.request,{cache:'no-cache'})
   if(r.ok)await c.put(url.href,r.clone()).catch(()=>{})
   else if(r.status>=500)return (await c.match(url.href))||r
   return r
  }catch{return c.match(url.href)}
 })())
}
