// A clock tracks which edits have already reached each copy, independent of wall time.
export function compare(a,b){
 const keys=new Set([...Object.keys(a.clock||{}),...Object.keys(b.clock||{})])
 let left=false,right=false
 for(const k of keys){
  const diff=(a.clock?.[k]||0)-(b.clock?.[k]||0)
  if(diff>0)left=true
  if(diff<0)right=true
 }
 if(left&&right||!left&&!right&&a.rev!==b.rev)return 'conflict'
 return left?'local':right?'remote':'equal'
}
export function valid(b){
 const id=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/i.test(s)
 return b&&id(b.id)&&id(b.rev)&&typeof b.name==='string'&&Number.isFinite(b.at)&&
  Array.isArray(b.docs)&&b.docs.some(d=>d.kind==='story')&&
  b.docs.every(d=>id(d.id)&&typeof d.text==='string'&&typeof d.name==='string'&&['story','ref','memo','plot'].includes(d.kind))&&
  new Set(b.docs.map(d=>d.id)).size===b.docs.length&&
  Object.entries(b.clock||{}).every(([k,v])=>id(k)&&Number.isSafeInteger(v)&&v>=0)&&
  (!b.mark||id(b.mark.id)&&Number.isInteger(b.mark.line)&&Number.isInteger(b.mark.offset))&&
  (!b.markAt||Number.isFinite(b.markAt))&&typeof b.project==='string'&&typeof b.prompt==='string'&&
  b.dict&&typeof b.dict==='object'&&b.opts&&typeof b.opts==='object'
}
