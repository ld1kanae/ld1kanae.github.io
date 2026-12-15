// Firebase Web app configuration is local to this browser. No service credentials.
const cdn='https://www.gstatic.com/firebasejs/11.10.0/firebase-'
let auth,db,A,D,user,callbacks,token,expires,app
const sending=new Map(),retired=new WeakSet()
export function retire(b){retired.add(b);clearTimeout(timers.get(b.id))}
const timers=new Map(),busy=new Set(),waiting=new Set()
export const connected=()=>user?.email
export const available=b=>!!user&&(!b.owner||b.owner===user.uid)
export const config=()=>localStorage.getItem('bunko:firebase')||''
export async function init(cb){
 callbacks=cb
 if(!config())return
 const settings=JSON.parse(config())
 if(!/^https:\/\/[\w.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(settings.databaseURL)||!/^[-\w]+\.firebaseapp\.com$/.test(settings.authDomain))throw Error('FirebaseのdatabaseURLまたはauthDomainを確認してください')
 const F=await import(cdn+'app.js')
 A=await import(cdn+'auth.js');D=await import(cdn+'database.js')
 app=F.initializeApp(settings);auth=A.getAuth(app);db=D.getDatabase(app)
 await auth.authStateReady()
 if(auth.currentUser)start(auth.currentUser)
}
const ref=path=>D.ref(db,'bunko/'+user.uid+'/'+path)
function start(u){
 if(user)return
 user=u
 const error=()=>callbacks.error('同期できません。接続設定と権限を確認してください')
 for(const [path,handler] of [['books',callbacks.receive],['marks',callbacks.point]]){
  const listen=s=>{if(path==="books"&&s.val()?.rev===sending.get(s.key))return;try{handler(s.key,JSON.parse(s.val().data),user.uid)}catch{error()}}
  D.onChildAdded(ref(path),listen,error);D.onChildChanged(ref(path),listen,error)
 }
 callbacks.ready(user.uid)
}
export async function login(){
 if(!auth)throw Error('Firebase設定を保存し、接続を確認してください')
 const result=await A.signInWithPopup(auth,new A.GoogleAuthProvider())
 start(result.user)
}
export async function logout(){
 if(auth)await A.signOut(auth)
 location.reload()
}
export function schedule(b,delay=1300){
 if(retired.has(b)||!user||b.owner&&b.owner!==user.uid)return
 clearTimeout(timers.get(b.id));timers.set(b.id,setTimeout(()=>flush(b),delay))
}
export async function flush(b){
 if(retired.has(b)||!user||b.owner&&b.owner!==user.uid)return
 if(busy.has(b.id)){waiting.add(b.id);return}
 busy.add(b.id)
 try{
  if(b.dirty){
   const {owner,base,dirty,mark,markAt,markDirty,...payload}=b
   const data=JSON.stringify(payload),rev=b.rev
   sending.set(b.id,rev)
   const result=await D.runTransaction(ref('books/'+b.id),old=>{
    if(old&&old.rev!==base&&old.rev!==rev)return
    return {rev,data}
   },{applyLocally:false})
   if(retired.has(b))return
   if(!result.committed){
    callbacks.receive(b.id,JSON.parse(result.snapshot.val().data),user.uid)
    return
   }
   b.base=rev;b.owner=user.uid;b.dirty=b.rev!==rev
   callbacks.saved(b)
  }
  if(b.markDirty){
   const at=b.markAt,data=JSON.stringify({at,mark:b.mark})
   const outcome=await D.runTransaction(ref('marks/'+b.id),old=>old&&old.at>at?undefined:{at,data},{applyLocally:false})
   if(retired.has(b))return
   if(at===b.markAt)b.markDirty=false
   if(!outcome.committed)callbacks.point(b.id,JSON.parse(outcome.snapshot.val().data),user.uid)
   callbacks.saved(b)
  }
 }catch{callbacks.error('同期失敗。原稿は端末に保持しています')}
 finally{sending.delete(b.id);busy.delete(b.id);if(waiting.delete(b.id))schedule(b,100)}
}
export async function authorize(){
 if(!user)throw Error('先に同期設定でログインしてください')
 const provider=new A.GoogleAuthProvider()
 provider.addScope('https://www.googleapis.com/auth/drive.file')
 provider.setCustomParameters({login_hint:user.email})
 const result=await A.reauthenticateWithPopup(user,provider)
 token=A.GoogleAuthProvider.credentialFromResult(result).accessToken;expires=Date.now()+3300000
}
export const driveReady=()=>token&&Date.now()<expires
async function drive(path,method='GET',body,upload=false){
 if(!driveReady())throw Error('Driveに再接続してください')
 const r=await fetch('https://www.googleapis.com/'+(upload?'upload/':'')+'drive/v3/files'+path,{
  method,body,headers:{Authorization:'Bearer '+token,...(body&&!upload?{'Content-Type':'application/json'}:{})}
 })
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
 const boundary='bunko-'+crypto.randomUUID()
 const form=new Blob([
  '--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',
  JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n',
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

