import {keySample} from './key-samples.js?v=1'
import {journal,record as recordWriting} from './journal.js?v=2'
import * as fb from './firebase.js?v=3'
import * as drive from './drive.js?v=19'
import {compare,valid} from './versions.js'
import {defaults,convert,rubyRenderer} from './formatter.js'
import {persist,loadBooks,download} from './storage.js'
import {read as renderReader,showAppend,scrollChapterEnd,closeRead as hideReader,adjust,refresh,remoteMark,renderMarkdown,getPreviewOptions,setPreviewOption} from './reader.js?v=21'
import {delta,apply} from './history.js'
import * as cloud from './cloud.js'

import {setupWritingZoom} from './zoom.js?v=2'
setupWritingZoom()
const $=id=>document.getElementById(id)
const uid=()=>crypto.randomUUID()
const draft=$('inputArea'),desk=$('desk'),modal=$('modal'),content=$('content')
const kinds={story:'本文',ref:'資料',memo:'メモ',plot:'プロット'}
const icons={
 refresh:'M20 10a8 8 0 0 0-13.7-3.6L3.5 9.2M3.5 4.4v4.8h4.8M4 14a8 8 0 0 0 13.7 3.6l2.8-2.8M20.5 19.6v-4.8h-4.8',
 bubble:'M21 11.5c0 4.6-4 8.2-9 8.2a10 10 0 0 1-3.8-.7L3 20.8l1.5-5A7.6 7.6 0 0 1 3 11.5c0-4.6 4-8.2 9-8.2s9 3.6 9 8.2ZM8 11.5h.1m3.9 0h.1m3.9 0h.1',
 dismiss:'M6 6l12 12M18 6 6 18',
 send:'M21.5 2.5 15 21l-4.7-7.3L3 9l18.5-6.5ZM10.3 13.7 21.5 2.5',
 pin:'M15 3l6 6-3 1-4 5-1 5-9-9 5-1 5-4zM8.5 15.5 3 21',
 menu:'M3 6h18M3 12h18M3 18h18',left:'m15 5-7 7 7 7',plus:'M12 4v16M4 12h16',
 undo:'M9 4 3 10l6 6M3 10h11q7 0 7 9',redo:'m15 4 6 6-6 6m6-6H10q-7 0-7 9',
 book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 cloud:'M6 18a5 5 0 0 1 0-10 6.5 6.5 0 0 1 12 1 4.5 4.5 0 0 1 0 9ZM9 12l3 3 4-5',
 settings:'M10 2h4l.5 2.4 1.6.7 2.1-1.3 2 2-1.3 2.1.7 1.6L22 10v4l-2.4.5-.7 1.6 1.3 2.1-2 2-2.1-1.3-1.6.7L14 22h-4l-.5-2.4-1.6-.7-2.1 1.3-2-2 1.3-2.1-.7-1.6L2 14v-4l2.4-.5.7-1.6-1.3-2.1 2-2 2.1 1.3 1.6-.7Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
let books=[],book,doc,history,toastTimer,composing=false,before
const device=localStorage.getItem('bunko:device')||uid()
localStorage.setItem('bunko:device',device)
const histories=new Map(),positions=new Map()
let readerTarget=null,materialRendered=null
function materialMode(){return doc&&doc.kind!=='story'?$('workspace').classList.contains('code-open')?'code':'preview':'edit'}
// Short, deterministic URL aliases only; stored and synced UUIDs stay unchanged.
const compactRouteId=id=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)?id.replace(/-/g,'').toLowerCase():id
function shortRouteId(id,items){
 const key=compactRouteId(id)
 if(!/^[a-f0-9]{32}$/.test(key))return id
 const others=items.filter(x=>x.id!==id).map(x=>compactRouteId(x.id))
 for(let n=4;n<=key.length;n++)if(!others.some(other=>other.startsWith(key.slice(0,n))))return key.slice(0,n)
 return id
}
function resolveRouteId(value,items){
 if(!value)return null
 const exact=items.find(x=>x.id===value)
 if(exact)return exact
 if(!/^[a-f0-9]{4,32}$/i.test(value))return null
 const matches=items.filter(x=>compactRouteId(x.id).startsWith(value.toLowerCase()))
 return matches.length===1?matches[0]:null
}
function setPageTitle(mode=materialMode(),target=doc){
 document.title=book?'文庫本エディタ - 「'+book.name+'」'+(mode==='whole'?' 一冊プレビュー':target?' '+target.name:''):'文庫本エディタ'
}
function refreshPageTitle(){
 const reading=!$('reader').hidden
 const whole=reading&&$('reader').dataset.mode==='whole'
 setPageTitle(whole?'whole':materialMode(),reading&&!whole?book?.docs.find(d=>d.id===readerTarget)||doc:doc)
}
// Keep one extra entry, even after reloads and repeated chapter changes.
const browserHistory=window.history
let exitTimer=null, activeRoute=location.href
function guardBack(){
 if(exitTimer&&$('toast').textContent==='もう一度戻ると終了します')$('toast').hidden=true
 clearTimeout(exitTimer)
 exitTimer=null
 if(browserHistory.state?.bunkoBack==='guard')return
 browserHistory.replaceState({bunkoBack:'base'},'')
 browserHistory.pushState({bunkoBack:'guard'},'')
}
addEventListener('popstate',event=>{
 clearTimeout(exitTimer)
 exitTimer=null
 if(event.state?.bunkoBack!=='base'){
  if(event.state?.bunkoBack==='guard')browserHistory.replaceState(event.state,'',activeRoute)
  return
 }
 // Keep the editing URL until the existing unsaved-changes check succeeds.
 browserHistory.replaceState(event.state,'',activeRoute)
 if(modal.open||$('journal').open){
  guardBack()
  ;(modal.open?modal:$('journal')).close()
  return
 }
 if(book&&!$('reader').hidden){
  guardBack()
  closeRead()
  return
 }
 if(book)shelf()
 if(book){guardBack();return}
 toast('もう一度戻ると終了します')
 exitTimer=setTimeout(()=>{
  if($('toast').textContent==='もう一度戻ると終了します')$('toast').hidden=true
  guardBack()
 },2000)
})
addEventListener('pageshow',e=>{if(e.persisted)guardBack()})
guardBack()
function setRoute(mode=materialMode(),target=doc){
 const params=new URLSearchParams(location.search)
 for(const key of ['book','doc','view','b','d','v'])params.delete(key)
 if(book){
  params.set('b',shortRouteId(book.id,books))
  if(target)params.set('d',shortRouteId(target.id,book.docs))
  // Editing a chapter or reading a material is the default for its document type.
  if(mode==='whole')params.set('v','w')
  else if(mode==='code')params.set('v','c')
  else if(mode==='preview'&&target?.kind==='story')params.set('v','p')
 }
 const search=params.toString(),url=location.pathname+(search?'?'+search:'')
 if(location.pathname+location.search!==url)browserHistory.replaceState(browserHistory.state,'',url)
 activeRoute=location.href
 setPageTitle(mode,target)
}
function read(b,d,savePoint){
 closeAppend()
 if(d&&d.kind!=='story'){
  const target=b.docs.find(x=>x.id===d.id)
  if(target&&b===book){select(target);return}
 }
 closeFind()
 renderReader(b,d,savePoint)
 readerTarget=d?.id||null
 setRoute(d?'preview':'whole',d||doc)
}
function closeRead(){
 closeAppend()
 hideReader();readerTarget=null;setRoute()
}
function restoreRoute(){
 const params=new URLSearchParams(location.search)
 const bookKey=params.get('b')??params.get('book'),docKey=params.get('d')??params.get('doc')
 const b=resolveRouteId(bookKey,books)
 if(!b||b.trashed){shelf();if(bookKey)toast('リンク先の本が見つかりません');return}
 const d=resolveRouteId(docKey,b.docs)
 if(docKey&&!d){shelf();toast('リンク先の話・資料が見つかりません');return}
 const mode=({w:'whole',c:'code',p:'preview'})[params.get('v')]??params.get('view')
 enter(b,d)
 if(mode==='whole')actions.whole()
 else if(mode==='code'&&doc.kind!=='story')setCode(true)
 else if(mode==='preview'&&doc.kind==='story')actions.preview()
}
const story=b=>b.docs.filter(d=>d.kind==='story')
const size=t=>Array.from(t.replace(/\n/g,'')).length
const makeDoc=(name,kind='story',text='')=>({id:uid(),name,kind,text})
const makeBook=name=>({id:uid(),name,docs:[makeDoc('第1話')],opts:{...defaults},dict:{},project:'',prompt:'最新版の本文を全文読んでから、感想を聞かせてください。',mark:null})
function el(tag,text,cls=''){
 const node=document.createElement(tag);node.className=cls;node.textContent=text;return node
}
function btn(text,fn,cls=''){
 const b=el('button',text,cls);b.onclick=fn;return b
}
function toast(s){
 clearTimeout(toastTimer);$('toast').textContent=s;$('toast').hidden=false
 toastTimer=setTimeout(()=>$('toast').hidden=true,3400)
}
function dialog(title,html=''){
 modal.classList.remove('suggest-dialog','dictionary-dialog')
 $('caption').textContent=title;content.innerHTML=html
 if(!modal.open)modal.showModal()
}
function choices(title,actions){
 dialog(title);const stack=el('div','','stack')
 for(const [label,fn] of actions)stack.append(btn(label,()=>{modal.close();fn()}))
 content.append(stack)
}
function ask(title,value,fn){
 dialog(title,'<form class="stack nameForm"><input required maxlength="180" aria-label="名前"><button class="primary">決定</button></form>')
 const input=content.querySelector('input');input.value=value;input.focus();input.select()
 content.querySelector('form').onsubmit=e=>{e.preventDefault();if(input.value.trim()){modal.close();fn(input.value.trim())}}
}
function status(b,s){
 if(book===b){
  for(const id of ['mobileStatus','status']){
   const node=$(id)
   node.textContent=s
   node.dataset.warning=String(/未同期|同期失敗|同期異常|未接続|同期未確認|保存失敗/.test(s))
  }
 }
 updateSyncButton()
}
let pending=0
const failures=new Set()
let working='',saving=false
const deferred=new Map()
const dirty=()=>!!doc&&working!==doc.text
const viewDoc=d=>d===doc?{...d,text:working}:d
const viewBook=()=>({...book,docs:book.docs.map(viewDoc)})
// Recovery copies are local, independent of the saved manuscript and cloud sync.
const recoveryKey=id=>'bunko:recovery:v1:'+id
let recoveryWarning=false
function clearRecovery(id){
 try{localStorage.removeItem(recoveryKey(id))}catch{}
}
function writeRecovery(b,d,text,start,end){
 try{
  if(text===d.text){clearRecovery(d.id);return true}
  localStorage.setItem(recoveryKey(d.id),JSON.stringify({book:b.id,doc:d.id,text,at:Date.now(),start,end}))
  recoveryWarning=false
  return true
 }catch{
  if(!recoveryWarning){recoveryWarning=true;toast('自動バックアップを保存できません。手動保存してください。')}
  return false
 }
}
function backupDraft(){
 if(!book||!doc||saving||composing)return false
 return writeRecovery(book,doc,draft.value,draft.selectionStart,draft.selectionEnd)
}
function offerRecovery(){
 if(!book||!doc||dirty()||modal.open)return
 let r
 try{r=JSON.parse(localStorage.getItem(recoveryKey(doc.id))||'null')}catch{return}
 if(!r||r.book!==book.id||r.doc!==doc.id||typeof r.text!=='string')return
 if(r.text===doc.text){clearRecovery(doc.id);return}
 const b=book,d=doc
 if(confirm('「'+b.name+'」 '+d.name+'\n前回の未保存の原稿があります。復元しますか？\nバックアップ：'+new Date(r.at).toLocaleString('ja-JP')+'\nキャンセルするとバックアップを残したまま開きます。')){
  if(book!==b||doc!==d)return
  const state=snap()
  draft.value=r.text
  draft.setSelectionRange(r.start||0,r.end||0)
  record(state)
  if(d.kind!=='story')setCode(true)
  toast('未保存の原稿を復元しました')
 }else{
  // Preserve the declined copy until an explicit edit or save.
  return
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty())backupDraft()})
addEventListener('pagehide',()=>{if(dirty())backupDraft()})
function drain(){
 if(dirty()||composing||saving)return
 const updates=[...deferred.values()]
 deferred.clear()
 for(const update of updates)receive(update)
 kickDriveCheck()
}
async function manualSave(){
 if(!doc||composing||saving)return
 const b=book,d=doc
 saving=true
 status(b,'保存中…')
 const prior=d.text
 const rollback=recordWriting(b,d,size(working)-size(prior))
 d.text=working
 await save(b,{id:d.id,text:d.text,history})
 saving=false
 if(failures.has(b.id)){d.text=prior;rollback()}
 else if(working===d.text)clearRecovery(d.id)
 if(dirty())backupDraft()
 status(b,savedLabel(b))
 if(!failures.has(b.id))toast(savedLabel(b))
 drain()
 return !failures.has(b.id)&&!dirty()&&b===book
}
function leave(next){
 if(saving){toast('保存中です');return false}
 if(!dirty())return true
 choices('未保存の変更があります',[
  ['保存して移動',async()=>{if(await manualSave())next()}],
  ['変更を破棄して移動',()=>{
   clearRecovery(doc.id);working=doc.text;draft.value=working;histories.delete(doc.id)
   history={undo:[],redo:[]};stats();status(book,savedLabel(book))
   next();drain()
  }],
  ['編集に戻る',()=>setMenu(false)]
 ])
 return false
}

function firebaseSavedLabel(b){
 if(failures.has(b.id))return '保存失敗'
 if(b===book&&saving)return '保存中…'
 const unsaved=b===book&&dirty()
 if(fb.account()||fb.settings()){
  const prefix=unsaved?'未保存／保存分':'保存済・'
  if(!fb.account())return prefix+(firebaseState==='接続中'?'同期接続中':firebaseState.startsWith('同期失敗')?'未同期（接続失敗）':'同期未確認（未接続）')
  if(fb.saved(b)){
   if(firebaseState.startsWith('同期失敗'))return prefix+'同期異常'
   if(books.some(x=>!fb.saved(x)))return prefix+'他の本未同期'
   return unsaved?'未保存（保存分同期済）':'保存・同期済'
  }
  if(fb.problem(b)||firebaseState.startsWith('同期失敗'))return prefix+'未同期（同期失敗）'
  if(!fb.connected())return prefix+(firebaseState==='オフライン'?'未同期（オフライン）':'同期未確認')
  return prefix+(fb.busy()?'同期中':'未同期')
 }
 if(unsaved)return '未保存'
 if(!cloud.connected())return '保存済・Firebase未設定'
 return cloud.waiting(b)?'同期中':'接続中'
}
function savedLabel(b){
 const base=firebaseSavedLabel(b)
 if(!drive.clientID()||failures.has(b.id)||b===book&&saving)return base
 const state=driveBookState(b)
 if(state==='Drive同期済')return fb.account()&&fb.saved(b)&&!dirty()?base:base+' / '+state
 return base.replace('保存・同期済','保存・Firebase同期済').replace('保存分同期済','保存分Firebase同期済')+' / '+state
}
function updateSyncButton(){
 const button=$('editorSync')
 if(!button)return
 const unsynced=books.some(b=>!fb.saved(b))
 const issue=firebaseState.startsWith('同期失敗')
 const configured=!!fb.settings()
 const fbBusy=fb.busy()||manualSyncRequested||firebaseState==='接続中'
 const driveBusy=driveChecking||driveCheckRequested&&driveSafe()
 const busy=fbBusy||driveBusy
 const fbRetry=(unsynced||issue)&&fb.retryable()&&!fbBusy
 const driveRetry=drive.driveReady()&&books.some(b=>!driveAlignedWith(b))&&!driveBusy&&driveSafe()
 const retry=(fbRetry||driveRetry)&&!busy&&!saving&&!pending&&!failures.size
 button.disabled=!retry
 button.dataset.syncState=retry?'retry':busy?'busy':configured&&(unsynced||issue)||drive.clientID()&&books.some(b=>!driveAlignedWith(b))?'unavailable':'idle'
 const label=retry?'保存済みデータを同期・再比較':busy?'クラウド同期中':drive.clientID()&&books.some(b=>!driveAlignedWith(b))?'Drive未同期':!configured?'Firebase未設定':!fb.account()?'Firebase未接続':issue?'Firebase同期失敗':unsynced?'Firebase同期未完了（接続待ち）':'同期済み'
 button.title=label;button.setAttribute('aria-label',label)
 button.setAttribute('aria-busy',String(busy))
}
async function store(b,edit,removed){
 pending++;updateSyncButton()
 try{await persist(b,edit,removed);failures.delete(b.id);status(b,savedLabel(b))}
 catch{failures.add(b.id);status(b,'保存失敗');toast('端末に保存できません。書き出しで控えを保存してください')}
 finally{pending--;updateSyncButton();kickDriveCheck()}
}
function save(b=book,edit,removed){
 b.at=Date.now();b.rev=uid()
 b.clock??={};b.clock[device]=(b.clock[device]||0)+1
 return store(b,edit,removed).then(()=>{
  if(!failures.has(b.id)&&books.includes(b)){cloud.schedule(b);fb.schedule(b);queueDriveSave(b)}
 })
}
function mark(b,point){
 if(JSON.stringify(point)===JSON.stringify(b.mark))return
 b.mark=point;b.markAt=Math.max(Date.now(),(b.markAt||0)+1);store(b);cloud.schedule(b,250);fb.schedule(b)
}
addEventListener('beforeunload',e=>{if(dirty()||pending||failures.size){e.preventDefault();e.returnValue=true}})
async function moveToTrash(b,trashed){
 const index=books.indexOf(b)
 if(index<0||book){toast('本が更新されました。本棚を確認してください');return}
 const updated={...b,clock:{...b.clock},trashed}
 books[index]=updated
 const done=save(updated)
 shelf()
 await done
 if(!books.includes(updated))return
 if(failures.has(b.id)){
  if(!book){books[books.indexOf(updated)]=b;failures.delete(b.id);shelf()}
  toast('保存できませんでした。本棚を確認してください')
 }else toast(trashed?'ゴミ箱に移しました':'本棚に戻しました')
}
function confirmDelete(b){
 choices('「'+b.name+'」をゴミ箱に移しますか？',[
  ['キャンセル',()=>{}],
  ['本・全話・資料をまとめて移す（同期先も対象）',()=>moveToTrash(b,true)]
 ])
}
function shelf(){
 if(book&&!leave(shelf))return
 closeFind()
 setMenu(false)
 if(!$('reader').hidden)closeRead()
 cancelEditorVoice();closeAppend();stash();desk.hidden=true;$('home').hidden=false;book=doc=null
 setRoute()
 const s=$('shelf');s.replaceChildren()
 const trash=$('trashList');trash.replaceChildren()
 const count=books.filter(b=>b.trashed).length
 $('trash').hidden=!count
 $('trashLabel').textContent='ゴミ箱（'+count+'冊）'
 renderVolumes(s,trash)
}
const inks=['#396d73','#526281','#726188','#8b525d','#376354','#936340','#585967','#37516c']
const validInk=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)
const coverOf=b=>validInk(b.cover)?b.cover:inks[parseInt(b.id.slice(0,2),16)%inks.length]
const chapterSizes=new WeakMap()
function chapterState(d,b=book){
 const goal=Number.isSafeInteger(d.goal)&&d.goal>0?d.goal:defaultGoal(b)
 const passes=Number.isSafeInteger(d.passes)&&d.passes>0?d.passes:0
 const text=viewDoc(d).text
 let cached=chapterSizes.get(d)
 if(cached?.text!==text){cached={text,count:size(text)};chapterSizes.set(d,cached)}
 const chars=cached.count
 return {goal,passes,chars,ratio:d.done===true?1:Math.min(1,chars/goal)}
}
function metrics(items){
 const group=el('div','','totals')
 for(const [label,value] of items){
  const cell=el('div')
  cell.append(el('strong',String(value)),el('small',label));group.append(cell)
 }
 return group
}
function editCover(b){
 dialog('表紙の色','<form class="stack"><div class="swatches"></div><label>好きな色を選択<input type="color"></label><button class="primary">保存</button></form>')
 const pick=content.querySelector('input')
 pick.value=coverOf(b)
 for(const c of inks){
  const swatch=btn('',()=>{pick.value=c;pick.oninput()})
  swatch.type='button';swatch.setAttribute('aria-label',c);swatch.style.background=c
  content.querySelector('.swatches').append(swatch)
 }
 pick.oninput=()=>{for(const sw of content.querySelectorAll('.swatches button'))sw.textContent=sw.getAttribute('aria-label')===pick.value?'✓':''}
 pick.oninput()
 content.querySelector('form').onsubmit=e=>{
  e.preventDefault();modal.close()
  if(!books.includes(b))return shelf()
  b.cover=pick.value;save(b);shelf()
 }
}
function changePin(b){
 if(!books.includes(b)||book||b.trashed)return
 if(b.pinned===true)delete b.pinned
 else b.pinned=true
 save(b);shelf()
}
function renderPinned(){
 const host=$('pinnedProgress'),grid=$('pinnedBooks')
 const pinned=books.filter(b=>!b.trashed&&b.pinned===true)
 host.hidden=!pinned.length
 grid.replaceChildren()
 for(const b of pinned){
  const card=el('section','','pinCard')
  drawProgress(b,card)
  grid.append(card)
 }
}
function renderVolumes(s,trash){
 let total=0,complete=0,pages=0
 for(const b of [...books].sort((a,b)=>b.at-a.at)){
  if(b.trashed){
   const row=el('div','','row')
   row.append(el('span',b.name),el('i'),btn('本棚に戻す',()=>moveToTrash(b,false)))
   trash.append(row);continue
  }
  const chapters=story(b).map(d=>chapterState(d,b)),chars=chapters.reduce((sum,d)=>sum+d.chars,0)
  const finished=b.plannedChapters===chapters.length&&chapters.every(d=>d.ratio===1)
  total++;if(finished)complete++
  pages+=Math.ceil(chars/400)
  const slot=el('div','','volume'),face=btn('',()=>enter(b),'cover')
  const ink=coverOf(b),rgb=ink.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
  const luminance=rgb.reduce((n,x,i)=>n+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0)
  face.style.setProperty('--cloth',ink);face.style.setProperty('--foil',luminance>.18?'#10171c':'#fff')
  face.title=b.name;face.append(el('span',b.name,Array.from(b.name).length>7?'long':''))
  if(finished)face.classList.add('finished')
  if(b.pinned===true){
   const pin=el('span','','pinMark');pin.innerHTML=icon('pin');face.append(pin)
   face.setAttribute('aria-label',b.name+'（ピン留め中）')
  }
  const more=btn('⋯',()=>choices(b.name+'　'+chapters.length+'話・'+chars.toLocaleString()+'字　'+new Date(b.at).toLocaleDateString('ja-JP')+' 更新',[
   ['表紙の色',()=>editCover(b)],[b.pinned===true?'ピン留めを解除':'ホームに進捗をピン留め',()=>changePin(b)],['一冊を読む',()=>{enter(b);read(b,null,mark)}],
   ['執筆する',()=>enter(b)],['削除',()=>confirmDelete(b)]
  ]),'volumeMenu')
  slot.style.setProperty('--foil',face.style.getPropertyValue('--foil'))
  more.setAttribute('aria-label',b.name+' の操作')
  slot.append(face,more);s.append(slot)
 }
 const add=btn('＋',actions.new,'addVolume')
 add.setAttribute('aria-label','本を作る');s.append(add)
 $('bookTotals').replaceChildren(metrics([['作品',total],['完成作品',complete],['総ページ数',pages.toLocaleString()]]))
 $('bookTotals').querySelector('div:last-child > small').append(el('span','（400字換算）'))
 renderPinned()
 const area=$('homeJournal')
 if(!area.firstChild)area.append($('journal').querySelector('.diary').cloneNode(true))
 journal(books,area)
}
const revisionLabel=n=>n?'推敲'+(n<=20?String.fromCodePoint(0x245f+n):n):''
function plannedCount(b){
 return Number.isSafeInteger(b.plannedChapters)&&b.plannedChapters>0?b.plannedChapters:null
}
function defaultGoal(b){
 return Number.isSafeInteger(b.defaultGoal)&&b.defaultGoal>0?b.defaultGoal:3000
}
function editPlan(selected){
 const b=book,docs=story(b)
 dialog('進捗設定',`<form class="stack">
 <div class="row" style="display:grid;grid-template-columns:1fr 1.3fr">
 <label>全話数<input name="planned" type="number" inputmode="numeric" placeholder="未設定" max="9007199254740991"></label>
 <label>1話の目標文字数<input name="base" type="number" min="1" max="99999999" required inputmode="numeric"></label>
 </div>
 <small>個別指定のない話と、今後追加する話に共通の目標を使います。</small>
 <button type="button" class="applyAll">全話を共通の目標に揃える</button>
 <div class="row" style="border-top:1px solid var(--line);padding-top:10px"><b>各話の設定</b><i></i><small></small></div>
 <select name="chapter" aria-label="設定する話" style="width:100%;background:var(--surface)"></select>
 <label>この話の目標文字数<input name="goal" type="number" min="1" max="99999999" inputmode="numeric"></label>
 <label><input name="done" type="checkbox"> 完（目標未満でも100%）</label>
 <div class="row"><label style="flex:1">推敲回数<input name="passes" type="number" min="0" max="9999" required inputmode="numeric"></label>
 <button type="button" class="increment">推敲を1回追加</button></div>
 <button class="primary">保存</button></form>`)
 const form=content.querySelector('form'),f=form.elements
 f.planned.min=docs.length
 f.planned.value=plannedCount(b)??''
 f.base.value=defaultGoal(b)
 const drafts=docs.map((d,i)=>{
  f.chapter.add(new Option(d.name,i))
  return chapterFields(d)
 })
 let index=Math.max(0,docs.indexOf(selected||doc))
 function remember(){
  const item=drafts[index]
  if(f.goal.value)item.goal=f.goal.valueAsNumber
  else delete item.goal
  item.done=f.done.checked
  item.passes=f.passes.valueAsNumber
 }
 function show(){
  const item=drafts[index]
  f.chapter.selectedIndex=index
  f.goal.value=item.goal??''
  f.goal.placeholder='共通（'+f.base.value+'字）'
  f.done.checked=!!item.done
  f.passes.value=item.passes||0
  form.querySelector('.row small').textContent='現在 '+chapterState(docs[index]).chars.toLocaleString()+' 字'
 }
 f.base.oninput=()=>{f.goal.placeholder='共通（'+f.base.value+'字）'}
 f.chapter.onchange=()=>{
  if(!f.goal.reportValidity()||!f.passes.reportValidity()){f.chapter.selectedIndex=index;return}
  remember();index=f.chapter.selectedIndex;show()
 }
 form.querySelector('.increment').onclick=()=>f.passes.stepUp()
 form.querySelector('.applyAll').onclick=()=>{
  if(!f.base.reportValidity())return
  for(const item of drafts)delete item.goal
  f.goal.value=''
  form.querySelector('.applyAll').textContent='全話に共通の目標を適用（保存で確定）'
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const current=story(b)
  if(book!==b||current.length!==docs.length||current.some((d,i)=>d!==docs[i])){
   modal.close();return toast('作品が更新されました。もう一度開いてください')
  }
  remember()
  if(f.planned.value==='')delete b.plannedChapters
  else b.plannedChapters=f.planned.valueAsNumber
  b.defaultGoal=f.base.valueAsNumber
  docs.forEach((d,i)=>{
   delete d.goal;delete d.done;delete d.passes
   Object.assign(d,drafts[i])
  })
  modal.close();save(b);drawProgress()
 }
 show();modal.scrollTop=0
}
function drawProgress(b=book,host=$('chapterProgress')){
 if(!b)return
 const home=host.classList.contains('pinCard')
 const rows=el('div','','chapterRows'),docs=story(b)
 const offset=host.querySelector('.chapterRows')?.scrollTop||0
 let chars=0,done=0,checked=0,sum=0
 const overall=el('div','','overall'),segments=[]
 for(const d of docs){
  const state=chapterState(d,b),{ratio,passes}=state
  chars+=state.chars;sum+=ratio
  if(ratio===1)done++
  if(passes)checked++
  const row=btn('',()=>home?enter(b,d):editPlan(d),'chapterRow'),track=el('span','','track'),fill=el('span')
  fill.style.width=ratio*100+'%'
  fill.style.background=['var(--writing)','#89ad78','#d1b654','#d18a55','#be6663'][Math.min(passes,4)]
  track.append(fill);segments.push([ratio,fill.style.background])
  const percent=Math.floor(ratio*100)+'%'
  const label=[d.done===true?'完':'',revisionLabel(passes)].filter(Boolean).join(' ')
  row.title=d.name+'　'+state.chars+'/'+state.goal+'字 '+label+' '+percent
  row.setAttribute('aria-label',row.title+(home?' を開く':' 進捗を編集'))
  const stage=el('span',home?'':label,'chapterStage')
  if(home){
   if(d.done===true)stage.append(el('span','完','doneStage'))
   if(passes)stage.append(el('span',revisionLabel(passes),'proofStage'))
  }
  row.append(el('span',d.name,'chapterName'),stage,
   el('span',percent,'chapterPercent'),track)
  rows.append(row)
 }
 const heading=el('div','','row')
 const planned=plannedCount(b),valid=planned>=docs.length&&planned!==null
 const action=btn('',()=>home?changePin(b):editPlan(),home?'unpin':'planButton')
 action.innerHTML=home?icon('pin'):icon('settings')
 action.title=home?b.name+' のピン留めを解除':'進捗設定'
 action.setAttribute('aria-label',action.title)
 if(home){
  const title=btn('',()=>enter(b),'pinnedName')
  title.append('「',el('span',b.name),'」')
  title.title=b.name
  heading.append(title)
 }else heading.append(el('b','執筆進捗'))
 if(valid){
  heading.append(el('strong',(done===planned?100:Math.min(99,Math.floor(sum/planned*100)))+'%'))
  for(const [ratio,color] of segments){
   if(!ratio)continue
   const segment=el('span')
   segment.style.width=(ratio/planned*100)+'%'
   segment.style.background=color
   overall.append(segment)
  }
 }else overall.hidden=true
 if(!home)heading.append(el('i'))
 heading.append(action)
 const proof=valid?(checked===planned?100:Math.min(99,Math.round(checked/planned*100)))+'%':'—'
 host.replaceChildren(heading,overall,metrics([['現在の文字数',chars.toLocaleString()],['完成話数',done+'/'+(valid?planned:'—')],['推敲済み',proof]]),rows)
 if(home){
  const details=el('details')
  details.open=true
  details.append(el('summary','各話の進捗'),rows)
  host.append(details)
  rows.setAttribute('aria-label','各話の進捗')
  rows.setAttribute('role','group')
  if(!planned)heading.after(el('small','全話数は未設定です'))
 }
 if(planned&&!valid)heading.after(el('small','作成済みの'+docs.length+'話以上に設定してください。'))
 rows.scrollTop=offset
}
let progressTimer
function stash(){
 if(doc)positions.set(doc.id,[draft.selectionStart,draft.selectionEnd,draft.scrollTop,draft.scrollLeft])
}
function enter(b,target){
 guardBack()
 setMenu(false)
 $('refreshResult').hidden=true
 $('home').hidden=true;desk.hidden=false;book=b
 select(target||b.docs.find(d=>d.id===localStorage.getItem('last:'+b.id))||story(b)[0])
 status(b,savedLabel(b))
}
function select(d,keepPreview=false){
 if(doc&&doc===d&&dirty()){
  setMenu(false)
  if(doc.kind!=='story')setCode(false)
  return
 }
 if(doc&&!leave(()=>select(d)))return
 cancelEditorVoice()
 hideVoiceChoices()
 closeFind()
 if(!keepPreview)closeAppend()
 stash();doc=d;setMenu(false)
 editorMic.hidden=!SpeechInput||d.kind!=='story'
 if(!keepPreview&&!$('reader').hidden)closeRead()
 setCode(false,false)
 materialRendered=null
 before=null
 localStorage.setItem('last:'+book.id,d.id)
 history=histories.get(d.id)||{undo:[],redo:[]};histories.set(d.id,history)
 draft.value=working=d.text
 const [a,b,y,x=0]=positions.get(d.id)||[0,0,0,0]
 lists()
 draft.setSelectionRange(a,b);restoreDraftScroll(y,x)
 stats();out.scrollTop=out.scrollLeft=0
 previewMode='latest';followPreview()
 if(keepPreview)setRoute('whole',doc)
 else setRoute()
 offerRecovery()
}
function setCode(open,route=true){
 const enabled=!!(open&&doc&&doc.kind!=='story')
 $('workspace').classList.toggle('code-open',enabled)
 $('codeToggle').setAttribute('aria-pressed',String(enabled))
 $('codeToggle').title=enabled?'コードを閉じる':'コードを表示'
 $('codeToggle').setAttribute('aria-label',$('codeToggle').title)
 if(!enabled&&document.activeElement===draft)draft.blur()
 if(route)setRoute()
}
function updateMaterial(){
 const target=$('materialView')
 if(!doc||doc.kind==='story')return
 if(materialRendered?.id===doc.id&&materialRendered.text===working)return
 const top=materialRendered?.id===doc.id?target.scrollTop:0
 if(working.trim())renderMarkdown(viewDoc(doc),target)
 else{
  const p=el('p','右上のコードボタンから内容を入力できます。','material-empty')
  target.replaceChildren(p)
 }
 target.scrollTop=top
 materialRendered={id:doc.id,text:working}
}
// Adapted from bunko-formatter.html: preview only, until 変換 is pressed.
const inp=draft,out=$('outputArea'),optionBar=$('optionBar')
let plain='',previewTimer,previewDeadline
// Vertical-rl starts at scrollLeft=0 on the right. Its newest column is negative.
let previewMode='latest',renderedSource='',previewFrame=0
function followPreview(){
 cancelAnimationFrame(previewFrame)
 previewFrame=requestAnimationFrame(()=>{
  if(!isTate||previewMode==='manual'||doc?.kind!=='story'||!out.clientWidth||!plain)return
  const source=inp.value
  if(source!==renderedSource)return
  const caret=inp.selectionDirection==='backward'?inp.selectionStart:inp.selectionEnd
  if(previewMode==='latest'||caret===source.length){
   out.scrollLeft=-out.scrollWidth
   return
  }
  if(!caret){out.scrollLeft=0;return}
  // Use the same paragraph joining, punctuation and indentation as the renderer.
  let index=Math.min(plain.length,convert(source.slice(0,caret),book.opts).length)
  const walker=document.createTreeWalker(out,NodeFilter.SHOW_TEXT,{
   acceptNode:n=>n.parentElement.localName==='rt'?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
  })
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   if(index>node.length){index-=node.length;continue}
   if(!node.length)continue
   const range=document.createRange()
   range.setStart(node,index)
   range.collapse(true)
   if(!range.getClientRects().length){
    range.setStart(node,Math.max(0,index-1))
    range.setEnd(node,Math.min(node.length,index+1))
   }
   const rect=range.getBoundingClientRect(),box=out.getBoundingClientRect()
   if((rect.width||rect.height)&&(rect.left<box.left+12||rect.right>box.right-12)){
    out.scrollLeft+=(rect.left+rect.right-box.left-box.right)/2
   }
   break
  }
 })
}
function followEditor(){
 if(!isTate||innerWidth<=900||doc?.kind!=='story')return
 previewMode='caret'
 followPreview()
}
inp.addEventListener('pointerup',followEditor)
inp.addEventListener('keyup',e=>{
 if(/^(Arrow|Home|End|Page)/.test(e.key))followEditor()
})
for(const event of ['pointerdown','wheel','keydown']){
 out.addEventListener(event,()=>{if(isTate)previewMode='manual'},{passive:true})
}
new ResizeObserver(followPreview).observe(out)
document.fonts?.addEventListener('loadingdone',followPreview)
function triggerConvert(){
 clearTimeout(previewTimer);clearTimeout(previewDeadline);previewDeadline=null
 if(doc&&doc.kind!=='story')updateMaterial()
 if(!doc||doc.kind!=='story'||innerWidth<=900||!inp.value.trim()){
  out.innerHTML='<span class="placeholder-text">変換結果がここに表示されます</span>'
  plain='';$('pageCount').textContent='';return
 }
 renderedSource=inp.value
 plain=convert(renderedSource,book.opts)
 const x=out.scrollLeft,y=out.scrollTop
 out.replaceChildren()
 rubyRenderer(book.dict,true)(out,plain)
 out.scrollLeft=x;out.scrollTop=y;followPreview()
 const chars=size(plain)
 $('pageCount').textContent=chars.toLocaleString()+'字／原稿用紙 '+Math.ceil(chars/400)+'枚'
}
function updateBar(){
 for(const cb of optionBar.querySelectorAll('[data-opt]'))cb.checked=!!book.opts[cb.dataset.opt]
 triggerConvert()
}
optionBar.onchange=e=>{
 const key=e.target.dataset.opt
 if(!key)return
 book.opts[key]=e.target.checked
 if(e.target.checked&&(key==='dropPeriod'||key==='addPeriod'))book.opts[key==='dropPeriod'?'addPeriod':'dropPeriod']=false
 save();updateBar()
}
window.addEventListener('resize',()=>{if(doc){clearTimeout(previewTimer);previewTimer=setTimeout(triggerConvert,180)}})
$('dictBtn').onclick=()=>openDictionary()
$('editorDictionary').onclick=()=>openDictionary()
// The manuscript uses one native textarea in both writing modes.
const draftModeKey='bunko:draftVertical'
let draftVertical=false
try{draftVertical=localStorage.getItem(draftModeKey)==='true'}catch{}
function restoreDraftScroll(y=0,x=0){
 draft.scrollTop=y;draft.scrollLeft=x
}
function applyDraftMode(){
 const material=doc?.kind!=='story'
 const vertical=!material&&draftVertical
 $('workspace').classList.toggle('draft-vertical',vertical)
 draft.setAttribute('aria-label',vertical?'原文（縦書き）':'原文')
 for(const button of document.querySelectorAll('[data-act=draftMode]')){
  button.hidden=material
  button.setAttribute('aria-pressed',String(vertical))
  button.title=vertical?'横書き執筆に切り替え':'縦書き執筆に切り替え'
  button.setAttribute('aria-label',button.title)
 }
}
function toggleDraftMode(){
 if(doc?.kind!=='story'||composing)return
 const start=draft.selectionStart,end=draft.selectionEnd,direction=draft.selectionDirection
 draftVertical=!draftVertical
 try{localStorage.setItem(draftModeKey,String(draftVertical))}catch{}
 applyDraftMode()
 restoreDraftScroll()
 draft.setSelectionRange(start,end,direction)
 scrollToFind(start,end)
}
draft.addEventListener('wheel',e=>{
 if(!draftVertical||doc?.kind!=='story'||e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
 if(draft.scrollWidth<=draft.clientWidth)return
 e.preventDefault()
 draft.scrollLeft-=e.deltaY*(e.deltaMode===1?parseFloat(getComputedStyle(draft).lineHeight)||24:e.deltaMode===2?draft.clientWidth:1)
},{passive:false})
// Keep the native caret and selection when a mouse switches layout.
for(const button of document.querySelectorAll('[data-act=draftMode]'))button.addEventListener('mousedown',e=>e.preventDefault())

let isTate = true;
function applyWritingMode() {
  out.classList.toggle('tategaki', isTate);
  document.getElementById('tateBtn').textContent = isTate ? '横書き' : '縦書き';
  // Swap scroll axis on parent
  const body = out.parentElement;
  if (isTate) { body.style.overflowX = 'auto'; body.style.overflowY = 'hidden'; }
  else { body.style.overflowX = ''; body.style.overflowY = ''; }
}
document.getElementById('tateBtn').addEventListener('click', () => {
  isTate = !isTate;
  if(isTate){previewMode="latest";followPreview()}
  applyWritingMode();
});
applyWritingMode();

// Wheel → horizontal scroll in vertical mode
out.parentElement.addEventListener('wheel', function(e) {
  if (!isTate || e.ctrlKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)) return;
  e.preventDefault();
  out.scrollLeft -= e.deltaY * 1.5;
}, { passive: false });

const dv=$('divider'),ma=$('mainArea')
function divide(percent){
 const width=Math.max(20,Math.min(80,percent))
 ma.firstElementChild.style.flex='0 0 '+width+'%'
 dv.setAttribute('aria-valuenow',Math.round(width))
}
dv.onpointerdown=e=>{dv.setPointerCapture(e.pointerId);e.preventDefault()}
dv.onpointermove=e=>{
 if(!dv.hasPointerCapture(e.pointerId))return
 const r=ma.getBoundingClientRect();divide((e.clientX-r.left)*100/r.width)
}
dv.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();divide(Number(dv.getAttribute('aria-valuenow'))+(e.key==='ArrowLeft'?-5:5))
 }
}
function rename(d){
 ask(d.kind==='story'?'話のタイトルを変更':'名前を変更',d.name,name=>{
  if(!book?.docs.includes(d)||name===d.name)return
  d.name=name;save();lists();refresh(d)
 })
}
let titleTimer,pendingTitle,editing
function cancelTitleClick(){
 clearTimeout(titleTimer);pendingTitle=null
}
function setMenu(open){
 cancelTitleClick()
 desk.classList.toggle('open',open)
 if(open&&book){
  drawProgress()
  const rows=$('chapterProgress').querySelector('.chapterRows')
  rows.scrollTop=rows.scrollHeight
 }
 $('menuToggle').setAttribute('aria-expanded',String(open))
}
function editTitle(button,d){
 cancelTitleClick()
 if(editing||!book?.docs.includes(d)||!button.isConnected)return
 const input=el('input','','titleInput')
 input.type='text';input.maxLength=180;input.value=d.name
 input.setAttribute('aria-label',d.kind==='story'?'話のタイトル':'名前')
 input.autocomplete='off';input.enterKeyHint='done'
 function finish(commit,focus=false){
  if(editing!==finish)return
  editing=null
  const name=input.value.trim()
  input.remove();button.hidden=false
  if(commit&&name&&name!==d.name&&book?.docs.includes(d)){
   d.name=name
   if(doc===d)$('title').textContent=name
   const item=$('lists').querySelector('[data-story-id="'+d.id+'"]')
   if(item){
    item.querySelector('.storyName').textContent=name
    item.nextElementSibling.title=name+' の操作'
   }else lists()
   save();refresh(d);refreshPageTitle();drawProgress()
  }
  if(focus&&button.isConnected)button.focus({preventScroll:true})
 }
 editing=finish
 input.onblur=()=>finish(true)
 input.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return
  if(e.key==='Enter'||e.key==='Escape'){
   e.preventDefault();e.stopPropagation();finish(e.key==='Enter',true)
  }
 }
 button.hidden=true
 button.after(input)
 input.focus();input.select()
}
function titleEvents(button,d,single){
 button.title='ダブルクリックで名前を変更'
 button.onclick=e=>{
  if(pendingTitle===button||e.detail===2){editTitle(button,d);return}
  cancelTitleClick()
  pendingTitle=button
  titleTimer=setTimeout(()=>{
   pendingTitle=null
   if(!modal.open&&book?.docs.includes(d)&&button.isConnected)single()
  },500)
 }
 button.ondblclick=e=>{e.preventDefault();editTitle(button,d)}
 button.onkeydown=e=>{
  if(e.key==='F2'){e.preventDefault();editTitle(button,d)}
 }
}
function lists(){
 drawProgress()
 editing?.(false);cancelTitleClick()
 titleEvents($('title'),doc,()=>manage(doc))
 $('bookName').textContent=book.name;$('title').textContent=doc.name
 refreshPageTitle()
 $('lists').replaceChildren()
 for(const [k,label] of Object.entries(kinds)){
  const group=el('section'),head=el('div','','row'),docs=book.docs.filter(d=>d.kind===k)
  const add=btn('＋',()=>ask(label+'を追加',k==='story'?'第'+(docs.length+1)+'話':'',name=>{
   const d=makeDoc(name,k);book.docs.push(d);save();select(d)
  }))
  add.title=label+'を追加';head.append(el('b',label),el('i'),add);group.append(head)
  for(const d of docs){
   const row=el('div','','row')
   const more=btn('⋯',()=>manage(d));more.title=d.name+' の操作'
   const item=btn(d.name,()=>select(d),'item'+(d===doc?' on':''))
   if(k==='story'){
    item.dataset.storyId=d.id
    item.replaceChildren(el('span',d.name,'storyName'),el('span',chapterState(d).chars.toLocaleString('ja-JP')+'字','storySize'))
    titleEvents(item,d,()=>select(d))
   }
   row.append(item,more);group.append(row)
  }
  $('lists').append(group)
 }
 const material=doc.kind!=='story'
 $('workspace').classList.toggle('material',material)
 applyDraftMode()
 for(const button of document.querySelectorAll('[data-act="find"],[data-act="suggest"]'))button.hidden=material
 $('codeToggle').hidden=!material
 $('sourceLabel').textContent=material?'コード':'原文'
 for(const button of document.querySelectorAll('#workspace [data-act="preview"]')){
  const label=doc.kind==='plot'?'図を見る':'プレビュー'
  const icon=button.querySelector('svg')
  button.replaceChildren(...(icon?[icon,document.createTextNode(label)]:[document.createTextNode(label)]))
 }
 $('mobileBar').querySelector('[data-act=format]').hidden=doc.kind!=='story'
 updateBar()
}
function importText(){
 dialog('ChatGPT から取り込む','<form class="stack"><select aria-label="保存先"><option value="ref">資料</option><option value="memo">メモ</option><option value="plot">プロット</option></select><input required placeholder="名前"><textarea required rows="9" placeholder="文章や Mermaid の図を貼り付け"></textarea><button class="primary">追加</button></form>')
 const form=content.firstChild
 form.onsubmit=e=>{
  e.preventDefault()
  const [kind,name,text]=form.elements
  const d=makeDoc(name.value.trim()||kinds[kind.value],kind.value,text.value)
  modal.close();book.docs.push(d);save();select(d)
 }
}
function manage(d){
 const list=book.docs.filter(x=>x.kind===d.kind),i=list.indexOf(d)
 function move(x){
  const a=book.docs.indexOf(d),b=book.docs.indexOf(list[x])
  ;[book.docs[a],book.docs[b]]=[book.docs[b],d];save();lists()
 }
 const actions=[['名前を変更',()=>rename(d)],
 ['テキストを書き出す',()=>download(d.name+(d.kind==='story'?'.txt':'.md'),viewDoc(d).text,'text/plain')]]
 if(d.kind!=='story')actions.push(['資料を表示',()=>select(d)])
 if(i)actions.push(['上へ移動',()=>move(i-1)])
 if(i<list.length-1)actions.push(['下へ移動',()=>move(i+1)])
 if(list.length>1||d.kind!=='story')actions.push(['削除',()=>{
  if(d===doc&&dirty()){toast('削除の前に未保存の変更を保存してください');return}
  if(confirm('「'+d.name+'」を削除しますか？')){book.docs.splice(book.docs.indexOf(d),1);histories.delete(d.id);save(book,null,[d.id]);if(doc===d)select(story(book)[0]);else lists()}
 }])
 choices(d.name,actions)
}
function stats(){
 clearTimeout(progressTimer);if(desk.classList.contains("open"))progressTimer=setTimeout(drawProgress,250)
 const count=size(working).toLocaleString('ja-JP')
 $('rawCount').textContent=$('count').textContent=count+' 字'
 const badge=$('lists').querySelector('.item.on .storySize')
 if(badge&&doc?.kind==='story')badge.textContent=count+'字'
 for(const key of ['undo','redo'])document.querySelector('[data-act='+key+']').disabled=!history[key].length
}
const snap=()=>[working,draft.selectionStart,draft.selectionEnd,draft.scrollTop,draft.scrollLeft]
function record(state){
 if(state[0]===draft.value)return
 history.undo.push(delta([draft.value],state));if(history.undo.length>60)history.undo.shift()
 history.redo=[];changed()
}
function changed(){
 working=draft.value;backupDraft();stats();refresh(doc);status(book,savedLabel(book));updateFind()
 if(!dirty())queueMicrotask(drain)
 if(isTate&&innerWidth>900&&doc?.kind==='story'){
  previewMode='caret'
  // Keep updating during uninterrupted typing as well as after a pause.
  previewDeadline??=setTimeout(triggerConvert,450)
 }
 clearTimeout(previewTimer);previewTimer=setTimeout(triggerConvert,150)
}
// Keep unsent preview chat text separately from manuscript and cloud sync.
const composeForm=$('appendForm'),message=$('appendText'),sendAppend=$('appendSend')
const snippets=new Map()
let appendSession=null,imeActive=false,appendBackupWarned=false
const appendDraftKey=(b,d)=>'bunko:append-draft:v1:'+b.id+':'+d.id
function readAppendDraft(b,d){
 const key=appendDraftKey(b,d)
 if(snippets.has(key))return snippets.get(key)
 try{
  const saved=JSON.parse(localStorage.getItem(key)||'null')
  if(saved?.book===b.id&&saved?.doc===d.id&&typeof saved.text==='string')return saved.text
 }catch{}
 return ''
}
function backupAppend(){
 if(!appendSession)return true
 const {book:b,target:d}=appendSession,key=appendDraftKey(b,d),text=message.value
 snippets.set(key,text)
 try{
  if(text)localStorage.setItem(key,JSON.stringify({book:b.id,doc:d.id,text,at:Date.now()}))
  else localStorage.removeItem(key)
  appendBackupWarned=false;return true
 }catch{
  if(!appendBackupWarned){appendBackupWarned=true;toast('追記欄の自動バックアップを保存できません。入力内容をコピーして控えてください。')}
  return false
 }
}
function clearAppendDraft(b,d){
 const key=appendDraftKey(b,d)
 snippets.set(key,'')
 try{localStorage.removeItem(key);appendBackupWarned=false;return true}
 catch{if(!appendBackupWarned){appendBackupWarned=true;toast('追記欄のバックアップを消去できませんでした。本文はバックアップ済みです。')}return false}
}
const SpeechInput=window.SpeechRecognition||window.webkitSpeechRecognition
const mic=$('appendMic'),speechHint=$('speechHint')
const editorMic=document.createElement('button')
editorMic.type='button';editorMic.id='editorMic';editorMic.hidden=!SpeechInput
editorMic.style.cssText='padding:6px;min-width:36px;min-height:36px;justify-content:center'
editorMic.innerHTML=mic.innerHTML
editorMic.setAttribute('aria-pressed','false');editorMic.title='音声入力';editorMic.setAttribute('aria-label',editorMic.title)
editorMic.onmousedown=e=>e.preventDefault()
const editorVoiceHint=el('small','','editor-voice-hint')
editorVoiceHint.id='editorVoiceHint'
editorVoiceHint.hidden=true
editorVoiceHint.setAttribute('role','status')
editorVoiceHint.style.cssText='flex:1 0 100%;order:100;white-space:normal;overflow-wrap:anywhere;max-height:4.5em;overflow:auto;text-align:left;color:var(--accent)'
$('mobileBar').append(editorVoiceHint)
// One searchable per-book dictionary. Preserve legacy Ruby and speech behavior on import.
const speechDictKey=b=>'bunko:speech-dict:v1:'+b.id
const kanaKey=s=>s.replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+0x60))
function dictionaryEntries(b){
 const valid=e=>e&&typeof e.word==='string'&&typeof e.reading==='string'&&Array.isArray(e.aliases)&&e.aliases.every(x=>typeof x==='string')
 if(Array.isArray(b.dictionaryEntries))return b.dictionaryEntries.filter(valid).map(e=>({...e,aliases:[...e.aliases]}))
 const rows=Object.entries(b.dict||{}).filter(([w,r])=>typeof r==='string').map(([word,reading])=>({word,reading,aliases:[],ruby:true,speech:false}))
 try{
  const old=JSON.parse(localStorage.getItem(speechDictKey(b))||'[]')
  for(const e of Array.isArray(old)?old.filter(valid):[]){
   const same=rows.find(x=>x.word===e.word&&x.reading===e.reading)
   if(same){same.aliases=[...new Set([...same.aliases,...e.aliases])];same.speech=true}
   else rows.push({word:e.word,reading:e.reading,aliases:[...e.aliases],ruby:false,speech:true})
  }
 }catch{}
 return rows
}
function readSpeechDict(b){return dictionaryEntries(b).filter(e=>e.speech)}
function openDictionary(){
 if(!book)return
 const b=book
 let rows=dictionaryEntries(b),editing=-1,busy=false
 dialog('辞書');modal.classList.add('dictionary-dialog')
 const panel=el('section','','dictionary-panel')
 const intro=el('p','この作品の人名・地名・用語などを登録できます。ルビ表示と音声入力での候補は単語ごとに設定できます。','dictionary-intro')
 const top=el('div','','dictionary-tools')
 const search=el('input','');search.type='search';search.placeholder='表記・読み・別表記で検索';search.setAttribute('aria-label','辞書を検索')
 const add=btn('＋ 新規登録',()=>showForm(-1),'primary');add.type='button'
 top.append(search,add)
 const list=el('div','','dictionary-list');list.setAttribute('aria-label','登録単語')
 const form=el('form','','dictionary-form');form.hidden=true
 const title=el('h3','新規登録')
 function field(label,placeholder,max){
  const labelEl=el('label',label,'dictionary-label'), input=el('input','')
  input.placeholder=placeholder;input.maxLength=max;labelEl.append(input);form.append(labelEl);return input
 }
 form.append(title)
 const word=field('表記（必須）','例：聖太',80);word.required=true
 const reading=field('読み（必須）','例：せいた',80);reading.required=true
 const alias=field('別表記（任意）','例：清太、精太',500)
 form.append(el('small','複数ある場合は「、」で区切ります。','dictionary-help'))
 function toggle(label){const l=el('label','','dictionary-toggle'),i=el('input','');i.type='checkbox';l.append(i,el('span',label));form.append(l);return i}
 const ruby=toggle('ルビ表示に使用'),speech=toggle('音声入力の候補に使用')
 const err=el('p','','dictionary-error');err.setAttribute('role','alert');err.hidden=true
 const actions=el('div','','dictionary-form-actions'),cancel=btn('キャンセル',()=>{form.hidden=true;editing=-1;add.focus()}),submit=el('button','登録','primary')
 cancel.type='button';submit.type='submit';actions.append(cancel,submit);form.append(err,actions)
 panel.append(intro,top,form,list);content.append(panel)
 function showForm(i){
  editing=i;const e=rows[i]||{word:'',reading:'',aliases:[],ruby:true,speech:true}
  title.textContent=i<0?'新規登録':'登録内容を編集';submit.textContent=i<0?'登録':'変更を保存'
  word.value=e.word;reading.value=e.reading;alias.value=e.aliases.join('、')
  ruby.checked=e.ruby;speech.checked=e.speech;err.hidden=true;form.hidden=false;word.focus()
 }
 function complain(message){err.textContent=message;err.hidden=false}
 async function commit(next){
  if(busy||book!==b)return false
  busy=true;submit.disabled=true
  const oldEntries=b.dictionaryEntries,oldDict=b.dict
  b.dictionaryEntries=next
  b.dict=Object.fromEntries(next.filter(e=>e.ruby).map(e=>[e.word,e.reading]))
  await save(b)
  busy=false;submit.disabled=false
  if(failures.has(b.id)){
   if(oldEntries===undefined)delete b.dictionaryEntries;else b.dictionaryEntries=oldEntries
   b.dict=oldDict;toast('辞書を保存できませんでした。');return false
  }
  rows=next;form.hidden=true;editing=-1;render();triggerConvert();toast('辞書を保存しました');return true
 }
 function render(){
  const q=kanaKey(search.value.trim()).toLowerCase()
  list.replaceChildren()
  const matches=rows.map((e,i)=>({e,i})).filter(({e})=>!q||[e.word,e.reading,...e.aliases].some(x=>kanaKey(x).toLowerCase().includes(q)))
  if(!matches.length){list.append(el('p',q?'一致する単語がありません':'まだ単語が登録されていません。','dictionary-empty'));return}
  for(const {e,i} of matches){
   const row=el('div','','dictionary-entry'),body=el('div','','dictionary-entry-body')
   body.append(el('strong',e.word,'dictionary-word'),el('span',e.reading,'dictionary-reading'))
   if(e.aliases.length)body.append(el('small','別表記：'+e.aliases.join('、'),'dictionary-aliases'))
   const tags=el('div','','dictionary-tags')
   if(e.ruby)tags.append(el('span','ルビ'))
   if(e.speech)tags.append(el('span','音声候補'))
   if(tags.children.length)body.append(tags)
   const controls=el('div','','dictionary-entry-actions')
   const copyButton=btn('コピー',()=>copy(e.word)),editButton=btn('編集',()=>showForm(i))
   const remove=btn('削除',async()=>{if(!busy&&confirm('「'+e.word+'」を辞書から削除しますか？'))await commit(rows.filter((_,j)=>i!==j))})
   for(const x of [copyButton,editButton,remove])x.type='button'
   for(const [x,label] of [[copyButton,'コピー'],[editButton,'編集'],[remove,'削除']])x.setAttribute('aria-label',e.word+'を'+label)
   controls.append(copyButton,editButton,remove);row.append(body,controls);list.append(row)
  }
 }
 search.oninput=render
 form.onsubmit=async e=>{
  e.preventDefault();if(busy||book!==b)return
  const w=word.value.trim(),r=reading.value.trim(),aliases=[...new Set(alias.value.split(/[、|｜]/u).map(x=>x.trim()).filter(Boolean))]
  if(!w||!r||aliases.some(x=>x.length>80)){complain('表記と読みを入力してください。別表記は各八十文字までです。');return}
  if(speech.checked&&!/^[ぁ-ゖァ-ヺー]+$/u.test(r)){complain('音声候補に使う読みはひらがな・カタカナで入力してください。');return}
  const next=rows.slice(),entry={word:w,reading:r,aliases,ruby:ruby.checked,speech:speech.checked}
  if(next.some((x,j)=>j!==editing&&x.word===w&&x.reading===r)){complain('同じ表記・読みが登録されています。既存の単語を編集してください。');return}
  if(entry.ruby&&next.some((x,j)=>j!==editing&&x.word===w&&x.ruby)){complain('同じ表記に別のルビが登録されています。既存の単語を確認してください。');return}
  if(editing<0)next.push(entry);else next[editing]=entry
  await commit(next)
 }
 render()
}
// Default Japanese literary numeral spelling for newly recognized speech only.
// Use positional units for ordinary integers, digit notation for years/leading zeros,
// and a Japanese decimal point. Latin-alphanumeric registered/codes remain intact.
function kanjiSpeechNumbers(text){
 const digits='〇一二三四五六七八九'
 const digitString=value=>[...value].map(c=>digits[Number(c)]).join('')
 const ordinary=value=>{
  if(/^0+$/.test(value))return '零'
  if(value.length>24)return digitString(value)
  const groups=['','万','億','兆','京','垓'],places=['','十','百','千']
  let out='',size=Math.ceil(value.length/4)
  for(let g=size-1;g>=0;g--){
   const start=Math.max(0,value.length-(g+1)*4),end=value.length-g*4
   const group=value.slice(start,end);let piece=''
   for(let i=0;i<group.length;i++){
    const n=Number(group[i]),place=group.length-1-i
    if(n)piece+=(n===1&&place?'':digits[n])+places[place]
   }
   if(piece)out+=piece+groups[g]
  }
  return out||'零'
 }
 return text.replace(/[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?/gu,(raw,at,whole)=>{
  const latin=/[A-Za-zＡ-Ｚａ-ｚ]/u
  if(latin.test(whole[at-1]||'')||latin.test(whole[at+raw.length]||''))return raw
  const normalized=raw.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xfee0)).replace(/[,，]/g,'').replace('．','.')
  const [integer,fraction]=normalized.split('.')
  const year=integer.length===4&&!fraction&&/^(?:年|[\/-][0-9０-９])/u.test(whole.slice(at+raw.length))
  const left=year||integer.length>1&&integer.startsWith('0')?digitString(integer):ordinary(integer)
  return left+(fraction!==undefined?'・'+digitString(fraction):'')
 })
}
// Apply only exact registered text at word boundaries, never fuzzy-replace the manuscript.
function dictionaryCorrect(text,dictionary){
 const original=kanjiSpeechNumbers(text.replace(/ /g,''))
 if(!dictionary.length)return original
 const normalized=kanaKey(original)
 const boundaries=new Set([0,original.length])
 if(typeof Intl.Segmenter==='function'){
  for(const token of new Intl.Segmenter('ja',{granularity:'word'}).segment(original)){boundaries.add(token.index);boundaries.add(token.index+token.segment.length)}
 }else return original // no unsafe substring fallback
 const map=new Map()
 for(const e of dictionary)for(const alias of [e.reading,...e.aliases]){
  const k=kanaKey(kanjiSpeechNumbers(alias))
  if(!k)continue
  if(map.has(k)&&map.get(k)!==e.word)map.set(k,null);else if(!map.has(k))map.set(k,e.word)
 }
 const sorted=[...map].filter(q=>q[1]).sort((a,b)=>b[0].length-a[0].length)
 let i=0,out=''
 while(i<original.length){
  const match=boundaries.has(i)&&sorted.find(([k])=>normalized.startsWith(k,i)&&boundaries.has(i+k.length))
  if(match){out+=match[1];i+=match[0].length}else{out+=original[i];i++}
 }
 return out
}
function oneNameAlternative(primary,other,dictionary){
 if(primary===other)return false
 for(const {word} of dictionary){
  if(!word||primary.includes(word))continue
  for(let i=other.indexOf(word);i!==-1;i=other.indexOf(word,i+word.length)){
   const pre=other.slice(0,i),post=other.slice(i+word.length)
   if(primary.startsWith(pre)&&primary.endsWith(post)&&primary.length>pre.length+post.length)return true
  }
 }
 return false
}
function recognizedOptions(result,dictionary){
 const arr=[]
 for(let i=0;i<Math.min(result.length,5);i++){
  const raw=result[i]?.transcript
  if(typeof raw==='string'){const text=dictionaryCorrect(raw,dictionary);if(text&&!arr.includes(text))arr.push(text)}
 }
 if(!arr.length)return []
 // Prefer a registered name only when nothing else in the utterance changes.
 const preferred=arr.find((x,i)=>i>0&&oneNameAlternative(arr[0],x,dictionary))
 return preferred?[preferred,...arr.filter(x=>x!==preferred)]:arr
}
const editorChoices=el('div','','speech-choice-row'),appendChoices=el('div','','speech-choice-row')
editorChoices.id='editorVoiceChoices';appendChoices.id='appendVoiceChoices'
for(const row of [editorChoices,appendChoices]){row.hidden=true;row.style.cssText='flex:1 0 100%;order:101;max-height:10em;overflow:auto;text-align:left'}
$('mobileBar').append(editorChoices);composeForm.querySelector('.voiceLine').after(appendChoices)
function hideVoiceChoices(){for(const row of [editorChoices,appendChoices]){row.hidden=true;row.replaceChildren()}}
function showVoiceChoices(t,chosen,alternatives){
 hideVoiceChoices()
 const values=[...new Set(alternatives.map(x=>finishSpoken(x,t.book.opts)))].filter(x=>x&&x!==chosen).slice(0,4)
 if(!values.length)return
 const row=t.kind==='editor'?editorChoices:appendChoices
 const full=t.field.value
 row.append(el('small','別の認識候補'))
 for(const value of values){
  const button=btn(value,()=>{
   if(!validVoiceTarget(t)||t.field.value!==full){hideVoiceChoices();return}
   if(t.kind==='editor'){
    const state=snap();draft.setRangeText(value,t.start,t.start+chosen.length,'end');record(state);before=null
   }else{message.setRangeText(value,t.start,t.start+chosen.length,'end');backupAppend();sizeMessage()}
   hideVoiceChoices()
  })
  button.type='button';button.style.cssText='display:block;width:100%;text-align:left;white-space:normal;overflow-wrap:anywhere;margin-top:3px'
  row.append(button)
 }
 row.hidden=false
}
const dictButton=btn('辞書',openDictionary)
dictButton.type='button';dictButton.id='appendSpeechDictionary';dictButton.title='辞書';dictButton.setAttribute('aria-label','辞書')
composeForm.querySelector('.appendHeading').insertBefore(dictButton,$('appendClose'))
const voiceConsentKey='bunko:speech-consent:v1'
let recognition=null,voiceTarget=null,voiceAccepted=false
try{voiceAccepted=localStorage.getItem(voiceConsentKey)==='yes'}catch{}
const wave=$('voiceWave')
for(let i=0;i<26;i++){
 const bar=document.createElement('span')
 bar.style.setProperty('--height',[7,12,16,10,20,14,9,18,12,8,15,20,11][i%13]+'px')
 bar.style.animationDelay=-(i*137%800)+'ms'
 bar.style.animationDuration=(580+i*73%330)+'ms'
 wave.append(bar)
}
function speechStatus(text,state=''){
 wave.hidden=!state
 wave.dataset.voice=state
 composeForm.classList.toggle('listening',!!state)
 speechHint.textContent=text
 speechHint.hidden=!text
}
function markMic(button,active){
 button.setAttribute('aria-pressed',String(active))
 button.title=active?'音声入力を停止':'音声入力'
 button.setAttribute('aria-label',button.title)
 if(button===editorMic)button.style.color=active?'var(--accent)':'var(--dim)'
}
function voiceStatus(t,text,state=''){
 if(t?.kind==='append')speechStatus(text,state)
 else if(t?.kind==='editor'){
  editorVoiceHint.textContent=text
  editorVoiceHint.hidden=!text
 }
}
function currentTranscript(t,fallback){
 const spoken=t?.finalText+t?.interimText
 return spoken?'認識中：'+spoken:fallback
}
// Preserve recognition punctuation as supplied; never insert punctuation automatically.
function finishSpoken(text){return text.replace(/ /g,'')}
function releaseMic(hint=''){
 const active=recognition,t=voiceTarget
 recognition=null;voiceTarget=null
 markMic(mic,false);markMic(editorMic,false)
 speechStatus('')
 editorVoiceHint.hidden=true;editorVoiceHint.textContent=''
 if(hint){if(t?.kind==='editor')toast(hint);else voiceStatus(t,hint)}
 sizeMessage()
 return active
}
function cancelVoice(){
 const active=releaseMic()
 active?.abort()
}
function cancelEditorVoice(){if(voiceTarget?.kind==='editor')cancelVoice()}
function cancelAppendVoice(){if(voiceTarget?.kind==='append')cancelVoice()}
function validVoiceTarget(t){
 if(!t||book!==t.book||!book?.docs.includes(t.target))return false
 return t.kind==='append'?appendSession===t.session&&!imeActive:doc===t.target&&!composing&&!saving
}
function startVoice(kind,button){
 if(recognition){
  if(voiceTarget?.kind===kind){
   try{voiceStatus(voiceTarget,currentTranscript(voiceTarget,'文字に変換中…'));recognition.stop()}catch{cancelVoice()}
   return
  }
  cancelVoice()
 }
 if(!SpeechInput||kind==='append'&&(!appendSession||imeActive)||kind==='editor'&&(!doc||composing||saving||!book||doc.kind!=='story'))return
 if(!voiceAccepted){
  if(!confirm('日本語の音声入力を開始します。ブラウザによっては音声が外部の音声認識サービスに送られます。開始しますか？（この確認は端末に保存します）'))return
  voiceAccepted=true
  try{localStorage.setItem(voiceConsentKey,'yes')}catch{}
 }
 hideVoiceChoices()
 const field=kind==='append'?message:draft
 const t={kind,button,book,target:kind==='append'?appendSession.target:doc,session:appendSession,field,start:field.selectionStart,end:field.selectionEnd,finalText:'',interimText:'',committed:false,dictionary:readSpeechDict(book),alternatives:[]}
 if(!validVoiceTarget(t))return
 try{
  const engine=new SpeechInput()
  recognition=engine;voiceTarget=t
  engine.lang='ja-JP'
  engine.continuous=false
  engine.interimResults=true
  engine.maxAlternatives=5
  markMic(button,true)
  voiceStatus(t,'マイクを準備中…')
  sizeMessage()
  engine.onstart=()=>{if(recognition===engine)voiceStatus(t,'聞き取り中','ready')}
  engine.onspeechstart=()=>{if(recognition===engine&&t.kind==='append'&&!wave.hidden)voiceStatus(t,'聞き取り中','speaking')}
  engine.onspeechend=engine.onaudioend=()=>{if(recognition===engine)voiceStatus(t,currentTranscript(t,'文字に変換中…'))}
  function commitFinal(){
   if(t.committed||!validVoiceTarget(t)||!t.finalText)return
   const phrase=finishSpoken(t.finalText,t.book.opts)
   if(!phrase)return
   t.committed=true
   if(t.kind==='editor'){
    const state=snap()
    draft.setRangeText(phrase,t.start,t.end,'end')
    record(state);before=null
   }else{
    message.setRangeText(phrase,t.start,t.end,'end')
    backupAppend();sizeMessage()
    message.scrollTop=message.scrollHeight
   }
   showVoiceChoices(t,phrase,t.alternatives)
  }
  engine.onresult=e=>{
   if(recognition!==engine||!validVoiceTarget(t))return
   const finals=[];let interim=''
   // The results list is cumulative. Replace provisional text rather than repeating it.
   for(let i=0;i<e.results.length;i++){
    const result=e.results[i],options=recognizedOptions(result,t.dictionary)
    if(result.isFinal&&options.length)finals.push(options)
    else if(!result.isFinal&&options.length)interim+=options[0]
   }
   const parts=finals.map(v=>v[0])
   t.finalText=parts.join('')
   t.interimText=interim
   // Offer alternatives differing in one recognition segment; avoid combinatorial candidates.
   t.alternatives=[]
   for(let i=0;i<finals.length;i++)for(const variant of finals[i].slice(1)){
    const changed=parts.slice();changed[i]=variant;t.alternatives.push(changed.join(''))
   }
   voiceStatus(t,currentTranscript(t,'聞き取り中'),'ready')
  }
  engine.onerror=e=>{
   if(recognition!==engine)return
   const hints={'not-allowed':'ブラウザのサイト設定でマイクを許可してください。','service-not-allowed':'ブラウザの音声認識が許可されていません。','audio-capture':'マイクが見つかりません。','no-speech':'音声を聞き取れませんでした。',network:'音声認識に接続できません。'}
   try{commitFinal()}finally{releaseMic(hints[e.error]||'音声入力を利用できません。キーボードから入力してください。')}
  }
  engine.onend=()=>{if(recognition===engine){try{commitFinal()}finally{releaseMic()}}}
  engine.start()
 }catch{releaseMic('音声入力を開始できませんでした。')}
}
mic.hidden=!SpeechInput
mic.onclick=()=>startVoice('append',mic)
editorMic.onclick=()=>startVoice('editor',editorMic)
document.addEventListener('visibilitychange',()=>{if(document.hidden){backupAppend();if(recognition)cancelVoice()}})
window.addEventListener('pagehide',()=>{backupAppend();if(recognition)cancelVoice()})
function sizeMessage(){
 message.style.height='auto'
 message.style.height=Math.min(136,message.scrollHeight+2)+'px'
 sendAppend.disabled=!!recognition||imeActive||!message.value.trim()
}
function closeAppend(){
 if(!appendSession)return
 cancelAppendVoice()
 hideVoiceChoices()
 backupAppend()
 appendSession.observer?.disconnect()
 const {dock}=appendSession
 appendSession=null
 imeActive=false
 message.blur();message.value=''
 composeForm.hidden=true
 dock.classList.remove('writing')
 dock.firstElementChild.setAttribute('aria-expanded','false')
}
function openAppend(dock,chapterId){
 const reading=dock.id==='readerDock'
 const id=chapterId??(reading?($('reader').dataset.mode==='whole'?$('toc').value:readerTarget):doc?.id)
 const target=book?.docs.find(d=>d.kind==='story'&&d.id===id)
 if(!target||composing)return
 closeAppend()
 appendSession={book,target,dock,reading}
 dock.append(composeForm);composeForm.hidden=false
 dock.classList.add('writing')
 dock.firstElementChild.setAttribute('aria-expanded','true')
 $('appendLabel').textContent='「'+target.name+'」の末尾に追記'
 message.value=readAppendDraft(book,target)
 sizeMessage();message.focus({preventScroll:true})
 const session=appendSession
 const surface=reading?$('pages'):out
 if(!reading){
  previewMode='latest'
  if(renderedSource!==inp.value)triggerConvert()
 }
 function toEnd(){
  if(session!==appendSession)return
  if(reading)scrollChapterEnd(id)
  else if(isTate)out.scrollLeft=-out.scrollWidth
  else out.parentElement.scrollTop=out.parentElement.scrollHeight
 }
 // Reflow when the keyboard appears or the composer grows. Respect manual scrolling.
 const observer=new ResizeObserver(toEnd)
 session.observer=observer
 observer.observe(reading?surface:out.parentElement)
 toEnd()
}
for(const surface of [$('pages'),out.parentElement]){
 for(const type of ['wheel','pointerdown']){
  surface.addEventListener(type,()=>appendSession?.observer?.disconnect(),{passive:true})
 }
}
for(const dock of document.querySelectorAll('.appendDock')){
 dock.firstElementChild.onclick=()=>openAppend(dock)
}
$('toc').addEventListener('change',()=>{
 if(appendSession?.reading&&$('reader').dataset.mode==='whole')openAppend($('readerDock'),$('toc').value)
})
$('appendClose').onclick=()=>closeAppend()
message.oninput=()=>{cancelAppendVoice();hideVoiceChoices();backupAppend();sizeMessage()}
message.oncompositionstart=()=>{cancelAppendVoice();imeActive=true;sendAppend.disabled=true}
message.oncompositionend=()=>{imeActive=false;backupAppend();sizeMessage()}
message.onkeydown=e=>{
 if(e.isComposing||imeActive||e.keyCode===229)return
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeAppend()}
 if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();composeForm.requestSubmit()}
}
function submitAppend(session){
 if(recognition||!session||appendSession!==session||imeActive||composing||!message.value.trim())return
 const {target,reading}=session
 if(book!==session.book||!book.docs.includes(target))return closeAppend()
 if(saving)return toast('保存中です。保存後にもう一度送信してください')
 if(target!==doc){
  if(dirty()){
   choices('「'+doc.name+'」に未保存の変更があります',[
    ['保存して「'+target.name+'」に追記',async()=>{if(await manualSave())submitAppend(session)}],
    ['キャンセル',()=>message.focus()]
   ])
   return
  }
  select(target,true)
  if(doc!==target||appendSession!==session)return
 }
 const state=snap(),text=message.value,next=working+text
 if(!writeRecovery(book,doc,next,next.length,next.length)){
  toast('本文のバックアップを保存できないため、追記欄に入力を残しました。')
  return
 }
 draft.value=next
 draft.setSelectionRange(draft.value.length,draft.value.length)
 if(draftVertical)draft.scrollLeft=-draft.scrollWidth
 else draft.scrollTop=draft.scrollHeight
 record(state)
 message.value='';hideVoiceChoices();clearAppendDraft(session.book,target);sizeMessage()
 triggerConvert()
 if(!isTate)out.parentElement.scrollTop=out.parentElement.scrollHeight
 if(reading)showAppend(viewBook(),target.id)
 message.focus({preventScroll:true})
}
composeForm.onsubmit=e=>{e.preventDefault();submitAppend(appendSession)}

function travel(key){
 if(composing||!history[key].length)return
 const state=snap()
 const [text,a,b,y,x=0]=apply(state[0],history[key].pop())
 history[key==='undo'?'redo':'undo'].push(delta([text],state))
 draft.value=text;draft.setSelectionRange(a,b);restoreDraftScroll(y,x);changed()
}
function setupTypingSound(){
 const names=['タイプライター A','キーボード','タイプライター B','タイプライター C']
 const key='bunko:typing-sound'
 let enabled=false,tone=0,volume=100,ctx,masterGain
 const normalizeVolume=value=>Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):100
 let refresh=()=>{}
 function read(){
  try{
  const saved=JSON.parse(localStorage.getItem(key))
  if(!saved)return
  enabled=saved?.enabled===true
  if(Number.isInteger(saved?.tone)&&names[saved.tone])tone=saved.tone
  volume=normalizeVolume(saved.volume)
  }catch{}
 }
 read()
 const speaker=document.createElement('button')
 speaker.type='button'
 speaker.style.cssText='padding:6px;min-width:36px;min-height:36px;justify-content:center'
 $('mobileBar').querySelector('.copy-icon').before(editorMic,speaker)
 function render(){
  speaker.setAttribute('aria-pressed',String(enabled))
  speaker.title='タイピング音（'+names[tone]+'・音量 '+volume+'%）'
  speaker.setAttribute('aria-label',speaker.title)
  speaker.style.color=enabled?'var(--accent)':'var(--dim)'
  speaker.innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="'+(enabled?'M16 9q3 3 0 6M19 5q6 7 0 14':'M16 10l5 5m0-5-5 5')+'"/></svg>'
  if(masterGain&&ctx){
   masterGain.gain.cancelScheduledValues(ctx.currentTime)
   masterGain.gain.setTargetAtTime(volume/100,ctx.currentTime,.015)
  }
  refresh()
 }
 function change(patch){
  read()
  enabled=patch.enabled??enabled
  tone=patch.tone??tone
  volume=normalizeVolume(patch.volume??volume)
  render()
  try{localStorage.setItem(key,JSON.stringify({enabled,tone,volume}))}
  catch{toast('タイピング音の設定を端末に保存できませんでした')}
 }
 const sounds=[]
 function unlock(){
  ctx??=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
  if(!masterGain){masterGain=ctx.createGain();masterGain.gain.value=volume/100;masterGain.connect(ctx.destination)}
  if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }
 function play(index=tone){
  if(volume===0)return
  try{
   unlock()
   const source=ctx.createBufferSource()
   source.buffer=sounds[index]??=keySample(ctx,index)
   source.playbackRate.value=.985+Math.random()*.03
   source.connect(masterGain)
   // Each strike has its own source; never stop the previous strike.
   source.start(0)
  }catch{change({enabled:false});toast('タイピング音を再生できませんでした')}
 }
 const mobile=matchMedia('(max-width:900px)')
 function prepare(){
  if(!enabled||volume===0||!mobile.matches)return
  try{
   unlock()
   sounds[tone]??=keySample(ctx,tone)
  }catch{} // Retry on the next user gesture.
 }
 speaker.onmousedown=e=>e.preventDefault()
 speaker.onclick=()=>{read();change({enabled:!enabled});if(enabled)play()}
 window.addEventListener('storage',e=>{if(e.key===key){read();render()}})
 window.addEventListener('pageshow',()=>{read();render()})
 for(const event of ['pointerdown','focus','pointerup','touchend'])draft.addEventListener(event,prepare,{passive:true})
 // Sound once per observable edit, including IME candidate changes.
 let previous=draft.value,keySound=false
 const active=()=>enabled&&mobile.matches
 draft.addEventListener('keydown',e=>{
  keySound=false
  if(!active()||e.defaultPrevented)return
  if(['Backspace','Delete','Convert','NonConvert'].includes(e.key)||e.keyCode===28||e.keyCode===29){
   play();keySound=true
  }
 },true)
 draft.addEventListener('keyup',()=>{keySound=false},true)
 draft.addEventListener('beforeinput',()=>{previous=draft.value},true)
 draft.addEventListener('focus',()=>{previous=draft.value;keySound=false})
 draft.addEventListener('compositionstart',()=>{previous=draft.value})
 draft.addEventListener('input',e=>{
  const old=previous,next=draft.value
  previous=next
  const alreadyPlayed=keySound
  keySound=false
  if(!active()||alreadyPlayed)return
  const type=e.inputType||''
  if(/^delete(Content(Backward|Forward)|CompositionText)$/.test(type)){play();return}
  if(old===next)return
  if(/^insert(Text|CompositionText|LineBreak|Paragraph|FromComposition|ReplacementText)$/.test(type))play()
 },true)
 document.addEventListener('click',e=>{
  if(active()&&e.target.closest?.('[data-act="format"]'))play()
 },true)
 render()
 return {
  add(){
   const group=el('div','','stack')
   group.append(el('strong','タイピング音'))
   const volumeRow=el('div','','typing-volume')
   const volumeLabel=el('label','音量')
   volumeLabel.htmlFor='typingVolume'
   const volumeValue=el('output','','typing-volume-value')
   volumeValue.setAttribute('for','typingVolume')
   const slider=el('input','')
   slider.type='range';slider.id='typingVolume';slider.min='0';slider.max='100';slider.step='1'
   slider.oninput=()=>change({volume:Number(slider.value)})
   volumeRow.append(volumeLabel,volumeValue,slider)
   group.append(volumeRow)
   const buttons=[]
   refresh=()=>{
    slider.value=String(volume)
    slider.setAttribute('aria-valuetext',volume+'%')
    volumeValue.value=volume+'%'
    buttons.forEach((button,index)=>{
     button.setAttribute('aria-pressed',String(index===tone))
     button.textContent=(index===tone?'● ':'○ ')+names[index]
    })
   }
   names.forEach((name,index)=>{
    const row=el('div','','row')
    const choose=btn(name,()=>change({tone:index}))
    choose.type='button'
    const preview=btn('試聴',()=>play(index))
    preview.type='button'
    buttons.push(choose)
    row.append(choose,preview);group.append(row)
   })
   read();render()
   content.firstChild.prepend(group)
  }
 }
}
const typingSound=setupTypingSound()
draft.oncompositionstart=()=>{cancelEditorVoice();before=snap();composing=true}
draft.oncompositionend=()=>{composing=false;record(before);before=null;queueMicrotask(drain)}
draft.onbeforeinput=e=>{
 cancelEditorVoice()
 if(composing)return
 if(/^history/.test(e.inputType)){e.preventDefault();travel(e.inputType==='historyUndo'?'undo':'redo')}
 else before=snap()
}
draft.oninput=()=>{cancelEditorVoice();hideVoiceChoices();if(!composing){record(before||snap());before=null}}
draft.onkeydown=e=>{
 if(draftVertical&&doc?.kind==='story'&&matchMedia('(max-width:900px) and (pointer:coarse)').matches&&!composing&&!e.isComposing&&e.keyCode!==229&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  const step=e.key==='ArrowLeft'?-1:1,a=draft.selectionStart,b=draft.selectionEnd,back=draft.selectionDirection==='backward'
  const anchor=back?b:a,focus=back?a:b
  const boundaries=[0]
  let offset=0
  const chars=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter('ja',{granularity:'grapheme'}).segment(draft.value),x=>x.segment):Array.from(draft.value)
  for(const char of chars){offset+=char.length;boundaries.push(offset)}
  const next=!e.shiftKey&&a!==b?(step<0?a:b):step<0?(boundaries.reverse().find(n=>n<focus)??0):(boundaries.find(n=>n>focus)??draft.value.length)
  if(e.shiftKey)draft.setSelectionRange(Math.min(anchor,next),Math.max(anchor,next),next<anchor?'backward':'forward')
  else draft.setSelectionRange(next,next)
  scrollToFind(next,next)
  return
 }
 if((e.ctrlKey||e.metaKey)&&!e.isComposing&&['z','y'].includes(e.key.toLowerCase())){
  e.preventDefault();travel(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo')
 }
}

// Literal search in the current chapter, including unsaved edits.
const findPanel=$('findPanel'),findQuery=$('findQuery'),replaceQuery=$('replaceQuery')
let findIndex=-1,findHits=[]
function matchPositions(text,query){
 const hits=[]
 if(!query)return hits
 for(let pos=0;(pos=text.indexOf(query,pos))!==-1;pos+=query.length)hits.push(pos)
 return hits
}
function updateFind(anchor=draft.selectionStart){
 if(findPanel.hidden)return
 findHits=matchPositions(working,findQuery.value)
 const exact=findHits.indexOf(anchor)
 findIndex=exact>=0?exact:findHits.findIndex(p=>p>=anchor)
 if(findIndex<0&&findHits.length)findIndex=0
 paintFind()
}
function paintFind(){
 const n=findHits.length
 $('findCount').textContent=!findQuery.value?'検索語を入力':n?(findIndex+1)+' / '+n+' 件':'0 件'
 for(const id of ['findPrev','findNext','replaceOne','replaceAll'])$(id).disabled=!n
}
function scrollToFind(start,end){
 // Mirror the textarea's wrapping to locate the selected text without changing it.
 const style=getComputedStyle(draft),mirror=document.createElement('div')
 const vertical=style.writingMode==='vertical-rl'
 Object.assign(mirror.style,{position:'fixed',left:'-100000px',top:'0',visibility:'hidden',pointerEvents:'none',
  width:draft.clientWidth+'px',height:vertical?draft.clientHeight+'px':'auto',boxSizing:'border-box',whiteSpace:'pre-wrap',overflowWrap:'break-word',overflow:'hidden'})
 for(const key of ['writingMode','textOrientation','direction','fontFamily','fontSize','fontWeight','fontStyle','fontStretch','lineHeight','letterSpacing','wordSpacing','tabSize','paddingTop','paddingRight','paddingBottom','paddingLeft','wordBreak','lineBreak','textIndent','textAlign','overflowWrap'])mirror.style[key]=style[key]
 mirror.append(document.createTextNode(working.slice(0,start)))
 const marker=document.createElement('span');marker.textContent=working.slice(start,end)||'\u200b'
 mirror.append(marker,document.createTextNode(working.slice(end)||'\u200b'))
 document.body.append(mirror)
 const bounds=marker.getBoundingClientRect(),base=mirror.getBoundingClientRect(),top=bounds.top-base.top,bottom=bounds.bottom-base.top
 mirror.remove()
 if(vertical){
  const near=base.right-bounds.right,far=base.right-bounds.left,offset=-draft.scrollLeft
  if(near<offset||far>offset+draft.clientWidth)draft.scrollLeft=-Math.max(0,near-draft.clientWidth*.35)
 }else if(top<draft.scrollTop||bottom>draft.scrollTop+draft.clientHeight)draft.scrollTop=Math.max(0,top-draft.clientHeight*.35)
}
// Keep the mobile caret above the floating controls, without moving the controls.
let caretFrame=0
function followMobileCaret(){
 if(caretFrame)return
 caretFrame=requestAnimationFrame(()=>{
  caretFrame=0
  if(!matchMedia('(max-width:900px)').matches||doc?.kind!=='story'||document.activeElement!==draft)return
  const box=draft.getBoundingClientRect()
  if(!box.height||!box.width)return
  let safeBottom=box.bottom
  for(const el of [$('preview'),document.querySelector('#paper .writingZoom'),$('mobileBar')]){
   if(!el||!el.getClientRects().length)continue
   const r=el.getBoundingClientRect()
   if(r.top<box.bottom&&r.bottom>box.top)safeBottom=Math.min(safeBottom,r.top-8)
  }
  if(window.visualViewport)safeBottom=Math.min(safeBottom,window.visualViewport.offsetTop+window.visualViewport.height-8)
  const reserve=Math.max(20,Math.ceil(box.bottom-safeBottom))
  if(draftVertical){
   // Vertical text wraps at the bottom; horizontal scrolling alone cannot clear an overlay.
   draft.style.setProperty('--caret-bottom',reserve+'px')
  }
  const style=getComputedStyle(draft),vertical=style.writingMode==='vertical-rl'
  const mirror=document.createElement('div')
  Object.assign(mirror.style,{position:'fixed',left:'-100000px',top:'0',visibility:'hidden',pointerEvents:'none',width:draft.clientWidth+'px',height:vertical?draft.clientHeight+'px':'auto',boxSizing:'border-box',whiteSpace:'pre-wrap',overflow:'hidden'})
  for(const key of ['writingMode','textOrientation','direction','fontFamily','fontSize','fontWeight','fontStyle','fontStretch','lineHeight','letterSpacing','wordSpacing','tabSize','paddingTop','paddingRight','paddingBottom','paddingLeft','wordBreak','lineBreak','textIndent','textAlign','overflowWrap'])mirror.style[key]=style[key]
  const pos=draft.selectionDirection==='backward'?draft.selectionStart:draft.selectionEnd
  const marker=document.createElement('span');marker.textContent='\u200b'
  mirror.append(document.createTextNode(draft.value.slice(0,pos)),marker,document.createTextNode(draft.value.slice(pos)||'\u200b'))
  document.body.append(mirror)
  const r=marker.getBoundingClientRect(),base=mirror.getBoundingClientRect()
  mirror.remove()
  if(vertical){
   const near=base.right-r.right,far=base.right-r.left,offset=-draft.scrollLeft
   if(near<offset+8)draft.scrollLeft=-Math.max(0,near-8)
   else if(far>offset+draft.clientWidth-8)draft.scrollLeft=-Math.max(0,far-draft.clientWidth+8)
  }else{
   const top=r.top-base.top,bottom=r.bottom-base.top,visible=Math.max(1,safeBottom-box.top)
   if(bottom>draft.scrollTop+visible)draft.scrollTop=bottom-visible+8
   else if(top<draft.scrollTop)draft.scrollTop=Math.max(0,top-8)
  }
 })
}
for(const event of ['input','compositionupdate','compositionend','keyup','select','focus','pointerup'])draft.addEventListener(event,followMobileCaret)
document.addEventListener('selectionchange',followMobileCaret)
window.addEventListener('resize',followMobileCaret)
window.visualViewport?.addEventListener('resize',followMobileCaret)
function showFind(index,focus=false){
 if(!findHits.length)return
 findIndex=(index+findHits.length)%findHits.length
 const start=findHits[findIndex],end=start+findQuery.value.length
 if(focus)draft.focus({preventScroll:true})
 draft.setSelectionRange(start,end)
 scrollToFind(start,end)
 followEditor()
 paintFind()
}
for(const button of document.querySelectorAll('[data-act="suggest"]')){
 button.onmousedown=e=>e.preventDefault()
}
async function openSuggestions(){
 if(doc?.kind!=='story'||modal.open||saving||composing)return
 const state=snap(),[text,start,end,top,left]=state,target=doc,volume=book
 if(start===end){toast('言い換えたい部分を選択してください');return}
 closeFind();setMenu(false)
 const q=text.slice(start,end)
 dialog('言い換え')
 modal.classList.add('suggest-dialog')
 const stack=el('div','','stack')
 content.append(stack)
 stack.append(el('small','候補を探しています…'))
 const active=()=>modal.open&&content.contains(stack)
 let mod
 try{mod=await import('./suggest.js?v=2')}catch{
  if(active())stack.textContent='言い換え機能を読み込めませんでした。オンラインで再度お試しください。'
  return
 }
 let dict
 try{dict=await mod.loadWords()}catch{}
 if(!active())return
 const list=mod.suggest(text,start,end,story(volume).map(d=>d===target?text:d.text),dict)
 function show(n=10){
  stack.replaceChildren(el('b','「'+q+'」'))
  if(dict&&!dict.index)stack.append(el('small','追加の名詞辞書を取得できませんでした。'))
  if(!dict)stack.append(el('small','辞書を取得できないため、内蔵の表現のみ表示しています。'))
  if(!list.length)stack.append(el('p','候補が見つかりません。単語や短い表現を選び直してください。'))
  for(const {value,label} of list.slice(0,n)){
   const b=btn(value,()=>{
    const scroll=modal.scrollTop
    const preview=el('p','')
    preview.style.whiteSpace='pre-wrap'
    preview.append(text.slice(Math.max(0,start-60),start),el('mark',value),text.slice(end,end+60))
    stack.replaceChildren(el('small',q+' → '+value),preview,btn('この表現に置換',()=>{
     if(doc!==target||book!==volume||saving||composing||working!==text||draft.value!==text){
      modal.close();toast('原稿の状態が変わりました。もう一度選択してください');return
     }
     modal.close()
     draft.value=text.slice(0,start)+value+text.slice(end)
     draft.focus({preventScroll:true});draft.setSelectionRange(start,start+value.length)
     restoreDraftScroll(top,left);record(state)
    },'primary'),btn('候補に戻る',()=>{show(n);modal.scrollTop=scroll}))
    modal.scrollTop=0
   })
   b.style.textAlign='left'
   const tag=el('small',label);tag.style.cssText='float:right;opacity:.7'
   b.append(tag);stack.append(b)
  }
  if(list.length>n)stack.append(btn('さらに表示',()=>show(n+10)))
 }
 show()
}

function openFind(){
 if(!doc||doc.kind!=='story'||modal.open)return
 if(!$('reader').hidden)closeRead()
 setMenu(false)
 const selected=draft.value.slice(draft.selectionStart,draft.selectionEnd)
 if(findPanel.hidden&&selected&&!selected.includes('\n'))findQuery.value=selected
 findPanel.hidden=false
 for(const button of document.querySelectorAll('[data-act="find"]'))button.setAttribute('aria-expanded','true')
 updateFind()
 if(findHits.length)showFind(findIndex)
 findQuery.focus();findQuery.select()
}
function closeFind(focus=false){
 if(findPanel.hidden)return
 for(const button of document.querySelectorAll('[data-act="find"]'))button.setAttribute('aria-expanded','false')
 findPanel.hidden=true;findHits=[];findIndex=-1
 if(focus&&doc?.kind==='story')draft.focus({preventScroll:true})
}
function stepFind(step){
 if(!findHits.length)return
 showFind(findIndex+step,true)
}
function replaceFound(all=false){
 if(!doc||doc.kind!=='story'||composing||saving||findPanel.hidden)return
 const query=findQuery.value,replacement=replaceQuery.value
 const hits=matchPositions(working,query)
 if(!hits.length){updateFind();return}
 if(query===replacement){toast('検索語と置換後の文字が同じです');return}
 const state=snap()
 if(all){
  // Split/join is literal; '$&' and '$1' must not expand.
  draft.value=working.split(query).join(replacement)
  draft.setSelectionRange(Math.min(state[1],draft.value.length),Math.min(state[1],draft.value.length))
  restoreDraftScroll(state[3],state[4]);record(state);updateFind()
  toast(hits.length+' 件を置換しました')
 }else{
  const previous=findHits[findIndex],start=hits.includes(previous)?previous:hits.find(p=>p>=draft.selectionStart)??hits[0]
  draft.value=working.slice(0,start)+replacement+working.slice(start+query.length)
  const end=start+replacement.length
  draft.setSelectionRange(end,end);restoreDraftScroll(state[3],state[4])
  record(state);updateFind(end)
  if(findHits.length)showFind(findIndex,true)
  else draft.focus({preventScroll:true})
  toast('1 件を置換しました')
 }
}
findQuery.oninput=()=>{updateFind();if(findHits.length)showFind(findIndex)}
findQuery.onkeydown=e=>{
 if(e.isComposing)return
 if(e.key==='Enter'){e.preventDefault();stepFind(e.shiftKey?-1:1)}
}
replaceQuery.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();replaceFound()}}

async function copy(text){
 try{await navigator.clipboard.writeText(text);toast('コピーしました');return true}
 catch{dialog('手動でコピー','<textarea rows="9" readonly></textarea>');const t=content.firstChild;t.value=text;t.select();return false}
}
function options(){
 dialog('変換設定');content.append($('settings').content.cloneNode(true))
 for(const item of optionBar.querySelectorAll('label'))content.firstChild.insertBefore(item.cloneNode(true),content.firstChild.lastElementChild)
 for(const cb of content.querySelectorAll('input[data-opt]')){
  const key=cb.dataset.opt;cb.checked=book.opts[key]
  cb.onchange=()=>{if(cb.checked&&['dropPeriod','addPeriod'].includes(key))content.querySelector('[data-opt='+(key==='dropPeriod'?'addPeriod':'dropPeriod')+']').checked=false}
 }
 typingSound.add()
}
function readerOptions(){
 const opts=getPreviewOptions()
 if(!opts)return
 dialog('一冊プレビューの変換設定','<div class="reader-option-list"></div>')
 const list=content.firstChild
 for(const source of optionBar.querySelectorAll('label')){
  const label=source.cloneNode(true),input=label.querySelector('input')
  const key=input.dataset.opt
  label.classList.add('reader-option')
  input.setAttribute('role','switch')
  input.checked=!!opts[key]
  input.onchange=()=>{
   const next=setPreviewOption(key,input.checked)
   if(!next)return
   for(const cb of list.querySelectorAll('input'))cb.checked=!!next[cb.dataset.opt]
  }
  list.append(label)
 }
 content.append(el('small','プレビュー表示のみに反映します。原文や変換エディタの設定は変更しません。','reader-options-note'))
 content.append(btn('閉じる',()=>modal.close(),'primary reader-options-close'))
}
function saveSettings(){
 for(const cb of content.querySelectorAll('input[data-opt]'))book.opts[cb.dataset.opt]=cb.checked
 save();updateBar();modal.close()
}

function fresh(raw){
 if(typeof raw.name!=='string'||!Array.isArray(raw.docs)||!story(raw).length||
 raw.docs.some(d=>typeof d.name!=='string'||typeof d.text!=='string'||!Object.hasOwn(kinds,d.kind)))throw Error('本の形式が違います')
 const b=makeBook(raw.name)
 if(Array.isArray(raw.writing))b.writing=raw.writing.slice()
 if(raw.pinned===true)b.pinned=true
 if(raw.defaultGoal)b.defaultGoal=defaultGoal(raw)
 if(plannedCount(raw))b.plannedChapters=raw.plannedChapters
 if(validInk(raw.cover))b.cover=raw.cover
 b.docs=raw.docs.map(d=>({...makeDoc(d.name,d.kind,d.text),...chapterFields(d)}))
 if(raw.trashed===true)b.trashed=true
 const i=raw.docs.findIndex(d=>d.id===raw.mark?.id)
 if(i>=0)b.mark={...raw.mark,id:b.docs[i].id}
 b.opts={...defaults,...raw.opts};b.dict=raw.dict||{}
 if(Array.isArray(raw.dictionaryEntries))b.dictionaryEntries=dictionaryEntries(raw)
 b.project=raw.project||'';b.prompt=raw.prompt||b.prompt
 return b
}
function report(e){toast(e.message||String(e))}
let driveState='',driveCheckRequested=false,driveChecking=false
const declinedDrive=new Map(),driveAligned=new Map(),drivePending=new Map()
// Compare manuscript content rather than serialization order or sync-only metadata.
function canonicalContent(value){
 if(Array.isArray(value))return value.map(canonicalContent)
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonicalContent(value[k])]))
 return value
}
function chapterFields(d){
 const fields={}
 if(d.kind==='story'){
  if(Number.isSafeInteger(d.goal)&&d.goal>0)fields.goal=d.goal
  if(d.done===true)fields.done=true
  if(Number.isSafeInteger(d.passes)&&d.passes>0)fields.passes=d.passes
 }
 return fields
}
function bookContent(b){
 // Only visible book content: IDs, conversion settings, dictionaries, prompts,
 // timestamps, journal records, receipts and reading positions are not edits to the manuscript.
 // The sidebar groups documents by kind, so compare order within each group.
 const docs=['story','ref','memo','plot'].map(kind=>b.docs.filter(d=>d.kind===kind).map(d=>({
  ...chapterFields(d),name:d.name,text:d.text.replace(/\r\n?/g,'\n')
 })))
 return JSON.stringify({name:b.name,cover:b.cover,pinned:b.pinned===true||undefined,defaultGoal:defaultGoal(b),plannedChapters:plannedCount(b)??undefined,docs,trashed:!!b.trashed})
}
// A successful comparison or upload establishes the last known Drive content.
function driveAlignedWith(b){return driveAligned.get(b.id)===bookContent(b)}
function driveBookState(b){
 if(navigator.onLine===false)return driveAlignedWith(b)?'Drive同期済（オフライン）':'Drive未同期（オフライン）'
 if(!drive.driveReady())return 'Drive未接続'
 if(driveAlignedWith(b))return 'Drive同期済'
 if(driveChecking||driveCheckRequested&&driveSafe())return 'Drive同期中'
 return 'Drive未同期'
}
function queueDriveSave(b){
 if(!drive.clientID())return
 drivePending.set(b.id,b.rev)
 requestDriveCheck()
}
function canAutoUpload(local,remote){
 // A deliberate save may update its known predecessor, never an unrelated divergent copy.
 if(!remote)return true
 if(compare(local,remote)==='local'&&remote.at<local.at)return true
 if(drivePending.get(local.id)!==local.rev)return false
 return !remote||remote.at<local.at&&(
  driveAligned.get(local.id)===bookContent(remote)||compare(local,remote)==='local'
 )
}
function snapshotSignature(b){
 return JSON.stringify(canonicalContent(b))
}
function driveDecision(local,remote){
 if(!local)return 'download'
 if(!remote)return 'create'
 if(bookContent(local)===bookContent(remote))return 'same'
 return remote.at>local.at?'download':'confirm'
}
function driveSafe(){
 return startupComplete&&firebaseState!=='接続中'&&navigator.onLine!==false&&drive.driveReady()&&!document.hidden&&!modal.open&&!$('journal').open&&!dirty()&&!composing&&!saving&&!pending&&!failures.size
}
function kickDriveCheck(){
 if(driveCheckRequested&&!driveChecking)queueMicrotask(checkDriveBooks)
}
function requestDriveCheck(){
 driveCheckRequested=true;kickDriveCheck();syncState()
}
function driveSnapshot(remote,local){
 const b=structuredClone(remote)
 if(!local)return b
 // Preserve independent reading progress and journal/receipt data while choosing the newer manuscript.
 const clock={...local.clock}
 for(const [k,v] of Object.entries(b.clock||{}))clock[k]=Math.max(clock[k]||0,v)
 clock[device]=(clock[device]||0)+1
 b.clock=clock;b.rev=uid()
 if((local.markAt||0)>(b.markAt||0)&&b.docs.some(d=>d.id===local.mark?.id)){
  b.mark=local.mark;b.markAt=local.markAt
 }
 const writing=new Map()
 for(const entry of [...(Array.isArray(local.writing)?local.writing:[]),...(Array.isArray(b.writing)?b.writing:[])])
  if(Array.isArray(entry)&&typeof entry[0]==='string')writing.set(entry[0],entry)
 if(writing.size)b.writing=[...writing.values()]
 const receipts=[...(Array.isArray(local.chatgptReceived)?local.chatgptReceived:[]),...(Array.isArray(b.chatgptReceived)?b.chatgptReceived:[])]
 if(receipts.length)b.chatgptReceived=[...new Set(receipts)]
 return b
}
async function checkDriveBooks(){
 if(refreshReading||!driveCheckRequested||driveChecking||!driveSafe())return
 driveCheckRequested=false;driveChecking=true;syncState()
 try{
  const groups=await drive.snapshots()
  if(!driveSafe()){driveCheckRequested=true;return}
  const snapshots=new Map(),shareCandidates=new Map()
  for(const [id,items] of groups){
   if(items.some(item=>!valid(item.data)))throw Error('Driveの本の形式を確認できません')
   const sorted=[...items].sort((a,b)=>b.data.at-a.data.at||Number(b.file.space==='drive')-Number(a.file.space==='drive')||String(a.file.id).localeCompare(String(b.file.id)))
   const latest=sorted[0]
   if(sorted.some(item=>item.data.at===latest.data.at&&bookContent(item.data)!==bookContent(latest.data)))
    throw Error('Driveに同じ更新日時の異なる保存データがあるため、比較を中止しました')
   snapshots.set(id,{...latest,visible:sorted.find(item=>item.file.space==='drive')?.file,files:items.map(item=>item.file)})
  }
  // Read newer Drive snapshots first; no confirmation for identical content.
  for(const [id,item] of snapshots){
   if(!driveSafe()){driveCheckRequested=true;return}
   const local=books.find(b=>b.id===id)
   const decision=driveDecision(local,item.data)
   if(decision==='download'){
    await receive(driveSnapshot(item.data,local),true)
    if(failures.has(id))throw Error('Driveのデータを端末に保存できませんでした')
    if(item.file.space==='drive'){shareCandidates.set(id,{snapshot:item.data,fileID:item.file.id});drivePending.delete(id)}
    driveAligned.delete(id)
   }else if(decision==='same'){
    if(item.file.space==='drive'){shareCandidates.set(id,{snapshot:item.data,fileID:item.file.id});drivePending.delete(id)}
    driveAligned.delete(id)
   }else if(driveAligned.get(id)!==bookContent(item.data))driveAligned.delete(id)
  }
  for(const local of [...books]){
   if(!driveSafe()){driveCheckRequested=true;return}
   const item=snapshots.get(local.id),remote=item?.data
   const decision=driveDecision(local,remote)
   const migrate=decision==='same'&&item.file.space!=='drive'
   if(decision!=='confirm'&&decision!=='create'&&!migrate)continue
   if(!remote)driveAligned.delete(local.id)
   const localContent=bookContent(local),remoteContent=remote?bookContent(remote):null
   // Do not ask again merely because revision IDs or Drive file versions changed.
   const declined=declinedDrive.get(local.id)
   const automatic=migrate||canAutoUpload(local,remote)
   if(!automatic&&declined?.local===localContent&&declined?.remote===remoteContent)continue
   const localTime=new Date(local.at).toLocaleString('ja-JP')
   const remoteTime=remote?new Date(remote.at).toLocaleString('ja-JP'):'Driveに保存データなし'
   const message='「'+local.name+'」\n端末：'+localTime+'\nDrive：'+remoteTime+'\n\n'+(remote?'クラウドデータに上書きしますか？':'クラウドに保存しますか？')
   if(!automatic&&!confirm(message)){declinedDrive.set(local.id,{local:localContent,remote:remoteContent});drivePending.delete(local.id);continue}
   if(!driveSafe()||!books.includes(local)){driveCheckRequested=true;return}
   const snapshot=structuredClone(migrate&&remote.at>local.at?remote:local),signature=snapshotSignature(local)
   const file=await drive.writeSnapshot(snapshot,item,()=>{
    const current=books.find(b=>b.id===snapshot.id)
    return driveSafe()&&!!current&&snapshotSignature(current)===signature
   })
   if(!file?.id)throw Error('Driveの保存先を確認できません')
   shareCandidates.set(snapshot.id,{snapshot,fileID:file.id})
   driveAligned.delete(snapshot.id)
   if(drivePending.get(snapshot.id)===local.rev)drivePending.delete(snapshot.id)
   declinedDrive.delete(local.id)
  }
  // The Drive status is complete only after the corresponding plain-text
  // copies of the accepted, saved snapshot have also been verified.
  for(const [id,{snapshot,fileID}] of shareCandidates){
   // Once the canonical Drive snapshot has been accepted, its text copies
   // can finish even if the user opens the reader or begins the next edit.
   // A subsequent save requests a new pass; the saved snapshot is immutable.
   if(!snapshot.trashed)await drive.syncTextCopies(snapshot,fileID)
   driveAligned.set(id,bookContent(snapshot))
  }
  driveState='Drive接続済み・比較完了'
  if($('driveStatus'))$('driveStatus').textContent=driveState
 }catch(e){
  if(e.code==='DRIVE_SHARE_STALE'){
   // Another device saved a new canonical version. Recompare rather than
   // displaying an error or overwriting its text copies with the older one.
   driveCheckRequested=true
   driveState='Drive接続済み・再比較待ち'
  }else{
   driveState='Driveの比較・保存に失敗しました'
   report(e)
  }
  if($('driveStatus'))$('driveStatus').textContent=driveState
 }finally{driveChecking=false;syncState();if(driveCheckRequested&&driveSafe())kickDriveCheck()}
}
function driveStatus(value,error){
 driveState=value
 if(value==='Drive接続済み')requestDriveCheck()
 else if(!drive.driveReady())driveAligned.clear()
 if(error)toast(error)
 else if(value&&!drive.driveReady())toast(value)
 syncState()
 const line=$('driveStatus')
 if(line)line.textContent=value||'端末に保存'
}
let firebaseState='',manualSyncRequested=false
// A deliberate refresh also checks cloud copies when the local revision is marked sent.
let refreshing=false,refreshReading=false,refreshNotice
async function refreshCloud(){
 if(refreshing||!book)return
 if(composing||saving)return toast('入力の確定・保存後にもう一度押してください')
 if(navigator.onLine===false)return toast('オフラインです。接続後にもう一度同期してください')
 const current=book,button=$('refreshCloud'),line=$('refreshResult')
 const info=text=>{line.textContent=text;line.hidden=false}
 clearTimeout(refreshNotice)
 refreshing=true;refreshReading=true
 button.disabled=true;button.setAttribute('aria-busy','true')
 info(dirty()?'端末に保存中…':'同期先を確認中…')
 let fbError=false
 try{
  if(dirty()&&!await manualSave())return info('端末に保存できなかったため同期を中止しました')
  if(failures.size)return info('端末の保存エラーを確認してください')
  if(!drive.driveReady()&&drive.autoEnabled()){
   info('Google Driveに再接続中…')
   try{await drive.prepare();await drive.login(drive.clientID(),info)}
   catch{info('Google Driveの再接続が必要です')}
  }
  if(!fb.account()&&!drive.driveReady()){
   info('Firebase・Google Drive 未接続')
   configDialog()
   return
  }
  info('Firebase・Google Drive 同期中…')
  if(fb.connected()){
   try{await fb.refresh()}catch{fbError=true}
  }else if(fb.retryable())fb.retry()
  refreshReading=false
  if(drive.driveReady()){
   declinedDrive.delete(current.id)
   requestDriveCheck()
  }
  const until=Date.now()+30000
  while(Date.now()<until&&(pending||fb.busy()||driveChecking||
    (driveCheckRequested&&driveSafe())||firebaseState==='接続中')){
   await new Promise(resolve=>setTimeout(resolve,120))
  }
  const f=fbError||firebaseState.startsWith('同期失敗')?'失敗':!fb.account()?'未接続':
   !fb.connected()?firebaseState||'接続待ち':fb.busy()?'同期中':books.every(fb.saved)?'同期済み':'未同期'
  const d=!drive.driveReady()?'未接続':driveChecking?'同期中':driveCheckRequested?'同期待ち':
   driveState.includes('失敗')?'失敗':books.every(driveAlignedWith)?'同期済み':'未同期'
  const result='Firebase '+f+' ／ Drive '+d+(dirty()?'（未保存の変更あり）':'')
  info(result)
  if(!modal.open)toast(result)
 }catch(e){info('同期を完了できませんでした');report(e)}
 finally{
  refreshReading=false;kickDriveCheck()
  refreshNotice=setTimeout(()=>{line.hidden=true},6000)
  refreshing=false;button.disabled=false;button.setAttribute('aria-busy','false')
  if(book!==current)line.hidden=true
 }
}
function syncNow(){
 if(saving||pending||failures.size)return toast('保存状態を確認してから同期してください')
 const fbRetry=fb.retryable()&&!fb.busy()&&!manualSyncRequested&&(!books.every(fb.saved)||firebaseState.startsWith('同期失敗'))
 const driveRetry=drive.driveReady()&&driveSafe()&&!driveChecking&&books.some(b=>!driveAlignedWith(b))
 if(driveRetry){declinedDrive.clear();requestDriveCheck()}
 if(fbRetry){
  manualSyncRequested=true
  toast(dirty()?'保存済みの原稿を同期します（未保存の変更は含みません）':'Firebase同期を開始しました')
  try{updateSyncButton();fb.retry()}catch(e){manualSyncRequested=false;updateSyncButton();report(e)}
 }else if(driveRetry)toast('Driveと保存済みデータを比較します')
 else toast('同期済み、または接続待ちです')
}
function firebaseStatus(s){
 const previous=firebaseState
 firebaseState=s
 if(manualSyncRequested&&(s==='同期済み'||s==='オフライン'||s==='未接続'||s==='同期待ち'||s.startsWith('同期失敗')||s==='同期データを読み込めません')){
  manualSyncRequested=false
  toast(s==='同期済み'?'Firebase同期済み':s)
 }else if(s.startsWith('同期失敗')&&!previous.startsWith('同期失敗')){
  toast('Firebase同期に失敗しました。保存・同期の状態を確認してください')
 }
 syncState();kickDriveCheck()
 if($('fbState'))$('fbState').textContent=s
 if(modal.open&&$('caption').textContent==='同期設定'&&!!$('fbLogout')!==!!fb.account())configDialog()
}
function configDialog(){
 dialog('同期設定','<div class="stack"><b>Firebase で本棚を同期</b><small id="fbState" role="status"></small></div>')
 const panel=content.firstChild,state=$('fbState')
 state.textContent=firebaseState||'端末に保存中'
 if(fb.account()){
  const logout=btn('ログアウト',()=>fb.logout().catch(report));logout.id='fbLogout'
  panel.append(el('small',fb.account()),btn('今すぐ同期',fb.sync,'primary'),logout)
 }else{
  if(fb.settings()){
   const form=el('form','','stack'),email=el('input'),pass=el('input')
   email.type='email';email.placeholder='メールアドレス';email.autocomplete='username'
   pass.type='password';pass.placeholder='パスワード';pass.autocomplete='current-password'
   email.required=pass.required=true
   form.append(email,pass,el('button','ログイン','primary'))
   form.onsubmit=async e=>{
    e.preventDefault()
    try{await fb.login(email.value.trim(),pass.value);pass.value=''}
    catch(err){state.textContent=err.code||err.message}
   }
   panel.append(form)
  }
  const details=el('details'),input=el('textarea')
  details.open=!fb.settings();input.placeholder='firebaseConfig';input.rows=6;input.value=fb.settings()
  details.append(el('summary','Firebase の接続設定'),input,btn('設定を保存して再起動',()=>{
   if(dirty()||pending||failures.size){state.textContent='先に原稿を保存してください';return}
   try{fb.configure(input.value);location.reload()}catch{state.textContent='firebaseConfig と databaseURL を確認してください'}
  }))
  panel.append(details)
 }
 const help=el('a','Firebase の初期設定手順');help.href='bunko-editor/setup.html';help.target='_blank';help.rel='noopener'
 panel.append(help,el('small','ログアウト後も端末内の原稿は残ります。'),btn('Google Drive同期・ChatGPT連携',driveDialog),btn('端末同士で直接同期する',peerDialog))
}

function driveDialog(){
 dialog('Google Drive','<div class="stack"></div>')
 const panel=content.firstChild
 const state=el('small',driveState||(drive.clientID()?'Driveに再接続してください':'端末に保存中'))
 state.id='driveStatus';state.setAttribute('role','status')
 panel.append(el('b','Drive同期・ChatGPT連携'),state)
 if(drive.driveReady()){
  panel.append(btn('Driveと端末を比較',()=>{modal.close();requestDriveCheck()},'primary'),btn('Driveとの接続を切る',()=>{drive.disconnect();driveDialog()}))
 }else{
  if(drive.autoEnabled())panel.append(btn('自動再接続を停止',()=>{drive.disconnect();driveDialog()}))
  const input=el('input')
  input.placeholder='OAuth クライアントID';input.value=drive.clientID()
  const prepare=btn('Googleログインを準備',async()=>{
   prepare.disabled=true;state.textContent='Googleログインを読み込み中…'
   try{
    await drive.prepare()
    state.textContent='準備ができました。ログインボタンを押してください。'
    const login=btn('Googleでログインして接続',async()=>{
     login.disabled=true;login.textContent='Googleの応答を待っています…'
     state.textContent='認証画面を開いています…'
     const hint=setTimeout(()=>{state.textContent='認証画面が出ない場合は「このタブでログイン」を利用できます。'},5000)
     try{
      await drive.login(input.value.trim(),text=>{clearTimeout(hint);state.textContent=text})
      if(state.isConnected)driveDialog()
     }catch(e){state.textContent=e.message;login.disabled=false;login.textContent='Googleでログインして接続'}
     finally{clearTimeout(hint)}
    },'primary')
    prepare.replaceWith(login)
   }catch(e){state.textContent=e.message;prepare.disabled=false}
  },'primary')
  const form=el('div','','stack')
  input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false
  const submit=el('a','Googleでログインして接続','googleConnect')
  submit.target='_self'
  const feedback=el('strong','')
  feedback.setAttribute('role','alert')
  function updateLink(){
   submit.removeAttribute('href')
   try{
    submit.href=drive.authURL(input.value.trim())
    feedback.textContent='接続先を準備しました'
   }catch(err){feedback.textContent=err.message}
  }
  input.oninput=updateLink
  input.onchange=updateLink
  if(input.value)updateLink()
  submit.onclick=e=>{
   updateLink()
   if(dirty()){e.preventDefault();feedback.textContent='先に編集中の内容を保存してください。';return}
   if(pending||failures.size){e.preventDefault();feedback.textContent='端末に保存中、または保存に失敗しています。保存状態を確認してください。';return}
   if(!submit.hasAttribute('href')){e.preventDefault();input.focus();return}
   feedback.textContent='Googleの認証ページに移動中…'
   setTimeout(()=>{feedback.textContent='移動しない場合は「別ウィンドウで認証」をお試しください。'},5000)
  }
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)submit.click()}
  form.append(input,feedback,submit)
  const other=el('details')
  other.append(el('summary','別ウィンドウで認証'),prepare)
  panel.append(el('small','同じタブで接続します。Googleの承認済みリダイレクトURIに以下を登録してください。'),el('code',location.origin+location.pathname),form,other)
 }
 const help=el('a','Driveの初期設定・使い方')
 help.href='bunko-editor/setup.html';help.target='_blank';help.rel='noopener'
 panel.append(help,el('hr'),btn('端末同士で直接同期する',peerDialog))
}
let codeOut='',pairStage='',checkCode=''
function peerDialog(){
 dialog('端末間の同期','<div class="stack"></div>')
 const panel=content.firstChild
 const info=t=>panel.append(el('small',t))
 function run(label,fn){
  const button=btn(label,async()=>{
   button.disabled=true
   try{await fn()}catch(e){button.disabled=false;panel.append(el('p',e.message))}
  },'primary')
  panel.append(button)
 }
 function input(hint){
  const t=el('textarea');t.rows=3;t.placeholder=hint;t.spellcheck=false
  panel.append(t)
  const f=el('input');f.type='file';f.accept='.txt'
  f.onchange=async()=>{if(f.files[0])t.value=await f.files[0].text()}
  info('コードをファイルで受け取った場合');panel.append(f)
  return t
 }
 if(cloud.connected()){
  info('接続中です。本棚と読書位置の変更を相互に反映します。')
  run('今すぐ同期',()=>{books.forEach(cloud.flush);modal.close()})
 }else if(pairStage==='verify'){
  info('両方の端末に同じ確認番号が表示されている場合だけ、両方で同期を開始してください。作品・資料・メモ・読書位置を含む本棚全体が相手に渡ります。')
  panel.append(el('h2',checkCode))
  run('番号が一致・本棚を同期する',()=>{pairStage='waiting';peerDialog();cloud.approve()})
 }else if(pairStage==='waiting'){
  info('相手の端末での確認を待っています。')
 }else if(pairStage==='connecting'){
  info('直接接続中です。接続できない場合は両端末を同じWi-Fiにつなぎ、コードを作り直してください。')
 }else if(codeOut){
  const first=pairStage==='offer',name=first?'招待コード':'返信コード'
  info(name+'をもう一方の端末に渡してください。このページは開いたままにします。')
  const out=el('textarea');out.rows=3;out.readOnly=true;out.value=codeOut;out.onclick=()=>out.select();panel.append(out)
  run(name+'をコピー',async()=>{await navigator.clipboard.writeText(codeOut);out.select()})
  panel.append(btn(name+'をファイルに保存',()=>download(name+'.txt',codeOut,'text/plain')))
  if(first){
   const t=input('相手の返信コードを貼り付け')
   run('返信を読み込んで接続',async()=>{await cloud.complete(t.value);if(pairStage==='offer'){pairStage='connecting';peerDialog()}})
  }else info('招待した端末に返信コードを入力すると、確認番号が表示されます。')
 }else{
  info('同じWi-Fiなど、直接通信できる環境で両方の端末を開きます。接続コードは自分の端末間だけで交換してください。')
  run('この端末から招待する',async()=>{codeOut=await cloud.invite();pairStage='offer';peerDialog()})
  const t=input('招待された場合は、招待コードを貼り付け')
  run('招待を受けて返信コードを作る',async()=>{codeOut=await cloud.answer(t.value);pairStage='answer';peerDialog()})
 }
 if(pairStage||cloud.connected())panel.append(btn('切断・やり直し',()=>{cloud.stop();peerDialog()}))
 const help=el('a','使い方と接続条件');help.href='bunko-editor/setup.html';help.target='_blank';help.rel='noopener';panel.append(help)
}
function projectURL(){
 if(!book.project)return 'https://chatgpt.com/'
 const u=new URL(book.project)
 if(u.origin!=='https://chatgpt.com')throw Error('ChatGPTのURLを指定してください')
 return u.href
}
function configureProject(){
 dialog('ChatGPT 連携','<div class="stack"><label>プロジェクトのURL<input id="project" type="url" placeholder="https://chatgpt.com/…"></label><label>依頼文<textarea id="request" rows="5"></textarea></label><button class="primary" data-act="projectSave">保存</button></div>')
 $('project').value=book.project;$('request').value=book.prompt
}
function handoff(text){
 dialog('ChatGPT に送る','<div class="stack"><p>依頼文をコピーして、開いたチャットに貼り付けてください。</p><textarea readonly rows="6"></textarea></div>')
 content.querySelector('textarea').value=text
 content.firstChild.append(btn('コピーしてChatGPTを開く',()=>{
  const url=projectURL()
  modal.close()
  const sent=copy(text)
  const popup=window.open('about:blank','_blank')
  if(popup)popup.opener=null
  sent.then(ok=>{
   if(!ok){popup?.close();return}
   if(popup)popup.location.replace(url)
   else{
    dialog('コピーしました','<a target="_blank" rel="noopener noreferrer">ChatGPT を開く</a>')
    content.firstChild.href=url
   }
  })
 },'primary'))
}
let receivingChatgpt=false
async function chatgptInboxSetup(b){
 try{
  const id=await drive.chatgptInbox(b)
  if(book!==b)return
  const url='https://docs.google.com/document/d/'+id+'/edit'
  const guide=[
   '「'+b.name+'」の文庫本エディタへの送信先：'+url,
   '資料・メモ・プロットを送るよう依頼された場合は、Google Drive連携でこのGoogleドキュメントの末尾に追記してください。既存の行は消さず、各資料を1行のJSONとして追加します。',
   '形式：{"v":1,"id":"新規UUID","kind":"plot","name":"資料名","text":"Markdown本文"}',
   'id は送信ごとに新しいUUID、kind は資料=ref、メモ=memo、プロット=plot。text にはMarkdownの全文を入れ、改行はJSONのエスケープ（\\n）にしてください。図は基本的なMermaidの flowchart TD と A[項目] --> B[項目] の記法を使用できます。JSONの外にコードフェンスや説明を付けず、必ず新しい行として追記してください。',
   '送信後、エディタの「ChatGPTから受信」で取り込めます。'
  ].join('\n')
  dialog('ChatGPTの受信先','<div class="stack"><p>この作品専用の受信箱です。ChatGPT側でGoogle Driveを接続し、以下の送信先と使い方を登録してください。</p><a target="_blank" rel="noopener noreferrer">Googleドキュメントの受信箱を開く</a><textarea readonly rows="9" aria-label="ChatGPTへの連携設定"></textarea></div>')
  content.querySelector('a').href=url
  content.querySelector('textarea').value=guide
  content.firstChild.append(btn('送信先と使い方をコピー',()=>copy(guide)),btn('コピーしてChatGPTを開く',()=>handoff(guide),'primary'))
 }catch(e){report(e)}
}
async function receiveChatgpt(b){
 if(receivingChatgpt)return toast('受信中です')
 if(pending||saving||failures.has(b.id))return toast('保存状態を確認してから受信してください')
 receivingChatgpt=true
 try{
  toast('ChatGPTから受信中…')
  const {items,invalid}=await drive.readChatgptInbox(b)
  if(book!==b||!books.includes(b)||b.trashed)return toast('作品が切り替わりました。もう一度受信してください')
  const known=new Set([...(Array.isArray(b.chatgptReceived)?b.chatgptReceived:[]),...b.docs.map(d=>d.id)])
  const added=items.filter(x=>!known.has(x.id))
  const warning=invalid?'（形式不明 '+invalid+' 件）':''
  if(!added.length)return toast('新しい資料はありません'+warning)
  const oldReceipts=b.chatgptReceived
  b.docs.push(...added)
  b.chatgptReceived=[...new Set([...(Array.isArray(oldReceipts)?oldReceipts:[]),...added.map(d=>d.id)])]
  await save(b)
  if(failures.has(b.id)){
   b.docs=b.docs.filter(d=>!added.includes(d))
   if(oldReceipts===undefined)delete b.chatgptReceived
   else b.chatgptReceived=oldReceipts
   return
  }
  if(book===b){
   const material=added.find(d=>d.kind==='plot')||added[0]
   if(material&&!dirty()&&!saving&&!composing)select(material)
   else lists()
  }
  toast(added.length+' 件を取り込みました'+warning)
 }catch(e){report(e)}finally{receivingChatgpt=false}
}
async function showShareLinks(b){
 if(!drive.driveReady()){
  if(!drive.clientID()){driveDialog();return}
  if(dirty()||saving||pending||failures.size){toast('再接続する前に原稿を保存してください');return}
  sessionStorage.setItem('bunko:share-after-login',b.id)
  drive.redirectLogin(drive.clientID());return
 }
 requestDriveCheck()
 try{
  const links=await drive.syncLinks(b)
  if(book!==b)return
  dialog('ChatGPT共有リンク','<div class="stack"></div>')
  const panel=content.firstChild
  if(links.folderURL){
   panel.append(el('p',links.ready?'作品フォルダのリンクをChatGPTに追加してください。':'共有ファイルを更新待ちです。リンクは同じまま使用できます。'))
   const field=el('input');field.readOnly=true;field.value=links.folderURL
   field.setAttribute('aria-label','作品フォルダの共有リンク')
   panel.append(field,btn('共有リンクをコピー',()=>copy(links.folderURL),'primary'))
  }else panel.append(el('p','作品フォルダを準備中です。同期完了後に共有リンクを開いてください。'))
 }catch(e){report(e)}
}
function sendDialog(){
 const b=book,d=viewDoc(doc)
 const actions=[['本文と依頼文をコピーして開く',()=>handoff(b.prompt+'\n\n'+d.name+'\n'+d.text)],['ChatGPTの回答を貼り付けて保存',importText],['プロジェクトURL・依頼文を設定',configureProject]]
 if(!drive.driveReady())actions.push(['Driveに接続',driveDialog])
 else{
  actions.unshift(['ChatGPTから受信',()=>receiveChatgpt(b)],['ChatGPTの受信先を設定・表示',()=>chatgptInboxSetup(b)])
  actions.unshift(['Driveに新規保存・上書きして感想を依頼',async()=>{
   try{toast('Driveに保存中…');const file=await drive.send(b,d)
    if(book===b)handoff('Google Driveの「'+d.name+'」 https://drive.google.com/file/d/'+file.id+'/view\n'+b.prompt)
   }catch(e){report(e)}
  }])
  for(const kind of ['ref','memo','plot'])actions.push([kinds[kind]+'をDriveから受信',async()=>{
   try{
    const text=await drive.inbox(b,kind)
    if(!text)return toast(kinds[kind]+'受信.md は空です。ChatGPTから書き込めます')
    const d=makeDoc(kinds[kind]+' '+new Date().toLocaleString('ja-JP'),kind,text)
    b.docs.push(d);save(b);if(book===b)select(d)
   }catch(e){report(e)}
  }])
 }

 actions.unshift(['ChatGPT共有リンクを表示',()=>showShareLinks(b)])
 choices('ChatGPT 連携',actions)
}
const actions={
 journal:()=>journal(books),
 new:()=>ask('新しい本のタイトル','',name=>{const b=makeBook(name);books.push(b);save(b);enter(b)}),
 save:manualSave,home:shelf,cancel:()=>modal.close(),cloud:configDialog,syncNow,refreshCloud,draftMode:toggleDraftMode,
 suggest:openSuggestions,find:openFind,findClose:()=>closeFind(true),findPrev:()=>stepFind(-1),findNext:()=>stepFind(1),replaceOne:()=>replaceFound(),replaceAll:()=>replaceFound(true),
 code:()=>{if(doc&&doc.kind!=='story')setCode(!$('workspace').classList.contains('code-open'))},
 menu:()=>setMenu(!desk.classList.contains('open')),
 renameBook:()=>ask('書名を変更',book.name,name=>{book.name=name;save();lists()}),
 manage:()=>manage(doc),undo:()=>travel('undo'),redo:()=>travel('redo'),
 copy:()=>copy(working),copyOutput:()=>{triggerConvert();if(plain)copy(plain)},copyBook:()=>copy(story(book).map(d=>d.name+'\n'+viewDoc(d).text).join('\n\n')),
 format:()=>{
  const state=snap(),text=convert(working,book.opts)
  if(text===working)return toast('変換する箇所はありません')
  draft.value=text;restoreDraftScroll(state[3],state[4]);record(state);triggerConvert();toast('一話分を変換しました')
 },
 options,saveSettings,readerOptions,send:sendDialog,
 projectSave:()=>{
  const old=book.project;book.project=$('project').value.trim()
  try{projectURL()}catch{book.project=old;return alert('https://chatgpt.com/ で始まるURLを指定してください')}
  book.prompt=$('request').value;save();modal.close()
 },
 more:()=>choices('メニュー',[...(doc.kind==='story'?[['検索・置換',openFind]]:[]),['話・資料の操作',actions.manage],['辞書',openDictionary],['変換設定',options],['一冊まとめてプレビュー',actions.whole],['一冊コピー',actions.copyBook],['資料を読み込む',actions.import],['本を書き出す',actions.backup],['同期設定',configDialog]]),
 whole:()=>{setMenu(false);read(viewBook(),null,(_,point)=>mark(book,dirty()&&point?.id===doc.id?{...point,context:''}:point))},preview:()=>{if(doc.kind==='story')read(book,{...doc,text:convert(working,book.opts)},mark);else setCode(false)},closeRead,
 import:()=>$('files').click(),restore:()=>$('backupFile').click(),
 backup:()=>download(book.name+'.bunko.json',JSON.stringify(viewBook()))
}
document.addEventListener('keydown',e=>{
 if($('journal').open)return
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='f'&&doc?.kind==='story'&&!modal.open&&!e.isComposing){
  e.preventDefault();openFind();return
 }
 if(e.key==='Escape'&&!modal.open&&!findPanel.hidden&&!e.isComposing){
  e.preventDefault();closeFind(true);return
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&doc&&!modal.open){
  e.preventDefault();if(!e.isComposing)manualSave();return
 }
 if(e.key==='Escape'&&!modal.open&&desk.classList.contains('open')){
  setMenu(false);$('menuToggle').focus()
 }
})
document.addEventListener('click',e=>{
 const key=e.target.closest('[data-act]')?.dataset.act
 if(!key)return
 if(actions[key])actions[key]();else adjust(key)
})
$('files').onchange=async e=>{
 const b=book,docs=[]
 try{
  for(const file of Array.from(e.target.files)){
   const kind=/\.mmd$/i.test(file.name)?'plot':'ref'
   docs.push(makeDoc(file.name.replace(/\.[^.]+$/,''),kind,(await file.text()).replace(/\r\n?/g,'\n')))
  }
  if(docs.length){b.docs.push(...docs);save(b);if(book===b)select(docs[0])}
 }catch{toast('資料を読み込めませんでした')}finally{e.target.value=''}
}
$('backupFile').onchange=async e=>{
 try{
  const b=fresh(JSON.parse(await e.target.files[0].text()))
  delete b.trashed
  if(b.mark){b.markAt=Math.max(Date.now(),(b.markAt||0)+1)}
  books.push(b);save(b);enter(b)
 }catch{toast('バックアップを読み込めませんでした')}finally{e.target.value=''}
}
function syncState(message){
 if(message){
  pairStage=codeOut=checkCode=''
  if(modal.open&&$('caption').textContent==='端末間の同期')modal.close()
  toast(message)
 }
 const on=cloud.connected()
 const label=on?'直接接続中':fb.account()?'Firebase同期':'同期設定'
 for(const button of document.querySelectorAll('[data-act=cloud]'))button.textContent=label
 if(book)status(book,savedLabel(book))
 else updateSyncButton()
}
function receive(remote,fromDrive=false){
 if(!valid(remote))throw Error('形式が違います')
 const b=books.find(x=>x.id===remote.id)
 if(!b){books.push(remote);const saved=store(remote);if(!book)shelf();if(fromDrive)return saved.then(()=>{if(!failures.has(remote.id)){cloud.schedule(remote);fb.schedule(remote)}});fb.schedule(remote);return}
 if(b===book&&(dirty()||saving||composing)&&remote.rev!==b.rev){
  deferred.set(remote.rev,remote);return
 }
 let order=fromDrive?'remote':compare(b,remote)
 if(order==='conflict'&&!composing){
  const loser=b.rev>remote.rev?remote:b
  if(!books.some(x=>x.id===loser.rev)){
   const conflict=fresh(loser)
   conflict.name+='（競合時の控え）';conflict.id=conflict.rev=loser.rev;conflict.at=loser.at
   // Derive distinct stable document IDs so both peers identify the same backup.
   for(const [i,d] of conflict.docs.entries()){
    const id=loser.docs[i].id
    const next=id.replace(/[0-9a-f]/gi,(c,j)=>(parseInt(c,16)^parseInt(loser.rev[j],16)).toString(16))
    if(conflict.mark?.id===d.id)conflict.mark.id=next
    d.id=next
   }
   books.push(conflict);store(conflict);cloud.schedule(conflict);fb.schedule(conflict)
   toast('両方で編集されたため、別の本にもう一方の原稿を残しました')
  }
  order=loser===remote?'local':'remote'
 }
 const newerMark=(remote.markAt||0)>(b.markAt||0)
 if(order==='equal'||order==='local'||order==='conflict'&&b.rev>remote.rev){
  if(newerMark){b.mark=remote.mark;b.markAt=remote.markAt;store(b);fb.schedule(b);remoteMark(b)}
  if(order!=='equal'||(b.markAt||0)>(remote.markAt||0))cloud.schedule(b)
  return
 }
 cloud.cancel(b)
 if(!newerMark&&(!fromDrive||remote.docs.some(d=>d.id===b.mark?.id))){remote.mark=b.mark;remote.markAt=b.markAt}
 if(order==='conflict'){
  const conflict=fresh(b);conflict.name+='（競合・端末の控え）'
  if(book===b){
   const active=conflict.docs[b.docs.indexOf(doc)]
   active.text=draft.value
   if(!$('reader').hidden)closeRead()
   book=conflict;doc=active;histories.set(active.id,history);lists();setRoute()
  }
  books.push(conflict);save(conflict);toast('両方で編集されたため、端末の原稿を別の本にも残しました')
 }
 const stale=b.docs.filter(d=>!remote.docs.some(x=>x.id===d.id&&x.text===d.text)).map(d=>d.id)
 for(const key of stale)histories.delete(key)
 if(book===b&&remote.trashed&&!$("reader").hidden)closeRead()
 books[books.indexOf(b)]=remote
 if(book===b){
  if(remote.trashed){
   if(modal.open)modal.close()
   shelf();if(!fromDrive)toast('別の端末でゴミ箱に移されました')
  }else{
  const d=remote.docs.find(x=>x.id===doc.id)||story(remote)[0]
  const reading=!$('reader').hidden&&$('reader').dataset.mode==='whole'
  const previewId=!$('reader').hidden&&$('reader').dataset.mode==='single'?readerTarget:null
   const wasCode=doc.id===d.id&&$('workspace').classList.contains('code-open')
  if(modal.open&&!['端末間の同期','同期設定','Google Drive'].includes($('caption').textContent))modal.close()
  if(!$('reader').hidden)closeRead()
  book=remote;select(d)
   if(wasCode&&doc.kind!=='story')setCode(true)
  if(reading)actions.whole()
  else if(previewId){
   const target=remote.docs.find(x=>x.id===previewId)
   if(target===doc)actions.preview()
   else if(target)read(book,target,mark)
  }
  }
 }
 const saved=store(remote,null,stale)
 if(!book)shelf()
 if(fromDrive)return saved.then(()=>{if(!failures.has(remote.id)){cloud.schedule(remote);fb.schedule(remote)}})
 fb.schedule(remote)
}
const callbacks={
 state:syncState,receive,
 verify:code=>{checkCode=code;pairStage='verify';codeOut='';peerDialog()},
 ready:()=>{
  if(modal.open)modal.close()
  books.forEach(cloud.flush);syncState();toast('直接接続しました')
 }
}
const resumeLogin=drive.redirectResult()
let startupComplete=false
function restoreDriveWhenSafe(){
 if(!startupComplete||document.hidden||modal.open||saving||pending||dirty()||composing||failures.size)return
 if(drive.autoEnabled()&&!drive.driveReady())drive.restoreOnOpen()
 else if(drive.driveReady())requestDriveCheck()
}
async function start(){
 try{books=await loadBooks(histories);restoreRoute()}catch{alert('保存領域を開けませんでした');return}
 for(const b of books){
  for(const key of ['owner','dirty','base','markDirty'])delete b[key]
 }
 cloud.init(callbacks)
 drive.init(device,{books:()=>books,state:driveStatus,receive})
 if(fb.settings())firebaseStatus('接続中')
 fb.init(device,{books:()=>books,state:firebaseStatus,receive}).catch(e=>firebaseStatus('同期失敗 '+(e.code||'Firebaseに接続できません')))

 if(resumeLogin){
  driveState='Driveの接続先を確認中…'
  if(resumeLogin.automatic){
   resumeLogin().catch(()=>driveStatus('Google Driveの自動再接続ができませんでした。必要なときに再認証してください。'))
  }else{
   driveDialog()
   resumeLogin().then(()=>{const id=sessionStorage.getItem('bunko:share-after-login');sessionStorage.removeItem('bunko:share-after-login');if(id&&book?.id===id){modal.close();showShareLinks(book)}else driveDialog()}).catch(e=>{sessionStorage.removeItem('bunko:share-after-login');driveState=e.message;driveDialog()})
  }
 }else if(!dirty()&&drive.restoreOnOpen()){
  syncState()
  return true
 }
 startupComplete=true
 kickDriveCheck()
 syncState()
 return true
}
modal.addEventListener('close',()=>{if(!modal.open)modal.classList.remove('suggest-dialog','dictionary-dialog')})
modal.addEventListener('click',e=>{
 if(!modal.open||!modal.classList.contains('suggest-dialog')||e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>=r.right||e.clientY<r.top||e.clientY>=r.bottom)modal.close()
})
modal.addEventListener('close',kickDriveCheck)
$('journal').addEventListener('close',kickDriveCheck)
document.addEventListener('visibilitychange',restoreDriveWhenSafe)
addEventListener('online',restoreDriveWhenSafe)
// Retry queued comparisons and expired authorization while the editor is open.
setInterval(()=>{
 if(!startupComplete||document.hidden||navigator.onLine===false)return
 if(!drive.driveReady()){restoreDriveWhenSafe();return}
 if(driveCheckRequested||books.some(b=>!driveAlignedWith(b)))requestDriveCheck()
},30000)
// Keep the editor toolbar inside the visible area when the mobile keyboard opens.
if(window.visualViewport){
 const viewport=window.visualViewport
 const fit=()=>{
  if(viewport.scale!==1)return
  const active=innerWidth<=900&&(document.activeElement===draft||document.activeElement===message)
  document.body.style.height=active?viewport.height+'px':''
  document.body.style.top=active?viewport.offsetTop+'px':''
 }
 viewport.addEventListener('resize',fit)
 viewport.addEventListener('scroll',fit)
 message.addEventListener('focus',fit)
 message.addEventListener('blur',()=>requestAnimationFrame(fit))
 draft.addEventListener('focus',fit)
 draft.addEventListener('blur',()=>requestAnimationFrame(fit))
}
if(navigator.locks)navigator.locks.request('bunko-editor-tab',{ifAvailable:true},async lock=>{
 if(!lock){document.body.replaceChildren(el('p','ほかのタブで文庫本エディタを開いています。閉じてから再読み込みしてください。'),btn('再読み込み',()=>location.reload()));return}
 await start();await new Promise(()=>{})
})
else start()
async function setupOffline(){
 const check=$('installCheck')
 if(!('serviceWorker' in navigator)){
  check.textContent='この環境ではオフライン起動を設定できません。Android の Chrome で開いてください。'
  return
 }
 try{
  const registration=await navigator.serviceWorker.register('bunko-editor-sw.js',{scope:'./bunko-editor.html',updateViaCache:'none'})
  const worker=registration.installing
  const show=()=>{
   if(registration.active)check.textContent='v9 · オフライン起動を設定済みです。Chrome からのインストール通知はまだ届いていません。'
   else if(worker?.state==='redundant')check.textContent='v9 · オフライン用のファイルを取得できませんでした。'
  }
  worker?.addEventListener('statechange',show)
  show()
  navigator.serviceWorker.ready.then(show)
 }catch(e){check.textContent='v9 · オフライン起動の設定に失敗しました（'+e.name+'）'}
}
setupOffline()
