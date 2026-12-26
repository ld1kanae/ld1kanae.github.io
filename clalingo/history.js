// Only completed answers leave this browser. Rewrites invalidate one answer ID.
function validRecord(r){
 return r && Number.isInteger(r.i) && r.i>=0 && r.i<items.length && typeof r.answer==='string' &&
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
function labelID(s){let n=0;for(const c of s)n=(Math.imul(n,31)+c.codePointAt(0))>>>0;return n}
const oldIDs=[2091965329,1001934161,3718985289,4271578344,424994808,139349054,3276961724,2588477657,4080882951,3698948626,882083399,1627624669,549044024,2546787453,1904369623,2892910950,985380368,3142731185,584095358,697539288,2825492176,2166127693,2019784520,3897024896,4201595618,1964908581,612740123,228302016,4063533172,2021110213,941745219,2372071503,553052720,2590483771,2313887330,3036173232,3258543667,534588499,2066563666,2884653204,2819998935,4003521507,3051286602,4174494278,815454047,3661740826,3642036808,2722060656,3232294849,2055663715,3744978771,1402162174,3098877999,3330528420,230912105,4170034087,800891153,3251428327,2338461275,588994434,2634877517,3705269390,4169941317,1558844764,3159961665,1882835045,1603111561,1913303167,960668323,244247809,2320433591,3586503463,1589906428,344395686,3072553182,3860037811,3998821234,3106740953]
function legacyRows(text){
 const parsed=text.replace(/^\uFEFF/,'').replaceAll('\r\n','\n').trimEnd().split(/\n\n(?=\d{4}-\d{2}-\d{2}\n)/)
 return parsed.map((block,index)=>{
  const date=block.slice(0,10)
  const fields=block.split('\n')
  if(fields[1]==='以前の回答'){
   const r={i:Number(fields[2]),date,answer:fields.slice(4).join('\n').slice(3),ok:fields[3]==='○',time:Date.parse(date+'T12:00:00Z')-index}
   if(validRecord(r))return r
   throw Error('format')
  }
  const old=oldIDs.indexOf(labelID(fields[3]||''))
  const i=old>=0?old:items.findIndex(x=>x?.t===fields[3])
  if(i>=0 && fields[4]?.startsWith('回答　')){
   const lengths=[1,1,1,1,1,1,1,1,1,1,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1,3,3,4,2]
   const count=block.endsWith('\n\n記録')?1:(lengths[i-24]||1)
   const answer=fields.slice(4,-1-count).join('\n').slice(3)
   const time=Date.parse(date+'T12:00:00Z')-index
   const r={i,date,answer,ok:(i>=24&&i<54)||fields.at(-2)===answer,time}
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
