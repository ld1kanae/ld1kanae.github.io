const release='12'
const version='clalingo-'+release
const root=new URL(self.registration.scope)
const shell='index.html?v='+release
const assets=['style.css','lessons.js','history.js','sync.js','app.js'].map(name=>name+'?v='+release)
const files=[shell,...assets,'firebase-config.json','wordnet-license.txt','app.webmanifest','192.png','512.png']
self.oninstall=e=>e.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.addAll(files.map(path=>new Request(new URL(path,root),{cache:'reload'})))
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
 await self.clients.claim()
 const keys=await caches.keys()
 await Promise.all(keys.filter(k=>/^clalingo-\d+$/.test(k)&&k!==version).map(k=>caches.delete(k)))
})())
self.onfetch=e=>{
 const request=e.request
 if(request.method!=='GET'||!request.url.startsWith(root.href))return
 const url=new URL(request.url)
 const path=url.pathname.slice(root.pathname.length)
 if(request.mode==='navigate'&&(path===''||path==='index.html')){
  e.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:'no-store'})
    if(response.ok)return response
   }catch{}
   return (await caches.open(version)).match(new URL(shell,root))
  })())
 }else if(files.includes(path+url.search)){
  e.respondWith(caches.open(version).then(async cache=>(await cache.match(request))||fetch(request)))
 }
}
