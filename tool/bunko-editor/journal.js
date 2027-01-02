const pad=n=>String(n).padStart(2,'0')
const dateKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const fmt=n=>n.toLocaleString('ja-JP')

// Stable save IDs keep shared history unique across restored and conflicting copies.
export function record(b,d,increase,now=new Date()){
 if(d.kind!=='story'||increase<=0)return ()=>{}
 if(!Array.isArray(b.writing))b.writing=[]
 const entry=[crypto.randomUUID(),dateKey(now),increase]
 b.writing.push(entry)
 return ()=>{b.writing=b.writing.filter(e=>e!==entry)}
}
export function summary(books,period,now=new Date()){
 const daily=new Map(),seen=new Set()
 for(const b of books){
  if(!Array.isArray(b.writing))continue
  for(const item of b.writing){
   if(!Array.isArray(item))continue
   const [id,key,n]=item
   if(typeof id!=='string'||seen.has(id)||typeof key!=='string'||!/^\d{4}-\d\d-\d\d$/.test(key)||!Number.isSafeInteger(n)||n<=0)continue
   seen.add(id)
   daily.set(key,(daily.get(key)||0)+n)
  }
 }
 const year=now.getFullYear(),monthly=period==='year',length=monthly?12:Number(period)
 const bars=Array.from({length},(_,i)=>{
  if(monthly)return {label:(i+1)+'月',value:0}
  const day=new Date(year,now.getMonth(),now.getDate()+i+1-length)
  return {label:(day.getMonth()+1)+'/'+day.getDate(),value:daily.get(dateKey(day))||0}
 })
 if(monthly)for(const [key,n] of daily){
  const index=Number(key.slice(5,7))-1
  if(key.startsWith(year+'-')&&bars[index])bars[index].value+=n
 }
 return {bars,today:daily.get(dateKey(now))||0,total:bars.reduce((s,b)=>s+b.value,0)}
}
export function journal(books,dialog=document.getElementById('journal')){
 const find=s=>dialog.querySelector(s)
 const period=find('select'),chart=find('.bars'),detail=find('output')
 function draw(){
  const now=new Date(),{bars,total,today}=summary(books,period.value,now)
  const raw=Math.max(1,...bars.map(b=>b.value/5))
  const unit=10**Math.floor(Math.log10(raw))
  const step=[1,2,3,4,5,6,8,10].map(n=>n*unit).find(n=>n>=raw)
  find('.axis').innerHTML=Array.from({length:6},(_,i)=>{
   const n=(5-i)*step
   return '<span>'+(n>=1000?n/1000+'K':n)+'</span>'
  }).join('')
  chart.replaceChildren()
  chart.style.width=bars.length*37+"px"
  for(const {label,value} of bars){
   const bar=document.createElement('button')
   const title=label+'　'+fmt(value)+' 字'
   bar.title=title
   bar.setAttribute('aria-label',title)
   bar.innerHTML='<span style="height:'+value*20/step+'%"></span><small>'+label+'</small>'
   bar.onclick=bar.onfocus=()=>{
    chart.querySelector('[aria-pressed]')?.removeAttribute('aria-pressed')
    bar.setAttribute('aria-pressed','true')
    detail.textContent=title
   }
   chart.append(bar)
  }
  detail.textContent='棒をタップすると字数を確認できます'
  find('.date').textContent=now.toLocaleDateString('ja-JP')+'の執筆日記'
  find('.today').textContent=fmt(today)
  find('.period').textContent=period.selectedOptions[0].textContent+'の文字数'
  find('.total').textContent=fmt(total)
  find('.timeline').scrollLeft=period.value==='30'?chart.scrollWidth:0
 }
 period.onchange=draw
 if(dialog.showModal){
  find('.back').onclick=()=>dialog.close()
  dialog.showModal()
  dialog.scrollTop=0
 }
 draw()
}
