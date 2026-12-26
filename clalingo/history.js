// Only completed answers leave this browser. Rewrites invalidate one answer ID.
function validRecord(r){
 return r && Number.isInteger(r.i) && !!items[r.i] && typeof r.answer==='string' &&
 typeof r.ok==='boolean' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
 typeof r.date==='string' && Number.isSafeInteger(r.time) && r.time>=0
}
function mergeHistory(state,rows){
 const gone=new Set(state.removed||[])
 const records=new Map(state.log.map(r=>[r.id,r]))
 for(const r of rows){
  if(!/^[a-zA-Z0-9_-]{1,100}$/.test(r.id))continue
  if(r.deleted===true)gone.add(r.id)
  else if(validRecord(r))records.set(r.id,r)
 }
 for(const id of gone)records.delete(id)
 state.removed=[...gone]
 state.log=[...records.values()].sort((a,b)=>b.time-a.time||b.id.localeCompare(a.id))
 const latest=new Map()
 for(const r of state.log)if(!latest.has(r.i))latest.set(r.i,r.ok)
 state.miss=[...latest].filter(([,ok])=>!ok).map(([i])=>i)
}
function legacyRows(text){
 const parsed=text.replace(/^\uFEFF/,'').replaceAll('\r\n','\n').trimEnd().split(/\n\n(?=\d{4}-\d{2}-\d{2}\n)/)
 return parsed.map((block,index)=>{
  const date=block.slice(0,10)
  for(const [i,x] of items.entries()){
   const start=[date,kinds[x.k],x.q||block.split('\n')[2],x.t,'回答　'].join('\n')
   const lines=[1,1,1,1,1,1,1,1,1,1,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1,3,3,4,2][i-24]
   const end=x.a?'\n'+[x.a[0],x.h].join('\n'):'\n'+block.split('\n').slice(block.endsWith('\n\n記録')?-2:-1-lines).join('\n')
   if(!block.startsWith(start)||!block.endsWith(end))continue
   const answer=block.slice(start.length,-end.length)
   const time=Date.parse(date+'T12:00:00Z')-index
   const r={i,date,answer,ok:!x.a||x.a[0]===answer,time}
   if(validRecord(r))return r
  }
  throw Error('format')
 })
}
async function identifyLegacy(rows){
 const counts=new Map()
 for(const r of rows.slice().reverse()){
  const value=JSON.stringify([r.date,r.i,r.answer])
  const n=counts.get(value)||0
  counts.set(value,n+1)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
  r.id='old_'+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')+'_'+n
 }
 return rows
}
