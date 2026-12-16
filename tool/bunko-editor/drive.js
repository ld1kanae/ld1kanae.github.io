// The access token lives only in this tab. Load Google sign-in on explicit request.
let token,expires,expiryTimer,clientScript,handlers,device,cycle,timer,poll,session=0
const seen=new Map(),uploaded=new Map()
const scope='https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/drive.file'
export const clientID=()=>localStorage.getItem('bunko:drive-client')||''
export function init(id,h){
 device=id;handlers=h
 window.addEventListener('online',()=>schedule(0))
 document.addEventListener('visibilitychange',()=>schedule(0))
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
export function redirectLogin(id,form){
 checkID(id)
 const state=crypto.randomUUID()
 sessionStorage.setItem(authKey,JSON.stringify({id,state,at:Date.now()}))
 ++attempt
 const query=new URLSearchParams({client_id:id,scope,state,response_type:'token',prompt:'select_account',redirect_uri:location.origin+location.pathname})
 if(!form)return location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+query)
 for(const field of form.querySelectorAll('input[type=hidden]'))field.remove()
 for(const [name,value] of query){
  const field=document.createElement('input')
  field.type='hidden';field.name=name;field.value=value;form.append(field)
 }
}
export function redirectResult(){
 const params=new URLSearchParams(location.hash.slice(1))
 if(!params.has('access_token')&&!params.has('error'))return null
 history.replaceState(null,'',location.pathname+location.search)
 const saved=JSON.parse(sessionStorage.getItem(authKey)||'null')
 sessionStorage.removeItem(authKey)
 return async()=>{
  if(!saved||!saved.state||params.get('state')!==saved.state||Date.now()-saved.at>600000)throw Error('認証を確認できません。もう一度接続してください')
  return accept(saved.id,Object.fromEntries(params),++attempt)
 }
}
async function accept(id,r,seq){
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
 if(!confirm(user.emailAddress+' のGoogle Driveと、この端末の本棚全体・資料・読書位置を相互に同期しますか？'))throw Error('接続を中止しました')
 localStorage.setItem('bunko:drive-owner',user.permissionId)
 localStorage.setItem('bunko:drive-client',id)
 token=r.access_token;expires=Date.now()+Number(r.expires_in||3600)*1000-15000
 expiryTimer=setTimeout(()=>disconnect('Driveの再接続が必要です'),expires-Date.now())
 poll=setInterval(()=>{if(!document.hidden&&!cycle)sync()},30000)
 sync()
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
    client_id:id,scope,include_granted_scopes:false,
    error_callback:e=>fail(({popup_failed_to_open:'認証画面を開けませんでした。このタブでのログインも利用できます。',popup_closed:'認証画面が閉じられました。'})[e.type]||'Googleログインを完了できませんでした'),
    callback:r=>{
     if(done||seq!==attempt)return
     done=true;clearTimeout(timeout);progress('Driveの接続先を確認中…')
     accept(id,r,seq).then(resolve,reject)
    }
   })
   login.requestAccessToken({prompt:'select_account'})
  }catch(e){fail(e.message)}
 })
}
export function disconnect(reason=''){
 attempt++;session++;clearInterval(poll);clearTimeout(timer);clearTimeout(expiryTimer)
 token=null;expires=0;cycle=null;seen.clear();uploaded.clear();handlers.state(reason)
}
export function schedule(delay=1800){
 if(!driveReady())return
 clearTimeout(timer);timer=setTimeout(sync,delay)
}
const version=b=>b.rev+':'+(b.markAt||0)
export const saved=b=>driveReady()&&uploaded.get(b.id)===version(b)
export function sync(){
 if(!driveReady())return
 if(cycle){schedule(700);return cycle}
 const turn=session
 cycle=exchange(turn).then(()=>{
  if(turn===session)handlers.state('同期済み')
 }).catch(e=>{
  if(turn===session)handlers.state('同期失敗',e.message)
 }).finally(()=>{if(turn===session)cycle=null})
 handlers.state('同期中')
 return cycle
}
async function list(){
 const files=[]
 let page=''
 do{
  const params=new URLSearchParams({spaces:'appDataFolder',q:"trashed=false and name contains 'bunko-v1-'",fields:'nextPageToken,files(id,name,appProperties,version)',pageSize:'1000'})
  if(page)params.set('pageToken',page)
  const data=await (await drive('?'+params)).json()
  files.push(...data.files);page=data.nextPageToken
 }while(page)
 return files
}
// Each device writes its own file. Concurrent saves cannot overwrite the other device's draft.
async function exchange(turn){
 const files=await list()
 const known=new Set()
 for(const f of files){
  if(turn!==session)return
  const p=f.appProperties
  if(!p?.book||!p?.revision)continue
  const key=p.book+'/'+p.revision
  known.add(key)
  if(seen.get(f.id)===f.version||handlers.books().some(b=>b.id===p.book&&version(b)===p.revision))continue
  const b=await (await drive('/'+f.id+'?alt=media')).json()
  if(turn!==session)return
  if(b.id!==p.book||version(b)!==p.revision)throw Error('別端末で更新中です。次回の同期で再取得します')
  handlers.receive(b)
  seen.set(f.id,f.version)
 }
 for(const b of [...handlers.books()]){
  if(turn!==session)return
  const rev=version(b),key=b.id+'/'+rev
  if(!known.has(key)){
   const name='bunko-v1-'+device+'-'+b.id+'.json'
   const existing=files.find(f=>f.name===name)
   const meta={name,appProperties:{book:b.id,revision:rev}}
   if(!existing)meta.parents=['appDataFolder']
   await multipart(existing,meta,JSON.stringify(b),'application/json')
  }
  if(turn===session)uploaded.set(b.id,rev)
 }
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
export const send=(b,d)=>write(b,b.id+'-'+d.id,d.name+'.txt',d.text)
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


