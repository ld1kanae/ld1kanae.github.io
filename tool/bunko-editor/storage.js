let db
export async function loadBooks(histories){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('bunko-editor-v1',2)
  request.onupgradeneeded=event=>{
   if(event.oldVersion<1)request.result.createObjectStore('books',{keyPath:'id'})
   request.result.createObjectStore('history',{keyPath:'id'})
  }
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   db=request.result
   db.onversionchange=()=>db.close()
   const tx=db.transaction(['books','history'])
   const all=tx.objectStore('books').getAll()
   const saved=tx.objectStore('history').getAll()
   tx.oncomplete=()=>{
    const current=new Map(all.result.flatMap(b=>b.docs.map(d=>[d.id,d.text])))
    for(const {id,text,history} of saved.result){
     if(current.get(id)===text)histories.set(id,history)
    }
    resolve(all.result)
   }
   tx.onabort=()=>reject(tx.error)
  }
 })
}
export function persist(book,edit,removed=[]){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(['books','history'],'readwrite')
  tx.objectStore('books').put(book)
  for(const id of removed)tx.objectStore('history').delete(id)
  if(edit)tx.objectStore('history').put(edit)
  tx.oncomplete=resolve
  tx.onabort=()=>reject(tx.error)
 })
}
export function download(name,data,type='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
