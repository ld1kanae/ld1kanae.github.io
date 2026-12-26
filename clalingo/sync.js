const cloud=(()=>{
 let auth,A,F,store,user,stop,ref,ready=false,loading=false
 let status='この端末に保存中',known=new Set(),inflight=new Set(),error=false
 function display(message){
  status=message
  const el=$('#syncStatus')
  if(el)el.textContent=status
 }
 function panel(){
  const extra=user?
   '<small>'+esc(user.email||'ログイン済み')+'</small>'+
   '<small>起動時と回答時に自動で同期します。</small>'+
   button('sync:file','旧版の記録（.txt）を取り込む','link')+
   '<input type="file" id="oldFile" accept=".txt,text/plain" hidden>'+
   '<div class="flex">'+button('sync:retry','再同期')+button('sync:logout','ログアウト')+'</div>':
   '<small>ログインすると、この端末の既存の回答・正誤・日付も自動で同期します。スマホとPCで同じGoogleアカウントを使ってください。</small>'+
   button('sync:login',auth?'Googleでログイン':'Firebaseに再接続','link')
  return '<section class="cloud"><b>履歴の同期</b><small id="syncStatus" role="status">'+esc(status)+'</small>'+extra+'</section>'
 }
 async function connect(){
  if(loading||auth)return
  loading=true
  display('Firebaseに接続中…')
  try{
   const res=await fetch('./firebase-config.json',{cache:'no-store'})
   if(!res.ok)throw Error()
   const config=await res.json()
   if(!config.projectId||!config.apiKey)throw Error()
   const sdk='https://www.gstatic.com/firebasejs/13.5.1/'
   const [app,a,f]=await Promise.all(['app','auth','firestore'].map(name=>import(sdk+'firebase-'+name+'.js')))
   A=a;F=f
   const instance=app.initializeApp(config)
   store=F.getFirestore(instance)
   auth=A.getAuth(instance)
   A.onAuthStateChanged(auth,change,()=>display('認証を確認できません。再読み込みしてください。'))
  }catch{display('未接続です。通信とFirebaseの設定を確認してください。')}
  finally{loading=false}
 }
 // Persist IDs before migration so a retry cannot duplicate a completed answer.
 function migrateGuest(uid){
  const local=loadDB('clalingo-v1')
  if(!local.log.length || (local.owner && local.owner!==uid))return
  local.owner=uid
  local.log.forEach((r,i)=>{
   r.id??=crypto.randomUUID()
   r.time??=Date.parse(r.date+'T12:00:00Z')-i
  })
  if(!local.log.every(validRecord))throw Error('Invalid local history')
  localStorage.setItem('clalingo-v1',JSON.stringify(local))
  mergeHistory(db,local.log)
  localStorage.setItem(key,JSON.stringify(db))
  // Keep device-only drafts and bookmarks. Never import these answers into another account.
  local.log=[];local.miss=[];local.removed=[]
  delete local.owner
  localStorage.setItem('clalingo-v1',JSON.stringify(local))
 }
 function change(next){
  if(user||next){
   stop?.();ref=null
   ready=false;known=new Set();inflight=new Set();error=false
   user=next
   key=user?'clalingo-v1:'+user.uid:'clalingo-v1'
   db=loadDB(key)
   run=null
   if(dlg.open)dlg.close()
  }
  if(!next){
   display('この端末のみ')
   if(!run)screen()
   return
  }
  try{migrateGuest(next.uid)}catch{
   $('#notice').textContent='端末の履歴を移行できませんでした。空き容量を確認して再読み込みしてください。'
  }
  listen()
  screen()
 }
 function listen(){
  stop?.();ref=null
  ready=false;error=false;inflight=new Set()
  display('同期中…')
  const collection=ref=F.collection(store,'clalingo',user.uid,'answers')
  stop=F.onSnapshot(collection,{includeMetadataChanges:true},snapshot=>{
   if(collection!==ref||!user)return
   if(snapshot.metadata.hasPendingWrites)return
   const rows=snapshot.docs.map(d=>({...d.data(),id:d.id}))
   if(!snapshot.metadata.fromCache){
    known=new Set(rows.map(r=>r.deleted?'del_'+r.id:r.id))
    ready=true
   }
   mergeHistory(db,rows)
   save()
   if(snapshot.metadata.fromCache)display('端末に保存済み・接続待ち')
   if(!run){
    const y=window.scrollY
    screen()
    window.scrollTo(0,y)
   }
  },()=>{ready=false;display('同期失敗。Firestoreの設定を確認して再同期してください。')})
 }
 function flush(){
  if(!ready||!user)return
  const current=ref
  function write(id,data,token){
   if(known.has(token)||inflight.has(token))return
   inflight.add(token)
   Promise.resolve().then(()=>F.setDoc(F.doc(current,id),data)).then(()=>{
    if(current===ref)known.add(token)
   }).catch(()=>{if(current===ref)error=true}).finally(()=>{
    if(current!==ref)return
    inflight.delete(token)
    report()
   })
  }
  for(const {id,i,answer,ok,date,time} of db.log)write(id,{i,answer,ok,date,time},id)
  for(const id of db.removed||[])write(id,{deleted:true},'del_'+id)
  report()
 }
 function report(){
  display(error?'未送信の履歴があります。再同期してください。':!navigator.onLine?'端末に保存済み・接続待ち':inflight.size?'同期中…':'同期済み')
 }
 async function add(rows){
  const owner=user
  await identifyLegacy(rows.filter(r=>!r.id))
  if(user!==owner||!owner)return
  const fresh=rows.filter(r=>!db.log.some(v=>v.id===r.id)&&!db.removed?.includes(r.id))
  if(!fresh.length)return alert('新たに追加する記録はありません。')
  if(!confirm(owner.email+' に回答を含む履歴を'+fresh.length+'件追加しますか？'))return
  mergeHistory(db,fresh)
  save();screen()
 }
 async function act(action){
  try{
   if(action==='login'){
    if(!auth)return connect()
    await A.signInWithPopup(auth,new A.GoogleAuthProvider())
   }
   if(action==='logout')await A.signOut(auth)
   if(action==='retry')listen()
   if(action==='file'){
    const input=$('#oldFile')
    input.onchange=async()=>{
     try{if(input.files[0])await add(legacyRows(await input.files[0].text()))}
     catch{alert('旧版の「全記録を保存」で出力したテキストを確認してください。')}
     input.value=''
    }
    input.click()
   }
  }catch(e){display('処理を完了できませんでした。'+(e.code||'再度お試しください。'))}
 }
 window.addEventListener('online',()=>user?listen():connect())
 window.addEventListener('offline',()=>user&&display('端末に保存済み・接続待ち'))
 return {connect,panel,act,flush}
})()
