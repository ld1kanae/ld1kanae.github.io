// Firebase Auth + Realtime Database. The SDK is loaded only after setup.
const key='bunko:rtdb-v1',binding='bunko:rtdb-account'
export const settings=()=>localStorage.getItem(key)||''
export function configure(raw){
 const c=JSON.parse(raw.trim().replace(/^const\s+firebaseConfig\s*=\s*/,'').replace(/;\s*$/,'').replace(/([{,]\s*)(\w+)\s*:/g,'$1"$2":').replace(/,\s*}$/,'}'))
 const {apiKey,projectId,databaseURL,appId,authDomain}=c
 if(!apiKey||!projectId||!appId||c.private_key||authDomain!==projectId+'.firebaseapp.com'||
 !/^https:\/\/[\w-]+(?:\.[\w-]+)?\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(databaseURL))throw Error('Web アプリの設定と databaseURL を確認してください')
 localStorage.setItem(key,JSON.stringify({apiKey,projectId,databaseURL,appId,authDomain}))
}
let A,D,auth,db,device,h,root,user,ready=false,online=false,stops=[],epoch=0
const sent=new Map(),sending=new Map(),queued=new Map(),failed=new Map()
let readError=''
const version=b=>b.rev+':'+(b.markAt||0)
export const account=()=>user?.email
export const saved=b=>sent.get(b.id)===version(b)
export const connected=()=>online&&ready
export const busy=()=>sending.size>0
export const problem=b=>failed.get(b.id)?.version===version(b)?failed.get(b.id).message:''
export const retryable=()=>!!user&&online&&!busy()&&(ready||!!readError)
export async function init(id,handlers){
 device=id;h=handlers
 if(!settings())return
 const base='https://www.gstatic.com/firebasejs/13.5.1/firebase-'
 const [F,a,d]=await Promise.all(['app','auth','database'].map(name=>import(base+name+'.js')))
 A=a;D=d
 const app=F.initializeApp(JSON.parse(settings()),'bunko-editor')
 db=D.getDatabase(app);auth=A.getAuth(app)
 await A.setPersistence(auth,A.browserLocalPersistence)
 A.onAuthStateChanged(auth,async u=>{
  stop()
  if(!u){h.state('未接続');return}
  const owner=app.options.projectId+'/'+u.uid
  if(localStorage.getItem(binding)&&localStorage.getItem(binding)!==owner){
   await A.signOut(auth);h.state('以前と同じアカウントで接続してください');return
  }
  if(!localStorage.getItem(binding)&&!confirm(u.email+' とこの端末の本棚全体を同期しますか？')){
   await A.signOut(auth);return
  }
  localStorage.setItem(binding,owner)
  user=u;root='bunko/'+u.uid+'/copies'
  listen()
 })
}
export async function login(email,password){
 if(!auth)throw Error('Firebaseを読み込めません。接続設定と通信を確認してください')
 await A.signInWithEmailAndPassword(auth,email,password)
}
export async function logout(){stop();await A.signOut(auth)}
function stop(){
 epoch++;stops.forEach(off=>off());stops=[]
 ready=online=false;user=null;sent.clear();sending.clear();queued.clear();failed.clear();readError=''
}
function listen(){
 const generation=epoch,ref=D.ref(db,root)
 const error=e=>{if(epoch===generation){readError=e.code||'読み込みエラー';ready=false;report()}}
 h.state('接続中')
 stops.push(D.onValue(D.ref(db,'.info/connected'),s=>{
  if(generation!==epoch)return
  online=s.val()===true
  if(!online)h.state('オフライン')
  else if(ready)sync()
  else report()
 }))
 // Each device writes to its own slot so offline edits never overwrite another device's copy.
 function accept(s){
  if(generation!==epoch)return
  try{
   const b=JSON.parse(s.val())
   if(s.key===device+'_'+b.id&&sending.get(b.id)===version(b))return
   h.receive(b)
   if(ready)sync()
  }catch{h.state('同期データを読み込めません')}
 }
 stops.push(D.onChildAdded(ref,accept,error),D.onChildChanged(ref,accept,error))
 stops.push(D.onValue(ref,()=>{
  if(epoch!==generation)return
  readError='';ready=true;sync()
 },error,{onlyOnce:true}))
}
export async function refresh(){
 if(!connected())return
 const generation=epoch
 let timeout
 try{
  const snapshot=await Promise.race([
   D.get(D.ref(db,root)),
   new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Firebase timeout')),15000)})
  ])
  if(generation!==epoch||!connected())return
  snapshot.forEach(child=>{
   const b=JSON.parse(child.val())
   if(child.key===device+'_'+b.id&&sending.get(b.id)===version(b))return
   h.receive(b)
  })
 }finally{
  clearTimeout(timeout)
  if(generation===epoch&&connected())sync()
 }
}
export function sync(){
 if(!ready){report();return}
 for(const b of h.books())schedule(b)
 report()
}
// Restart a failed subscription without changing the authenticated account.
export function retry(){
 if(!retryable())return
 if(readError){
  epoch++;stops.forEach(off=>off());stops=[]
  ready=online=false;readError='';queued.clear();sent.clear();failed.clear()
  listen()
 }else sync()
}
function report(){
 const error=h.books().map(problem).find(Boolean)
 h.state(!online?'オフライン':readError?'同期失敗 '+readError:!ready?'接続中':sending.size?'同期中':error?'同期失敗 '+error:h.books().every(saved)?'同期済み':'同期待ち')
}
export async function schedule(b){
 if(!ready||!online||saved(b))return
 if(sending.has(b.id)){queued.set(b.id,true);return}
 const generation=epoch,v=version(b)
 failed.delete(b.id);sending.set(b.id,v);report()
 try{
  await D.set(D.ref(db,root+'/'+device+'_'+b.id),JSON.stringify(b))
  if(generation!==epoch)return
  sent.set(b.id,v);sending.delete(b.id);failed.delete(b.id)
  if(queued.delete(b.id)){
   const latest=h.books().find(x=>x.id===b.id)
   if(latest)schedule(latest)
  }
  report()
 }catch(e){
  if(generation!==epoch)return
  sending.delete(b.id);queued.delete(b.id)
  failed.set(b.id,{version:v,message:e.code||'書き込みエラー'});report()
 }
}
