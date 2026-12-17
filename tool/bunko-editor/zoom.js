// Same scale steps and viewport threshold as aozora_viewer/app.js.
const scales=[.7,.8,.9,1,1.1,1.25,1.4,1.6,1.8,2]
const base=()=>innerWidth<=640?16:14.4
export function zoom(key,selector,legacy=false){
 const controls=document.querySelectorAll(selector)
 let index=3
 try{
  const saved=localStorage.getItem(key)
  const old=legacy&&Number(localStorage.getItem('bunko:font'))
  if(saved!==null&&Number.isInteger(+saved))index=Math.min(scales.length-1,Math.max(0,+saved))
  else if(old>0)index=scales.reduce((best,v,i)=>Math.abs(v-old/base())<Math.abs(scales[best]-old/base())?i:best,3)
 }catch{}
 function update(step=0){
  index=Math.max(0,Math.min(scales.length-1,index+step))
  for(const group of controls){
   const [minus,label,plus]=group.children
   minus.disabled=index===0
   plus.disabled=index===scales.length-1
   label.textContent=Math.round(scales[index]*100)+'%'
  }
  if(step)try{localStorage.setItem(key,String(index))}catch{}
  return scales[index]
 }
 update()
 return {controls,update}
}
export function setupWritingZoom(){
 const {controls,update}=zoom('bunko:writingScale','.writingZoom')
 const input=document.getElementById('inputArea'),output=document.getElementById('outputArea')
 function resize(step){
  const panel=output.parentElement
  const ratio=(el,axis,dimension)=>el[axis]/Math.max(1,el['scroll'+dimension]-el['client'+dimension])
  const y=ratio(input,'scrollTop','Height'),inputX=ratio(input,'scrollLeft','Width'),x=ratio(output,'scrollLeft','Width'),top=ratio(panel,'scrollTop','Height')
  const size=base()*update(step)+'px'
  input.style.fontSize=output.style.fontSize=size
  input.scrollTop=y*(input.scrollHeight-input.clientHeight)
  input.scrollLeft=inputX*(input.scrollWidth-input.clientWidth)
  output.scrollLeft=x*(output.scrollWidth-output.clientWidth)
  panel.scrollTop=top*(panel.scrollHeight-panel.clientHeight)
 }
 for(const group of controls){
  group.onmousedown=e=>e.preventDefault()
  group.firstElementChild.onclick=()=>resize(-1)
  group.lastElementChild.onclick=()=>resize(1)
 }
 resize(0)
 matchMedia('(max-width:640px)').addEventListener('change',()=>resize(0))
}
