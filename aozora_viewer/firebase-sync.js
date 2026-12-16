import {firebaseConfig,sdkBase} from './firebase-config.js';
import {itemIds,itemPoint,changes,project} from './sync-model.js';
import {exportPersonal,applyRemotePersonal,subscribePersonal} from './user-data.js';
import {canAddPassword,emailAuthAction} from './email-auth.js';

// The journal is independent of the book cache. Keep it even while signed out.
// One browser profile is deliberately bound to one Firebase UID so a second
// account cannot accidentally inherit the first account's local data.
const OWNER='aozora:sync:owner', PREFIX='aozora:sync:pending:';
const readOwner=()=>localStorage.getItem(OWNER);
function pending(uid) {
  const rows=[];
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(!key?.startsWith(PREFIX+uid+':'))continue;
    const row=JSON.parse(localStorage.getItem(key));
    if(row && itemPoint(row.id) && typeof row.present==='boolean' && typeof row.token==='string') rows.push({key,...row});
  }
  return rows;
}
function enqueue(uid,id,present,seed=false) {
  const key=PREFIX+uid+':'+id;
  if(seed && localStorage.getItem(key)!==null)return;
  localStorage.setItem(key,JSON.stringify({id,present,seed,token:crypto.randomUUID()}));
}
export function startFirebaseSync({status,button,retry,emailForm,emailInput,passwordInput,emailLogin,emailRegister,emailLink,onChange}) {
  let sdk, loading, auth, db, uid=null, stop=null, generation=0, flushing=false, blocked=false, confirmed=null, snapshotVersion=0, retryTimer;
  let authBusy=false;
  const say=message=>{status.textContent=message;};
  const errorText=e=>e?.code || e?.message || 'unknown';
  const still=(id,g)=>uid===id&&generation===g;
  const refreshButton=()=>{
    const user=auth?.currentUser,link=canAddPassword(user,uid);
    button.textContent=user?'ログアウト':'Googleでログイン';
    button.disabled=authBusy||!!loading;
    emailForm.hidden=!!user&&!link;
    emailInput.readOnly=!!link;
    emailInput.autocomplete=link?'email':'username';
    passwordInput.autocomplete=link?'new-password':'current-password';
    if(link)emailInput.value=user.email;
    emailLogin.hidden=!!user;emailRegister.hidden=!!user;emailLink.hidden=!link;
    for(const control of [emailLogin,emailRegister,emailLink,emailInput,passwordInput])control.disabled=authBusy||!!loading;
  };
  const fail=e=>say('同期できませんでした（'+errorText(e)+'）。端末内の保存は継続します。');
  function journalError(e){blocked=true;fail(e);say('同期用の保存領域に書き込めません。クラウドからの上書きを停止しました。');}
  subscribePersonal((key,before,after)=>{
    try{
      const owner=readOwner();if(!owner)return;
      for(const row of changes(key,before,after))enqueue(owner,row.id,row.present);
      if(uid===owner)void pump();
      else say('未ログイン：変更は端末に保存され、同じアカウントでの再ログイン後に同期します。');
    }catch(e){journalError(e);}
  });
  function apply(snapshot,id,g) {
    if(!still(id,g)||blocked||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites||pending(id).length)return;
    const items=new Map();
    for(const d of snapshot.docs){
      const v=d.data();
      if(!itemPoint(d.id)||typeof v.present!=='boolean')throw Error('クラウドの保存データの形式が正しくありません');
      items.set(d.id,v);
    }
    const current=exportPersonal().values, next=project(items,current);
    let changed=false;
    for(const [key,value] of Object.entries(next)){
      if(JSON.stringify(current[key]||[])===JSON.stringify(value))continue;
      applyRemotePersonal(key,value);changed=true;
    }
    if(changed)onChange();
    say('同期済み：'+(auth.currentUser?.email||'ログイン中のアカウント'));
  }
  async function pump() {
    if(!uid||blocked||flushing||!sdk)return;
    const id=uid,g=generation;flushing=true;let completed=false;
    try{
      if(!still(id,g)||readOwner()!==id)return;
      const coll=sdk.collection(db,'users',id,'readerItems');
      let rows=pending(id);
      if(rows.length){
        say('同期中…');
        // Transactional seed does not resurrect a tombstone left by another device.
        // Ordinary changes use a unique token so retries of the same last write are harmless.
        while(rows.length&&still(id,g)&&!blocked){
          for(const row of rows){
            if(!still(id,g)||blocked)break;
            if(JSON.parse(localStorage.getItem(row.key))?.token!==row.token)continue;
            const ref=sdk.doc(coll,row.id);
            await sdk.runTransaction(db,async tx=>{
              const existing=await tx.get(ref);
              if(!still(id,g))throw Error('ログイン状態が変更されました');
              if((row.seed&&existing.exists())||existing.data()?.token===row.token)return;
              tx.set(ref,{present:row.present,token:row.token});
            });
            if(!still(id,g))return;
            if(JSON.parse(localStorage.getItem(row.key))?.token===row.token)localStorage.removeItem(row.key);
          }
          rows=pending(id);
        }
        if(still(id,g)&&!blocked){
          // Fetch after acknowledged writes; never apply a cached empty snapshot.
          const version=snapshotVersion;
          const snapshot=await sdk.getDocsFromServer(coll);
          if(still(id,g)&&version===snapshotVersion)confirmed=snapshot;
        }
      }
      if(confirmed&&still(id,g))apply(confirmed,id,g);
      completed=true;
    }catch(e){if(still(id,g)){fail(e);clearTimeout(retryTimer);retryTimer=setTimeout(()=>void pump(),15000);}}
    finally{
      flushing=false;
      if(uid&&(uid!==id||generation!==g))void pump();
      else if(completed&&still(id,g)&&!blocked){try{if(pending(id).length)void pump();}catch(e){journalError(e);}}
    }
  }
  function connected(user) {
    generation++;stop?.();stop=null;confirmed=null;uid=null;clearTimeout(retryTimer);refreshButton();
    if(!user){say('未ログイン（端末内の保存は利用できます）');return;}
    try{
      const owner=readOwner();
      if(owner&&owner!==user.uid){say('このブラウザに紐づいたアカウントでログインしてください。データは転送していません。');return;}
      if(!owner){
        for(const [key,values] of Object.entries(exportPersonal().values))
          for(const id of itemIds(key,values))enqueue(user.uid,id,true,true);
        localStorage.setItem(OWNER,user.uid);
      }
      uid=user.uid;refreshButton();
      const id=uid,g=generation,coll=sdk.collection(db,'users',id,'readerItems');
      say('同期準備中…');
      stop=sdk.onSnapshot(coll,{includeMetadataChanges:true},snapshot=>{
        if(!still(id,g))return;
        snapshotVersion++;
        if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){confirmed=null;say('オフラインまたは同期中（端末内に保存）');return;}
        confirmed=snapshot;void pump();
      },e=>{if(still(id,g)){confirmed=null;fail(e);}});
      void pump();
    }catch(e){journalError(e);}
  }
  async function load(){
    if(sdk)return;
    if(loading)return loading;
    button.disabled=true;for(const control of [emailLogin,emailRegister,emailLink,emailInput,passwordInput])control.disabled=true;say('同期機能を読み込んでいます…');
    loading=(async()=>{
      try{
        const [appApi,authApi,storeApi]=await Promise.all([
          import(sdkBase+'firebase-app.js'),import(sdkBase+'firebase-auth.js'),import(sdkBase+'firebase-firestore.js')
        ]);
        const app=appApi.getApps().find(a=>a.name==='aozora-sync')||appApi.initializeApp(firebaseConfig,'aozora-sync');
        auth=authApi.getAuth(app);db=storeApi.getFirestore(app);
        sdk={...authApi,...storeApi};
        await auth.authStateReady();
        sdk.onAuthStateChanged(auth,connected,fail);
      }catch(e){sdk=null;fail(e);}
      finally{loading=null;refreshButton();}
    })();
    return loading;
  }
  button.onclick=async()=>{
    if(!sdk){await load();return;}
    if(authBusy)return;
    authBusy=true;refreshButton();
    try{
      if(auth.currentUser){await sdk.signOut(auth);emailInput.value='';passwordInput.value='';}
      else await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());
    }catch(e){fail(e);}
    finally{authBusy=false;refreshButton();}
  };
  async function submitEmail(mode){
    if(authBusy||loading)return;
    if(!emailForm.reportValidity())return;
    const email=emailInput.value,password=passwordInput.value;
    authBusy=true;refreshButton();
    try{
      if(!sdk)await load();
      if(!sdk)throw Error('認証機能を読み込めませんでした。');
      await emailAuthAction(sdk,auth,{mode,email,password,owner:readOwner(),uid});
      if(mode==='link')say('同じアカウントにメール・パスワード認証を追加しました。');
    }catch(e){
      const messages={
        'auth/invalid-credential':'メールアドレスまたはパスワードを確認してください。',
        'auth/wrong-password':'メールアドレスまたはパスワードを確認してください。',
        'auth/user-not-found':'メールアドレスまたはパスワードを確認してください。',
        'auth/email-already-in-use':'このメールアドレスは登録済みです。既存の認証方法でログインしてください。',
        'auth/weak-password':'Firebaseのパスワード要件を満たしてください。',
        'auth/operation-not-allowed':'Firebase Consoleでメール/パスワード認証を有効にしてください。',
        'auth/requires-recent-login':'一度ログアウトし、元の認証方法で再ログインしてください。',
        'auth/credential-already-in-use':'この認証情報は別のアカウントで使用されています。データの統合は行いません。',
        'auth/provider-already-linked':'この認証方法は既に追加されています。',
        'auth/network-request-failed':'ネットワーク接続を確認してください。'
      };
      say('認証できませんでした：'+(messages[e?.code]||errorText(e)));
    }finally{passwordInput.value='';authBusy=false;refreshButton();}
  }
  emailForm.addEventListener('submit',event=>{event.preventDefault();void submitEmail(auth?.currentUser?'link':event.submitter===emailRegister?'register':'login');});
  retry.onclick=()=>{
    if(!sdk){void load();return;}
    if(auth.currentUser&&!blocked)connected(auth.currentUser);
    else if(blocked)say('保存領域を利用できる状態でページを再読み込みしてください。');
    else say('Googleまたはメールアドレスでログインしてください。');
  };
  window.addEventListener('online',()=>{if(uid)void pump();else if(!sdk)void load();});
  window.addEventListener('storage',event=>{
    if(event.key?.startsWith(PREFIX)&&uid)void pump();
  });
  // Avoid loading external SDKs in test / local previews; login can still load it.
  refreshButton();
  if(location.hostname==='ld1kanae.github.io')void load();
}
