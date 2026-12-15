// A delta replaces only the changed span. Undo and redo use the same operation.
export function delta(from,to){
 const [a]=from,[b,...cursor]=to
 let start=0,end=0
 const min=Math.min(a.length,b.length)
 while(start<min&&a[start]===b[start])start++
 while(end<min-start&&a[a.length-1-end]===b[b.length-1-end])end++
 return {start,remove:a.length-start-end,insert:b.slice(start,b.length-end),cursor}
}
export function apply(from,change){
 const {start,remove,insert,cursor}=change
 return [from.slice(0,start)+insert+from.slice(start+remove),...cursor]
}
