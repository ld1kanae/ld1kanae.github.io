let db
export async function loadBooks(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('bunko-editor-v1',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('books',{keyPath:'id'})
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   db=request.result
   const all=db.transaction('books').objectStore('books').getAll()
   all.onsuccess=()=>resolve(all.result)
   all.onerror=()=>reject(all.error)
  }
 })
}
export function persist(book){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('books','readwrite')
  tx.objectStore('books').put(book)
  tx.oncomplete=resolve
  tx.onabort=()=>reject(tx.error)
 })
}
export function download(name,data,type='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
