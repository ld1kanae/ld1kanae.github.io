import {zoom} from './zoom.js'
import {rubyRenderer} from './formatter.js'
import {centerPoint,pointRect} from '../../aozora_viewer/reader-points.js'

const $=id=>document.getElementById(id)
const pages=$('pages'),toc=$('toc'),desk=$('desk')
let blocks,paragraphs,chapters,book,whole,savePoint,timer,refreshTimer
const readingZoom=zoom('bunko:readingScale','#readingZoom',true)
function applySize(step=0){
 const font=(innerWidth<=640?16:14.4)*readingZoom.update(step)
 pages.style.fontSize=font+'px'
 pages.style.setProperty('--reader-size',font+'px')
}
function resizeText(step){
 const point=current()
 applySize(step)
 restore(point);lastScroll=pages.scrollLeft;progress()
}
matchMedia('(max-width:640px)').addEventListener('change',()=>{
 if(book&&!pages.hidden)resizeText(0)
})
let ruby=localStorage.getItem('bunko:ruby')!=='off'
let lastScroll=0,moved=false
function current(){
 if(!blocks.length)return null
 if(!pages.scrollLeft)return whole&&pages.scrollWidth<=pages.clientWidth?book.mark:null
 const point=centerPoint(pages,paragraphs,blocks)
 if(!point)return whole?book.mark:null
 const b=blocks[point.block]
 return {id:b.id,line:b.line,offset:point.offset,context:b.text.slice(point.offset,point.offset+32)}
}
function restore(mark){
 if(!mark)return
 let targets=blocks.filter(b=>b.id===mark.id)
 if(!targets.length||!Number.isInteger(mark.line)||mark.line<0||!Number.isInteger(mark.offset))return
 let b=targets[Math.min(targets.length-1,mark.line)],offset=mark.offset
 if(mark.context&&!b.text.startsWith(mark.context,offset)){
  const match=targets.filter(t=>t.text.includes(mark.context)).sort((a,b)=>Math.abs(a.line-mark.line)-Math.abs(b.line-mark.line))[0]
  if(match){b=match;offset=b.text.indexOf(mark.context)}
 }
 const r=pointRect(paragraphs[b.index],b,{offset})||paragraphs[b.index].getBoundingClientRect()
 pages.scrollLeft+=(r.left+r.right)/2-pages.getBoundingClientRect().left-pages.clientWidth/2
}
function remember(){
 clearTimeout(timer)
 if(whole&&book&&pages.clientWidth&&moved){
  moved=false
  savePoint(book,current())
 }
}
function progress(){
 const edge=pages.getBoundingClientRect().right
 toc.selectedIndex=Math.max(0,chapters.findLastIndex(c=>c.getBoundingClientRect().right>=edge-80))
 const width=pages.scrollWidth-pages.clientWidth
 $('seek').value=width?Math.round(Math.abs(pages.scrollLeft)/width*1000):0
 $('progress').textContent=(width?Math.round(Math.abs(pages.scrollLeft)/width*100):100)+'%'
}
let idle
function wake(){
 $('reader').classList.remove('dim');clearTimeout(idle)
 if(book&&!pages.hidden)idle=setTimeout(()=>$('reader').classList.add('dim'),4000)
}
for(const type of ['pointermove','pointerdown','keydown','focusin'])$('reader').addEventListener(type,wake)
$('seek').oninput=()=>{pages.scrollLeft=-(pages.scrollWidth-pages.clientWidth)*Number($('seek').value)/1000}
pages.onscroll=()=>{
 progress()
 if(pages.scrollLeft===lastScroll)return
 lastScroll=pages.scrollLeft;moved=true
 clearTimeout(timer);timer=setTimeout(remember,350)
}
export function remoteMark(b){
 if(b!==book||!whole||moved)return
 pages.scrollLeft=0;restore(b.mark);lastScroll=pages.scrollLeft;progress()
}
export function refresh(d){
 clearTimeout(refreshTimer)
 if(!book||whole||items?.[0]!==d||pages.hidden)return
 refreshTimer=setTimeout(()=>{
  const pos=pages.scrollLeft
  draw(items,null);pages.scrollLeft=pos;lastScroll=pages.scrollLeft
 },180)
}
pages.onwheel=e=>{
 if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.ctrlKey){e.preventDefault();pages.scrollLeft-=e.deltaY*(e.deltaMode?30:1)}
}
toc.onchange=()=>{const h=chapters[toc.selectedIndex];pages.scrollLeft+=h.getBoundingClientRect().right-pages.getBoundingClientRect().right+22}
function draw(items,mark){
 const rubyLine=rubyRenderer(book.dict,ruby)
 applySize()
 pages.replaceChildren();toc.replaceChildren();blocks=[];paragraphs=[];chapters=[]
 if(whole){
  const title=document.createElement('h1');title.textContent=book.name;pages.append(title)
 }
 for(const d of items){
  toc.add(new Option(d.name,d.id))
  const h=document.createElement('h2');h.textContent=d.name;pages.append(h);chapters.push(h)
  d.text.split('\n').forEach((text,line)=>{
   const div=document.createElement('div')
   const index=blocks.length
   blocks.push({id:d.id,index,line,text,segments:[{text,start:0,end:text.length}]})
   div.dataset.block=index;rubyLine(div,text);paragraphs.push(div);pages.append(div)
  })
 }
 pages.scrollLeft=0;restore(mark);lastScroll=pages.scrollLeft;moved=false;progress()
 document.querySelector('[data-act=ruby]').setAttribute('aria-pressed',ruby)
}
function markdown(d){
 const md=$('md')
 md.replaceChildren()
 // Keep imported material inert. Render simple flowcharts without third-party scripts.
 const parts=d.text.split(/^```mermaid\s*$|^```\s*$/gm)
 if(d.kind==='plot'&&/^(flowchart|graph)\s/.test(d.text))parts.unshift('')
 parts.forEach((part,i)=>{
  if(i%2&&flowchart(md,part))return
  for(const line of part.split('\n')){
   const match=line.match(/^(#{1,5}) (.*)/)
   const el=document.createElement(match?'h'+match[1].length:'div')
   el.textContent=match?match[2]:line||'　';md.append(el)
  }
 })
 md.scrollTop=0
}
function flowchart(md,source){
 const labels=new Map(),edges=[]
 // Split statements only outside node labels, which may contain line breaks.
 const lines=source.trim().split(/(\[[^\]]*\])/).reduce((parts,chunk,i)=>{
  if(i%2){parts[parts.length-1]+=chunk;return parts}
  const segments=chunk.split(/\n|;/)
  parts[parts.length-1]+=segments.shift()
  return parts.concat(segments)
 },['']).map(s=>s.trim()).filter(Boolean)
 if(!/^(flowchart|graph) (TD|TB|LR)$/.test(lines.shift()))return false
 for(const line of lines){
  let last
  for(const token of line.split(/\s*-->\s*/)){
   const m=token.match(/^([\w-]+)(?:\["?([^\]]+?)"?\])?$/)
   if(!m)return false
   if(!labels.has(m[1])||m[2])labels.set(m[1],m[2]||m[1])
   if(last)edges.push([last,m[1]])
   last=m[1]
  }
 }
 if(!labels.size||labels.size>150)return false
 const depths=new Map([...labels.keys()].map(k=>[k,0]))
 for(let i=0;i<labels.size;i++)for(const [a,b] of edges)depths.set(b,Math.max(depths.get(b),depths.get(a)+1))
 if(Math.max(...depths.values())>=labels.size)return false
 const rows=[],nodes=new Map()
 for(const [key,d] of depths)(rows[d]??=[]).push(key)
 const width=240*Math.max(...rows.map(r=>r.length))
 const labelLines=new Map([...labels].map(([k,v])=>[k,v.split(/\r?\n|<br\s*\/?>/i)]))
 const halfHeight=Math.max(22,...[...labelLines.values()].map(lines=>lines.length*9+9))
 const rowHeight=2*halfHeight+52
 function svg(tag,attrs,parent){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const k in attrs)el.setAttribute(k,attrs[k])
  parent.append(el);return el
 }
 const root=svg('svg',{viewBox:'0 0 '+width+' '+rows.length*rowHeight},md)
 root.style.maxWidth=width+'px'
 rows.forEach((r,i)=>r.forEach((k,j)=>nodes.set(k,[(j+.5)*width/r.length,i*rowHeight+halfHeight+8])))
 for(const [a,b] of edges){
  const [x,y]=nodes.get(a),[u,v]=nodes.get(b)
  svg('path',{d:'M'+x+' '+(y+halfHeight)+' L'+u+' '+(v-halfHeight-2)+' m-5 -7 l5 7 5 -7',stroke:'#427d86',fill:'none'},root)
 }
 for(const [k,[x,y]] of nodes){
  svg('rect',{x:x-111,y:y-halfHeight,width:222,height:2*halfHeight,rx:8,fill:'#f7f7f8',stroke:'#427d86'},root)
  const lines=labelLines.get(k)
  lines.forEach((line,i)=>{
   const t=svg('text',{x,y:y+5+(i-(lines.length-1)/2)*18,'text-anchor':'middle'},root);t.textContent=line
   if(t.getComputedTextLength()>210){t.setAttribute('textLength',210);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
  })
 }
 return true
}
let items
export function read(b,d,save){
 if(book)closeRead()
 book=b;whole=!d;savePoint=save
 const note=d&&d.kind!=='story'
 desk.classList.remove('open')
 desk.classList.toggle('split',!!note&&innerWidth>900)
 $('reader').dataset.mode=whole?'whole':'single';$('reader').hidden=false;pages.hidden=!!note;$('md').hidden=!note
 wake();$('readingZoom').hidden=!!note
 toc.hidden=!!note
 for(const el of document.querySelectorAll('#reader footer,#reader [data-act=ruby],#reader [data-act=smaller],#reader [data-act=larger]'))el.hidden=!!note
 if(note){items=[];return markdown(d)}
 items=d?[d]:b.docs.filter(x=>x.kind==='story')
 draw(items,whole?b.mark:null)
}
export function closeRead(){
 clearTimeout(idle);clearTimeout(refreshTimer);remember();book=null;whole=false;desk.classList.remove('split');$('reader').hidden=true
}
export function adjust(action){
 if(action==='first'){pages.scrollLeft=0;return}
 if(whole&&chapters.length>1&&(action==='next'||action==='prev')){
  const index=toc.selectedIndex+(action==='next'?1:-1)
  if(index<0)pages.scrollLeft=0
  else if(index>=chapters.length)pages.scrollLeft=-pages.scrollWidth
  else{toc.selectedIndex=index;toc.onchange()}
  return
 }
 if(action==='next'||action==='prev'){pages.scrollBy({left:pages.clientWidth*.85*(action==='next'?-1:1),behavior:'smooth'});return}
 remember()
 if(action==='larger'||action==='smaller')return resizeText(action==='larger'?1:-1)
 const mark=current()
 if(action==='ruby')ruby=!ruby
 localStorage.setItem('bunko:ruby',ruby?'on':'off')
 draw(items,mark)
}
addEventListener('pagehide',remember)
document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()})

