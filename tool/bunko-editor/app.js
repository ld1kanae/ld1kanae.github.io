import {defaults,convert} from './formatter.js'
import {persist,loadBooks,download} from './storage.js'
import {read,closeRead,adjust,refresh,remoteMark} from './reader.js'
import {delta,apply} from './history.js'
import * as cloud from './cloud.js'

const $=id=>document.getElementById(id)
const uid=()=>crypto.randomUUID()
const draft=$('draft'),desk=$('desk'),modal=$('modal'),content=$('content')
const kinds={story:'本文',ref:'資料',memo:'メモ',plot:'プロット'}
const icons={
 menu:'M3 6h18M3 12h18M3 18h18',left:'m15 5-7 7 7 7',plus:'M12 4v16M4 12h16',
 undo:'M9 4 3 10l6 6M3 10h11q7 0 7 9',redo:'m15 4 6 6-6 6m6-6H10q-7 0-7 9',
 send:'M3 10 21 3l-7 18-3-8zM11 13 21 3',
 book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 cloud:'M6 18a5 5 0 0 1 0-10 6.5 6.5 0 0 1 12 1 4.5 4.5 0 0 1 0 9ZM9 12l3 3 4-5',
 settings:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4v4m6 2v4m-9 2v4'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)))
let books=[],book,doc,history,toastTimer,composing=false,before
const histories=new Map(),positions=new Map()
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
 $('caption').textContent=title;content.innerHTML=html
 if(!modal.open)modal.showModal()
}
function choices(title,actions){
 dialog(title);const stack=el('div','','stack')
 for(const [label,fn] of actions)stack.append(btn(label,()=>{modal.close();fn()}))
 content.append(stack)
}
function ask(title,value,fn){
 dialog(title,'<form class="stack"><input required maxlength="180" aria-label="名前"><button class="primary">決定</button></form>')
 const input=content.querySelector('input');input.value=value;input.focus();input.select()
 content.querySelector('form').onsubmit=e=>{e.preventDefault();if(input.value.trim()){modal.close();fn(input.value.trim())}}
}
function status(b,s){if(book===b)$('status').textContent=s}
let pending=0
const failures=new Set()
function savedLabel(b){
 if(failures.has(b.id))return '保存失敗'
 if(!cloud.available(b))return '端末に保存'
 return b.dirty||b.markDirty?(navigator.onLine?'同期待ち':'オフライン'):'同期済み'
}
async function store(b,edit,removed){
 pending++
 try{await persist(b,edit,removed);failures.delete(b.id);status(b,savedLabel(b))}
 catch{failures.add(b.id);status(b,'保存失敗');toast('端末に保存できません。書き出しで控えを保存してください')}
 finally{pending--}
}
function save(b=book,edit,removed){
 b.at=Date.now();b.rev=uid();b.dirty=true
 store(b,edit,removed);cloud.schedule(b)
}
function mark(b,point){
 if(JSON.stringify(point)===JSON.stringify(b.mark))return
 b.mark=point;b.markAt=Date.now();b.markDirty=true;store(b);cloud.schedule(b,250)
}
addEventListener('beforeunload',e=>{if(pending||failures.size){e.preventDefault();e.returnValue=true}})
function shelf(){
 if(!$('reader').hidden)closeRead()
 stash();desk.hidden=true;$('home').hidden=false;book=doc=null
 const s=$('shelf');s.replaceChildren()
 if(!books.length)s.innerHTML='<div class="empty">'+icon('book')+'<h2>最初の一冊を作りましょう</h2><p>「本を作る」からタイトルをつけて、執筆を始められます。</p></div>'
 for(const b of [...books].sort((a,b)=>b.at-a.at)){
  const card=el('div','','card'),open=btn('',()=>enter(b)),row=el('div','','row')
  const list=story(b)
  open.append(el('small',new Date(b.at).toLocaleDateString('ja-JP')+' 更新'),el('h2',b.name),el('small',list.length+' 話　'+list.reduce((n,d)=>n+size(d.text),0).toLocaleString()+' 字'))
  row.append(btn('一冊を読む',()=>{enter(b);read(b,null,mark)}),el('i'),btn('執筆する →',()=>enter(b)))
  card.append(open,row);s.append(card)
 }
}
function stash(){
 if(doc)positions.set(doc.id,[draft.selectionStart,draft.selectionEnd,draft.scrollTop])
}
function enter(b){
 desk.classList.remove("fold","open")
 $('home').hidden=true;desk.hidden=false;book=b
 select(b.docs.find(d=>d.id===localStorage.getItem('last:'+b.id))||story(b)[0])
 status(b,savedLabel(b))
}
function select(d){
 stash();doc=d;desk.classList.remove('open')
 if(!$('reader').hidden)closeRead()
 before=null
 localStorage.setItem('last:'+book.id,d.id)
 history=histories.get(d.id)||{undo:[],redo:[]};histories.set(d.id,history)
 draft.value=d.text
 const [a,b,y]=positions.get(d.id)||[0,0,0]
 draft.setSelectionRange(a,b);draft.scrollTop=y
 lists();stats()
}
function lists(){
 $('bookName').textContent=book.name;$('title').textContent=doc.name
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
   row.append(btn(d.name,()=>select(d),'item'+(d===doc?' on':'')),more);group.append(row)
  }
  $('lists').append(group)
 }
 document.querySelector('[data-act=format]').hidden=doc.kind!=='story'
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
 const actions=[['名前を変更',()=>ask('名前を変更',d.name,n=>{d.name=n;save();lists()})],
 ['テキストを書き出す',()=>download(d.name+(d.kind==='story'?'.txt':'.md'),d.text,'text/plain')]]
 if(d.kind!=='story')actions.push(['資料を表示',()=>read(book,d,mark)])
 if(i)actions.push(['上へ移動',()=>move(i-1)])
 if(i<list.length-1)actions.push(['下へ移動',()=>move(i+1)])
 if(list.length>1||d.kind!=='story')actions.push(['削除',()=>{
  if(confirm('「'+d.name+'」を削除しますか？')){book.docs.splice(book.docs.indexOf(d),1);histories.delete(d.id);save(book,null,[d.id]);if(doc===d)select(story(book)[0]);else lists()}
 }])
 choices(d.name,actions)
}
function stats(){
 $('count').textContent=size(doc.text).toLocaleString()+' 字'
 for(const key of ['undo','redo'])document.querySelector('[data-act='+key+']').disabled=!history[key].length
}
const snap=()=>[doc.text,draft.selectionStart,draft.selectionEnd,draft.scrollTop]
function record(state){
 if(state[0]===draft.value)return
 history.undo.push(delta([draft.value],state));if(history.undo.length>60)history.undo.shift()
 history.redo=[];changed()
}
function changed(){
 doc.text=draft.value;save(book,{id:doc.id,text:doc.text,history});stats();refresh(doc)
}
function travel(key){
 if(composing||!history[key].length)return
 const state=snap()
 const [text,a,b,y]=apply(state[0],history[key].pop())
 history[key==='undo'?'redo':'undo'].push(delta([text],state))
 draft.value=text;draft.setSelectionRange(a,b);draft.scrollTop=y;changed()
}
draft.oncompositionstart=()=>{before=snap();composing=true}
draft.oncompositionend=()=>{composing=false;record(before);before=null}
draft.onbeforeinput=e=>{
 if(composing)return
 if(/^history/.test(e.inputType)){e.preventDefault();travel(e.inputType==='historyUndo'?'undo':'redo')}
 else before=snap()
}
draft.oninput=()=>{if(!composing){record(before||snap());before=null}}
draft.onkeydown=e=>{
 if((e.ctrlKey||e.metaKey)&&!e.isComposing&&['z','y'].includes(e.key.toLowerCase())){
  e.preventDefault();travel(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo')
 }
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);toast('コピーしました');return true}
 catch{dialog('手動でコピー','<textarea rows="9" readonly></textarea>');const t=content.firstChild;t.value=text;t.select();return false}
}
function options(){
 dialog('変換設定');content.append($('settings').content.cloneNode(true))
 for(const cb of content.querySelectorAll('input')){
  const key=cb.dataset.opt;cb.checked=book.opts[key]
  cb.onchange=()=>{if(cb.checked&&['dropPeriod','addPeriod'].includes(key))content.querySelector('[data-opt='+(key==='dropPeriod'?'addPeriod':'dropPeriod')+']').checked=false}
 }
 $('dict').value=Object.entries(book.dict).map(a=>a.join(' ')).join('\n')
}
function saveSettings(){
 for(const cb of content.querySelectorAll('input'))book.opts[cb.dataset.opt]=cb.checked
 book.dict=Object.fromEntries($('dict').value.trim().split('\n').map(x=>x.trim().split(/\s+/)).filter(a=>a.length===2))
 save();modal.close()
}

function fresh(raw){
 if(typeof raw.name!=='string'||!Array.isArray(raw.docs)||!story(raw).length||
 raw.docs.some(d=>typeof d.name!=='string'||typeof d.text!=='string'||!Object.hasOwn(kinds,d.kind)))throw Error('本の形式が違います')
 const b=makeBook(raw.name)
 b.docs=raw.docs.map(d=>makeDoc(d.name,d.kind,d.text))
 const i=raw.docs.findIndex(d=>d.id===raw.mark?.id)
 if(i>=0)b.mark={...raw.mark,id:b.docs[i].id}
 b.opts={...defaults,...raw.opts};b.dict=raw.dict||{}
 b.project=raw.project||'';b.prompt=raw.prompt||b.prompt
 return b
}
function report(e){toast(e.message||String(e))}
window.addEventListener("online",()=>books.forEach(cloud.flush))
document.addEventListener("visibilitychange",()=>{if(document.hidden)books.forEach(cloud.flush)})
// Accept either JSON or the literal Web config copied from Firebase Console.
function parseConfig(value){
 const source=value.trim().replace(/^const\s+firebaseConfig\s*=\s*/,'').replace(/;\s*$/,'')
 const json=source.replace(/([{,]\s*)([a-zA-Z]+)\s*:/g,'$1"$2":').replace(/,\s*}$/,'}')
 const c=JSON.parse(json)
 if(!c.apiKey||!c.projectId||c.private_key||
   !/^https:\/\/[\w.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(c.databaseURL)||
   !/^[-\w]+\.firebaseapp\.com$/.test(c.authDomain))throw Error()
 return JSON.stringify(c)
}
function configDialog(){
 dialog('同期設定','<div class="stack"><small id="account"></small><div id="authButtons" class="stack"></div><details><summary>Firebase 接続設定</summary><p>Google 認証と Realtime Database を有効にし、本人だけが読み書きできるルールを適用してください。</p><a href="bunko-editor/setup.html" target="_blank" rel="noopener">設定手順</a><textarea id="config" placeholder="Firebase の firebaseConfig または JSON" rows="6"></textarea><button data-act="configSave">保存して再読み込み</button></details><small>このブラウザの本棚をログイン先に同期します。ログアウト後も原稿はこの端末に残ります。</small></div>')
 $('account').textContent=cloud.connected()||'端末内に保存中'
 $('config').value=cloud.config()
 content.querySelector('details').open=!cloud.config()
 const panel=$('authButtons')
 if(cloud.connected()){
  panel.append(btn('今すぐ同期',()=>{modal.close();books.forEach(cloud.flush)}),btn('ログアウト',()=>cloud.logout().catch(report)))
 }else if(cloud.config())panel.append(btn('Googleでログイン',()=>{modal.close();cloud.login().then(()=>toast('ログインしました')).catch(report)},'primary'))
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
function sendDialog(){
 const b=book,d=doc
 const actions=[['本文と依頼文をコピーして開く',()=>handoff(b.prompt+'\n\n'+d.name+'\n'+d.text)],['ChatGPTの回答を貼り付けて保存',importText],['プロジェクトURL・依頼文を設定',configureProject]]
 if(!cloud.available(b))actions.push([cloud.connected()?'この本のアカウントに切り替える':'Drive連携の設定',configDialog])
 else if(!cloud.driveReady())actions.push(['Google Driveに接続',()=>cloud.authorize().then(sendDialog).catch(report)])
 else{
  actions.unshift(['Driveに新規保存・上書きして感想を依頼',async()=>{
   try{toast('Driveに保存中…');const file=await cloud.send(b,d)
    if(book===b)handoff('Google Driveの「'+d.name+'」 https://drive.google.com/open?id='+file.id+'\n'+b.prompt)
   }catch(e){report(e)}
  }])
  actions.push(['作品フォルダのリンクを表示',async()=>{
   try{const url=await cloud.folderURL(b);dialog('Drive の作品フォルダ','<input readonly>');content.firstChild.value=url;content.firstChild.select()}catch(e){report(e)}
  }])
  for(const kind of ['ref','memo','plot'])actions.push([kinds[kind]+'をDriveから受信',async()=>{
   try{
    const text=await cloud.inbox(b,kind)
    if(!text)return toast(kinds[kind]+'受信.md は空です。ChatGPTから書き込めます')
    const d=makeDoc(kinds[kind]+' '+new Date().toLocaleString('ja-JP'),kind,text)
    b.docs.push(d);save(b);if(book===b)select(d)
   }catch(e){report(e)}
  }])
 }
 choices('ChatGPT 連携',actions)
}
const actions={
 new:()=>ask('新しい本のタイトル','',name=>{const b=makeBook(name);books.push(b);save(b);enter(b)}),
 home:shelf,cancel:()=>modal.close(),cloud:configDialog,
 configSave:()=>{
  let value=$('config').value.trim()
  try{if(value)value=parseConfig(value)}
  catch{return alert('Webアプリの設定に databaseURL、authDomain、apiKey、projectId があるか確認してください')}
  localStorage.setItem('bunko:firebase',value);location.reload()
 },
 menu:()=>desk.classList.toggle(innerWidth<=900?'open':'fold'),
 renameBook:()=>ask('書名を変更',book.name,name=>{book.name=name;save();lists()}),
 manage:()=>manage(doc),undo:()=>travel('undo'),redo:()=>travel('redo'),
 copy:()=>copy(doc.text),copyBook:()=>copy(story(book).map(d=>d.name+'\n'+d.text).join('\n\n')),
 format:()=>{
  const state=snap(),text=convert(doc.text,book.opts)
  if(text===doc.text)return toast('変換する箇所はありません')
  draft.value=text;draft.scrollTop=state[3];record(state);toast('一話分を変換しました')
 },
 options,saveSettings,send:sendDialog,
 projectSave:()=>{
  const old=book.project;book.project=$('project').value.trim()
  try{projectURL()}catch{book.project=old;return alert('https://chatgpt.com/ で始まるURLを指定してください')}
  book.prompt=$('request').value;save();modal.close()
 },
 more:()=>choices('メニュー',[['話・資料の操作',actions.manage],['変換設定・ルビ辞書',options],['一冊まとめてプレビュー',actions.whole],['一冊コピー',actions.copyBook],['資料を読み込む',actions.import],['本を書き出す',actions.backup],['同期設定',configDialog]]),
 whole:()=>read(book,null,mark),preview:()=>read(book,doc,mark),closeRead,
 import:()=>$('files').click(),restore:()=>$('backupFile').click(),
 backup:()=>download(book.name+'.bunko.json',JSON.stringify(book))
}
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
  if(b.mark){b.markAt=Date.now();b.markDirty=true}
  books.push(b);save(b);enter(b)
 }catch{toast('バックアップを読み込めませんでした')}finally{e.target.value=''}
}
const marks=new Map()
const callbacks={
 error:s=>{toast(s);if(book)status(book,'同期失敗')},
 ready:owner=>{books.forEach(b=>{if(!b.owner||b.owner===owner)cloud.schedule(b)})},
 saved:b=>store(b),
 point:(id,p,owner)=>{
  marks.set(id,p)
  const b=books.find(b=>b.id===id)
  if(b&&(!b.owner||b.owner===owner)&&p.at>(b.markAt||0)){b.mark=p.mark;b.markAt=p.at;b.markDirty=false;store(b);remoteMark(b)}
 },
 receive:(id,other,owner)=>{
  const b=books.find(x=>x.id===id)
  if(b&&(b.owner&&b.owner!==owner||other.rev===b.base||other.rev===b.rev))return
  const p=marks.get(id)
  const remote={...other,id,owner,base:other.rev,dirty:false,mark:b?.mark||null,markAt:b?.markAt||0,markDirty:b?.markDirty||false}
  if(p&&p.at>remote.markAt){remote.mark=p.mark;remote.markAt=p.at;remote.markDirty=false}
  const stale=b?b.docs.filter(d=>!remote.docs.some(x=>x.id===d.id&&x.text===d.text)).map(d=>d.id):[]
  if(!b)books.push(remote)
  else{
   cloud.retire(b)
   if(b.dirty||composing&&book===b){
    const conflict=fresh(b);conflict.name+='（競合・端末の控え）'
    if(book===b){
     const active=conflict.docs[b.docs.indexOf(doc)]
     active.text=draft.value
     if(!$('reader').hidden)closeRead()
     book=conflict;doc=active;histories.set(active.id,history);lists()
    }
    books.push(conflict);save(conflict);toast('別の端末の変更を検出し、端末の原稿を別の本に保存しました')
   }
   for(const key of stale)histories.delete(key)
   books[books.indexOf(b)]=remote
   if(book===b){
    const d=remote.docs.find(x=>x.id===doc.id)||story(remote)[0]
    const reading=!$('reader').hidden&&!desk.classList.contains('split')
    if(modal.open){modal.close();toast('別端末の更新を反映しました')}
    if(!reading){book=remote;select(d)}
    else{closeRead();book=remote;select(d);read(book,null,mark)}
   }
  }
  store(remote,null,stale);if(remote.markDirty)cloud.schedule(remote);if(!book)shelf()
 }
}
async function start(){
 try{books=await loadBooks(histories);shelf()}catch{alert('保存領域を開けませんでした');return}
 cloud.init(callbacks).catch(()=>toast("同期に接続できません。端末に保存します"))
 return true
}
// Keep the editor toolbar inside the visible area when the mobile keyboard opens.
if(window.visualViewport){
 const viewport=window.visualViewport
 const fit=()=>{
  if(viewport.scale!==1)return
  const active=innerWidth<=900&&document.activeElement===draft
  document.body.style.height=active?viewport.height+'px':''
  document.body.style.top=active?viewport.offsetTop+'px':''
 }
 viewport.addEventListener('resize',fit)
 viewport.addEventListener('scroll',fit)
 draft.addEventListener('focus',fit)
 draft.addEventListener('blur',()=>requestAnimationFrame(fit))
}
document.querySelector('[data-act=new]').disabled=true
async function boot(){
 if(await start())document.querySelector('[data-act=new]').disabled=false
}
if(navigator.locks)navigator.locks.request('bunko-editor-tab',{ifAvailable:true},async lock=>{
 if(!lock){document.body.replaceChildren(el('p','ほかのタブで文庫本エディタを開いています。閉じてから再読み込みしてください。'),btn('再読み込み',()=>location.reload()));return}
 await boot();await new Promise(()=>{})
})
else boot()
if('serviceWorker' in navigator)navigator.serviceWorker.register('bunko-editor-sw.js',{scope:'./bunko-editor.html'}).catch(()=>toast('オフライン起動は利用できません'))

