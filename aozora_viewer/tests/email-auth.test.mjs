import test from 'node:test';
import assert from 'node:assert/strict';
import {canAddPassword,emailAuthAction} from '../email-auth.js';
const sdk={
  signInWithEmailAndPassword:(...args)=>['login',...args],
  createUserWithEmailAndPassword:(...args)=>['register',...args],
  EmailAuthProvider:{credential:(email,password)=>({email,password})},
  linkWithCredential:(...args)=>['link',...args]
};
const creds={email:'reader@example.test',password:'sample-password'};
test('email sign-in and account creation use the existing auth instance',async()=>{
  const auth={currentUser:null};
  assert.deepEqual(await emailAuthAction(sdk,auth,{...creds,mode:'login'}),['login',auth,creds.email,creds.password]);
  assert.deepEqual(await emailAuthAction(sdk,auth,{...creds,mode:'register'}),['register',auth,creds.email,creds.password]);
});
test('a bound browser cannot accidentally create a replacement account',async()=>{
  await assert.rejects(emailAuthAction(sdk,{currentUser:null},{...creds,mode:'register',owner:'original'}));
});
test('adding a password links the authenticated user without replacing the UID',async()=>{
  const user={uid:'original',email:creds.email,providerData:[{providerId:'google.com'}]};
  const auth={currentUser:user};
  assert.equal(canAddPassword(user,'original'),true);
  assert.deepEqual(await emailAuthAction(sdk,auth,{...creds,mode:'link',uid:'original'}),['link',user,creds]);
  await assert.rejects(emailAuthAction(sdk,auth,{...creds,mode:'link',uid:'different'}));
  await assert.rejects(emailAuthAction(sdk,auth,{...creds,email:'other@example.test',mode:'link',uid:'original'}));
  assert.equal(canAddPassword({...user,providerData:[{providerId:'password'}]},'original'),false);
});
