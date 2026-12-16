// The existing Firebase UID owns the reader data, regardless of sign-in provider.
export function canAddPassword(user,uid){
  return !!(user && user.uid===uid && user.email &&
    !user.providerData.some(p=>p.providerId==='password'));
}
export async function emailAuthAction(sdk,auth,{mode,email,password,owner,uid}){
  email=email.trim();
  if(!email||!password)throw Error('メールアドレスとパスワードを入力してください。');
  if(mode==='link'){
    if(!canAddPassword(auth.currentUser,uid)||email!==auth.currentUser.email)
      throw Error('現在ログインしているアカウントにのみパスワードを追加できます。');
    return sdk.linkWithCredential(auth.currentUser,sdk.EmailAuthProvider.credential(email,password));
  }
  if(auth.currentUser)throw Error('先にログアウトしてください。');
  if(mode==='register'){
    if(owner)throw Error('このブラウザは既存のアカウントに紐づいています。新規登録ではなく、既存のアカウントでログインしてください。');
    return sdk.createUserWithEmailAndPassword(auth,email,password);
  }
  if(mode==='login')return sdk.signInWithEmailAndPassword(auth,email,password);
  throw Error('認証操作が正しくありません。');
}
