// Keep access tokens in memory; restore a previously authorized Google session on startup.
let token,expires,expiryTimer,clientScript,handlers,device,cycle,timer,poll,session=0
const seen=new Map(),uploaded=new Map()
const scope='https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/drive.file'
export const clientID=()=>localStorage.getItem('bunko:drive-client')||''
export function init(id,h){
 device=id;handlers=h
}
export function prepare(){
 if(window.google?.accounts?.oauth2)return Promise.resolve()
 if(clientScript)return clientScript
 clientScript=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onload=resolve
  script.onerror=()=>{clientScript=null;reject(Error('Googleログインを読み込めません'))}
  document.head.append(script)
 })
 return clientScript
}
function checkID(id){
 if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id))throw Error('ウェブ用の OAuth クライアントIDを入力してください')
}
let attempt=0
const authKey='bunko:oauth-request'
const autoKey='bunko:drive-auto', hintKey='bunko:drive-email', autoAttemptKey='bunko:drive-auto-attempt'
const owner=()=>localStorage.getItem('bunko:drive-owner')
const hint=()=>localStorage.getItem(hintKey)||''
export function autoEnabled(){return !!(clientID()&&owner()&&localStorage.getItem(autoKey)!=='off')}
export function disableAuto(){localStorage.setItem(autoKey,'off')}
export function authURL(id,automatic=false){
 checkID(id)
 const state=crypto.randomUUID()
 sessionStorage.setItem(authKey,JSON.stringify({id,state,at:Date.now(),automatic,returnSearch:location.search}))
 ++attempt
 const same=id===clientID()&&owner()
 const query=new URLSearchParams({client_id:id,scope,state,response_type:'token',prompt:automatic?'none':same&&hint()?'':'select_account',redirect_uri:location.origin+location.pathname})
 if(same&&hint())query.set('login_hint',hint())
 return 'https://accounts.google.com/o/oauth2/v2/auth?'+query
}
export function redirectLogin(id){location.assign(authURL(id))}
export function restoreOnOpen(){
 if(driveReady()||!autoEnabled())return false
 if(navigator.onLine===false){handlers?.state('Drive未接続（オフライン）');return false}
 // A failed silent attempt must not cause a redirect loop.
 if(Date.now()-Number(sessionStorage.getItem(autoAttemptKey)||0)<600000){
  handlers?.state('Drive未接続（必要に応じて再認証）');return false
 }
 try{
  sessionStorage.setItem(autoAttemptKey,String(Date.now()))
  const url=authURL(clientID(),true)
  handlers?.state('Drive自動接続中…')
  location.replace(url)
  return true
 }catch{
  sessionStorage.removeItem(authKey)
  handlers?.state('Driveの自動接続に失敗しました')
  return false
 }
}
export function redirectResult(){
 let params=new URLSearchParams(location.hash.slice(1))
 const saved=JSON.parse(sessionStorage.getItem(authKey)||'null')
 let callbackQuery=false
 if(!params.has('access_token')&&!params.has('error')){
  const query=new URLSearchParams(location.search)
  if(!saved||query.get('state')!==saved.state||!query.has('error'))return null
  params=query;callbackQuery=true
 }
 sessionStorage.removeItem(authKey)
 const validState=!!(saved&&saved.state&&params.get('state')===saved.state&&Date.now()-saved.at<=600000)
 // Keep the editor's route across OAuth's fixed redirect URI, never the token.
 const search=validState&&typeof saved.returnSearch==='string'&&/^(?:\?[^#]*)?$/.test(saved.returnSearch)?saved.returnSearch:callbackQuery?'':location.search
 history.replaceState(null,'',location.pathname+search)
 const resume=async()=>{
  if(!validState)throw Error('認証を確認できません。もう一度接続してください')
  if(saved.automatic&&!autoEnabled())return
  return accept(saved.id,Object.fromEntries(params),++attempt,!!saved.automatic)
 }
 resume.automatic=!!saved?.automatic
 return resume
}
async function accept(id,r,seq,automatic=false){
 if(seq!==attempt)return
 if(r.error)throw Error('Google認証に失敗しました（'+r.error+'）')
 const granted=(r.scope||'').split(' ')
 if(!r.access_token||!scope.split(' ').every(s=>granted.includes(s)))throw Error('Driveへのアクセス許可が必要です')
 const controller=new AbortController()
 const timeout=setTimeout(()=>controller.abort(),15000)
 let account
 try{
  const res=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId)',{headers:{Authorization:'Bearer '+r.access_token},signal:controller.signal})
  if(!res.ok)throw Error('Driveの接続先を確認できません（'+res.status+'）')
  account=await res.json()
 }finally{clearTimeout(timeout)}
 if(seq!==attempt)return
 const user=account.user
 if(!user?.permissionId||!user.emailAddress)throw Error('接続先を確認できません')
 const bound=localStorage.getItem('bunko:drive-owner')
 if(bound&&bound!==user.permissionId)throw Error('この端末の本棚と同じGoogleアカウントを選択してください')
 if(automatic&&(!bound||id!==clientID()||!autoEnabled()))throw Error('Google Driveの再認証が必要です')
 if((!bound||id!==clientID()||localStorage.getItem(autoKey)==='off')&&!confirm(user.emailAddress+' のGoogle Driveと、接続してChatGPT連携・旧データの取り込みを利用しますか？'))throw Error('接続を中止しました')
 localStorage.setItem('bunko:drive-owner',user.permissionId)
 localStorage.setItem('bunko:drive-client',id)
 localStorage.setItem(hintKey,user.emailAddress)
 localStorage.setItem(autoKey,'on')
 sessionStorage.removeItem(autoAttemptKey)
 clearTimeout(expiryTimer)
 token=r.access_token;expires=Date.now()+Number(r.expires_in||3600)*1000-15000
 expiryTimer=setTimeout(()=>disconnect('Driveの再接続が必要です'),expires-Date.now())
 handlers.state('Drive接続済み')
}
export function login(id,progress){
 checkID(id)
 const seq=++attempt
 return new Promise((resolve,reject)=>{
  let done=false
  const fail=message=>{
   if(done)return
   done=true;clearTimeout(timeout);reject(Error(message))
  }
  const timeout=setTimeout(()=>fail('Googleから応答がありません。再試行するか、このタブでログインしてください。'),90000)
  try{
   const login=window.google.accounts.oauth2.initTokenClient({
    client_id:id,scope,include_granted_scopes:false,...(id===clientID()&&owner()&&hint()?{login_hint:hint()}:{}),
    error_callback:e=>fail(({popup_failed_to_open:'認証画面を開けませんでした。このタブでのログインも利用できます。',popup_closed:'認証画面が閉じられました。'})[e.type]||'Googleログインを完了できませんでした'),
    callback:r=>{
     if(done||seq!==attempt)return
     done=true;clearTimeout(timeout);progress('Driveの接続先を確認中…')
     accept(id,r,seq).then(resolve,reject)
    }
   })
   login.requestAccessToken({prompt:id===clientID()&&owner()&&hint()?'':'select_account'})
  }catch(e){fail(e.message)}
 })
}
export function disconnect(reason=''){
 if(!reason)disableAuto()
 attempt++;session++;clearInterval(poll);clearTimeout(timer);clearTimeout(expiryTimer)
 token=null;expires=0;cycle=null;seen.clear();uploaded.clear();handlers.state(reason)
}
async function listSpace(space){
 const files=[]
 let page=''
 do{
  const params=new URLSearchParams({spaces:space,q:"trashed=false and name contains 'bunko-v1-'",fields:'nextPageToken,files(id,name,appProperties,version,parents)',pageSize:'1000'})
  if(page)params.set('pageToken',page)
  const data=await (await drive('?'+params)).json()
  files.push(...data.files.map(file=>({...file,space})));page=data.nextPageToken
 }while(page)
 return files
}
// Read the old hidden snapshot as a migration/recovery source, but never write it again.
async function list(){
 const [visible,legacy]=await Promise.all([listSpace('drive'),listSpace('appDataFolder')])
 return [...visible,...legacy]
}
export async function importBooks(){
 const files=await list()
 let count=0
 for(const file of files){
  if(!file.appProperties?.book)continue
  const data=await (await drive('/'+file.id+'?alt=media')).json()
  if(data.id!==file.appProperties.book)throw Error('本のIDが一致しません')
  handlers.receive(data);count++
 }
 return count
}
// Whole-book sync uses the normal work folder. Hidden snapshots are legacy inputs only.
export async function snapshots(){
 const generation=session,files=await list(),byBook=new Map()
 for(const file of files){
  if(!file.appProperties?.book)continue
  const data=await (await drive('/'+file.id+'?alt=media')).json()
  if(data.id!==file.appProperties.book||!Number.isFinite(data.at))throw Error('Driveの保存データが不正です')
  const item={file,data}
  const group=byBook.get(data.id)||[]
  group.push(item);byBook.set(data.id,group)
 }
 if(generation!==session||!driveReady())throw Error('Drive接続が切れました')
 return byBook
}
export async function writeSnapshot(book,expected,stillCurrent){
 const generation=session
 // The shared work folder is the actual sync destination.
 const parent=await folder(book)
 // Re-check versions after resolving the folder; never blindly overwrite a changed snapshot.
 const files=(await list()).filter(f=>f.appProperties?.book===book.id)
 if(expected){
  const known=expected.files||[expected.file]
  if(files.length!==known.length||!known.every(k=>files.some(f=>f.id===k.id&&String(f.version)===String(k.version))))
   throw Error('Drive側が更新されたため上書きを中止しました。再比較してください')
 }else if(files.length)throw Error('Drive側にデータが作成されたため保存を中止しました。再比較してください')
 if(generation!==session||!driveReady()||!stillCurrent())throw Error('端末のデータまたは接続が変わったため保存を中止しました')
 const visible=expected?.visible
 if(visible&&(!visible.parents?.includes(parent)))throw Error('同期ファイルが作品フォルダの外にあります。Driveの作品フォルダを確認してください')
 const meta={name:'bunko-v1-'+book.id+' — '+book.name+'.json',appProperties:{book:book.id}}
 if(!visible)Object.assign(meta,{parents:[parent],mimeType:'application/json'})
 return multipart(visible,meta,JSON.stringify(book,null,2),'application/json')
}
export const driveReady=()=>token&&Date.now()<expires
async function drive(path,method='GET',body,upload=false,about=false){
 if(!driveReady())throw Error('Driveに再接続してください')
 const r=await fetch('https://www.googleapis.com/'+(upload?'upload/':'')+'drive/v3/'+(about?'':'files')+path,{
  method,body,headers:{Authorization:'Bearer '+token,...(body&&!upload?{'Content-Type':'application/json'}:{})}
 })
 if(r.status===401){disconnect('Driveの再接続が必要です');throw Error('Driveに再接続してください')}
 if(!r.ok)throw Error('Driveにアクセスできません（'+r.status+'）')
 return r
}
async function locate(key){
 const q="trashed=false and appProperties has { key='bunko' and value='"+key+"' }"
 return (await (await drive('?q='+encodeURIComponent(q)+'&fields=files(id,name)')).json()).files[0]
}
async function folder(b){
 const f=await locate(b.id)
 if(f)return f.id
 return (await (await drive('','POST',JSON.stringify({name:b.name,mimeType:'application/vnd.google-apps.folder',appProperties:{bunko:b.id}}))).json()).id
}
async function write(b,key,name,text){
 const existing=await locate(key)
 const meta={name,appProperties:{bunko:key}}
 if(!existing)meta.parents=[await folder(b)]
 return multipart(existing,meta,text,'text/plain')
}
async function multipart(existing,meta,text,type){
 const boundary='bunko-'+crypto.randomUUID()
 const form=new Blob([
  '--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',
  JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: '+type+'; charset=UTF-8\r\n\r\n',
  text,'\r\n--'+boundary+'--\r\n'
 ],{type:'multipart/related; boundary='+boundary})
 return (await drive((existing?'/'+existing.id:'')+'?uploadType=multipart',existing?'PATCH':'POST',form,true)).json()
}
export const send=(b,d)=>write(b,b.id+'-'+d.id,sharedEntries(b).find(entry=>entry.id===d.id)?.name||d.name.replace(/\.txt$/i,'')+'.txt',d.text)
export async function inbox(b,kind){
 const key=b.id+'-in-'+kind
 const existing=await locate(key)
 if(!existing){
  await write(b,key,({ref:'資料',memo:'メモ',plot:'プロット'})[kind]+'受信.md','')
  return ''
 }
 return (await drive('/'+existing.id+'?alt=media')).text()
}
export const folderURL=async b=>'https://drive.google.com/drive/folders/'+await folder(b)
// Text copies are a read-only projection of the canonical book snapshot.
const shareBookKey='bunkoShareBook',shareDocKey='bunkoShareDoc'
function sharedEntries(b){
 const used=new Set()
 return b.docs.map(d=>{
  let base=d.name.replace(/\.txt$/i,'')||'無題'
  // Avoid a generic "プロット.txt" even when a plot has no distinct title.
  if(d.kind==='plot'&&base==='プロット')base=b.name+' — '+base
  let name=base+'.txt',n=2
  while(used.has(name))name=base+'（'+n+++'）.txt'
  used.add(name)
  return {id:d.id,name,text:d.text}
 })
}
async function listTextCopies(parent,bookID,entries){
 const files=[],legacyKeys=new Set((entries||[]).map(d=>bookID+'-'+d.id))
 let page=''
 do{
  const params=new URLSearchParams({spaces:'drive',q:"trashed=false and '"+parent+"' in parents",
   fields:'nextPageToken,files(id,name,mimeType,sha256Checksum,appProperties,version)',pageSize:'1000'})
  if(page)params.set('pageToken',page)
  const data=await (await drive('?'+params)).json()
  files.push(...data.files.filter(f=>f.appProperties?.[shareBookKey]===bookID||
   (f.mimeType==='text/plain'&&legacyKeys.has(f.appProperties?.bunko))))
  page=data.nextPageToken
 }while(page)
 return files
}
async function textMatches(file,entry){
 if(!file||file.name!==entry.name||file.mimeType!=='text/plain')return false
 if(file.sha256Checksum){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(entry.text))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')===file.sha256Checksum.toLowerCase()
 }
 return (await (await drive('/'+file.id+'?alt=media')).text())===entry.text
}
async function textCopiesReady(files,entries){
 if(files.length!==entries.length)return false
 const byDoc=new Map(files.map(f=>[f.appProperties?.[shareDocKey],f]))
 for(const entry of entries)if(!await textMatches(byDoc.get(entry.id),entry))return false
 return true
}
export async function syncTextCopies(book,fileID){
 // These copies reflect a saved Drive snapshot, not the editor's working
 // buffer. Opening a dialog, reading, or editing a new draft must not stop them.
 const generation=session
 const connection=()=>{
  if(generation!==session||!driveReady())throw Error('共有TXTの更新にはGoogle Driveへの再接続が必要です')
 }
 const stale=()=>Object.assign(Error('Driveの同期データが更新されました'),{code:'DRIVE_SHARE_STALE'})
 connection()
 const parent=await folder(book)
 const metaPath='/'+fileID+'?fields=id,version,parents,appProperties,trashed'
 const snapshot=await (await drive(metaPath)).json()
 if(snapshot.trashed||snapshot.appProperties?.book!==book.id||!snapshot.parents?.includes(parent))
  throw Error('作品フォルダ内の同期データを確認できません')
 const data=await (await drive('/'+fileID+'?alt=media')).json()
 if(JSON.stringify(data)!==JSON.stringify(book))throw stale()
 const guard=async()=>{
  connection()
  const current=await (await drive(metaPath)).json()
  connection()
  if(current.trashed||!current.parents?.includes(parent)||current.appProperties?.book!==book.id)
   throw Error('作品フォルダ内の同期データを確認できません')
  if(String(current.version)!==String(snapshot.version))throw stale()
 }
 const entries=sharedEntries(book),files=await listTextCopies(parent,book.id,entries)
 const byDoc=new Map()
 for(const file of [...files].sort((a,b)=>String(a.id).localeCompare(String(b.id)))){
  const id=file.appProperties?.[shareDocKey]||file.appProperties?.bunko?.slice(book.id.length+1)
  const previous=byDoc.get(id)
  // Prefer a pre-existing individual export so its direct file link stays valid.
  if(!previous||(!previous.appProperties?.bunko&&file.appProperties?.bunko))byDoc.set(id,file)
 }
 const kept=new Set()
 for(const entry of entries){
  const existing=byDoc.get(entry.id),key=book.id+'-'+entry.id
  const managed=existing?.appProperties?.[shareBookKey]===book.id&&existing.appProperties?.[shareDocKey]===entry.id&&existing.appProperties?.bunko===key
  if(!managed||!await textMatches(existing,entry)){
   await guard()
   const meta={name:entry.name,mimeType:'text/plain',appProperties:{bunko:key,[shareBookKey]:book.id,[shareDocKey]:entry.id}}
   if(!existing)meta.parents=[parent]
   const result=await multipart(existing,meta,entry.text,'text/plain')
   if(!result.id)throw Error('共有TXTの保存を確認できません')
   kept.add(result.id)
  }else kept.add(existing.id)
 }
 // Only our own generated copies are eligible for recoverable removal.
 // An unrelated file, the JSON snapshot, or the ChatGPT inbox is never touched.
 for(const file of files){
  if(kept.has(file.id)||file.appProperties?.[shareBookKey]!==book.id)continue
  await guard()
  await drive('/'+file.id,'PATCH',JSON.stringify({trashed:true}))
 }
 await guard()
 if(!await textCopiesReady(await listTextCopies(parent,book.id),entries))
  throw Error('共有TXTの更新結果を確認できません。Driveと再同期してください')
 await guard()
 return entries.length
}
export async function syncLinks(b){
 const parent=(await locate(b.id))?.id
 if(!parent)return {ready:false,count:0,folderURL:null}
 const files=await listTextCopies(parent,b.id),entries=sharedEntries(b)
 return {ready:await textCopiesReady(files,entries),count:files.length,folderURL:'https://drive.google.com/drive/folders/'+parent}
}

// The editor creates this native Google Doc so its existing drive.file scope
// can read it. ChatGPT appends one JSON record per line via its Docs connector.
export async function chatgptInbox(b){
 const key=b.id+'-chatgpt-inbox-v1'
 const existing=await locate(key)
 if(existing)return existing.id
 return (await (await drive('','POST',JSON.stringify({
  name:'ChatGPT受信箱 — '+b.name,
  mimeType:'application/vnd.google-apps.document',
  parents:[await folder(b)],appProperties:{bunko:key}
 }))).json()).id
}
export async function readChatgptInbox(b){
 const id=await chatgptInbox(b)
 const text=await (await drive('/'+id+'/export?mimeType=text%2Fplain')).text()
 return parseChatgptInbox(text)
}
export function parseChatgptInbox(text){
 const items=[],seen=new Set()
 let invalid=0
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  if(!line.trim())continue
  try{
   const x=JSON.parse(line)
   if(!x||x.v!==1||typeof x.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x.id)||
    !['ref','memo','plot'].includes(x.kind)||typeof x.name!=='string'||!x.name.trim()||typeof x.text!=='string'||!x.text.trim())throw Error('形式が違います')
   const id=x.id.toLowerCase()
   if(seen.has(id))continue
   seen.add(id)
   items.push({id,kind:x.kind,name:x.name.trim().slice(0,180),text:x.text.replace(/\r\n?/g,'\n')})
  }catch{invalid++}
 }
 return {items,invalid}
}
