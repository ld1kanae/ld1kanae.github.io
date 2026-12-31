import test from 'node:test';
import assert from 'node:assert/strict';
import {installNavigation} from '../navigation.js';

function browser(url='https://reader.example/aozora_viewer/',{external=true}={}){
  const events=new Map(),timers=new Map(),stack=external?[{state:null,url:'https://other.example/'}]:[];
  stack.push({state:null,url});let index=stack.length-1,timerId=0,left=0;
  const win={location:new URL(url),document:{visibilityState:'visible',addEventListener:(name,fn)=>events.set(name,fn)},
    addEventListener:(name,fn)=>events.set(name,fn),setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id)};
  function move(i){if(i<0){left++;return;}if(i>=stack.length)return;index=i;win.location=new URL(stack[i].url);if(!win.location.href.startsWith('https://reader.example/')){left++;return;}events.get('popstate')?.({state:stack[i].state});}
  win.history={get state(){return stack[index].state;},get length(){return stack.length;},
    pushState(state,_,url){stack.splice(index+1);stack.push({state,url:String(url)});index++;win.location=new URL(url);},
    replaceState(state,_,url){stack[index]={state,url:String(url)};win.location=new URL(url);},back:()=>move(index-1),forward:()=>move(index+1)};
  return {win,get left(){return left;},emit:name=>events.get(name)?.({}),expire:()=>{for(const fn of [...timers.values()])fn();},stack};
}
function app(b,initialWork=null){
  const calls=[];let overlay=false;
  const nav=installNavigation(b.win,{initialWork,onHome:()=>calls.push('home'),onWork:id=>calls.push(id),onExitPrompt:()=>calls.push('exit prompt'),dismissOverlay:()=>{if(!overlay)return false;overlay=false;calls.push('close dialog');return true;}});
  return {nav,calls,set overlay(value){overlay=value;}};
}
test('Back returns from a work to home; only two further Back presses leave',()=>{
  for(const external of [true,false]){
    const b=browser(undefined,{external}),a=app(b);a.nav.open(624);
    b.win.history.back();assert.deepEqual(a.calls,[624,'home']);assert.equal(b.left,0);assert.equal(b.win.location.search,'');
    b.win.history.back();assert.deepEqual(a.calls.slice(-2),['home','exit prompt']);assert.equal(b.left,0);
    b.win.history.back();assert.equal(b.left,1);
  }
});
test('launching or restoring directly in a work still has home below it',()=>{
  const b=browser('https://reader.example/aozora_viewer/?work=624'),a=app(b,624);
  const length=b.win.history.length;app(b,624);assert.equal(b.win.history.length,length,'reload must not grow history');
  b.win.history.back();assert.equal(b.win.history.state.screen,'home');assert.equal(b.left,0);
  b.win.history.forward();assert.equal(b.win.location.search,'?work=624');
  a.nav.home();assert.equal(b.win.history.state.screen,'home');
});
test('expiry, interaction and backgrounding cancel the pending exit',()=>{
  for(const reset of [b=>b.expire(),b=>b.emit('pointerdown'),b=>b.emit('keydown'),b=>{b.win.document.visibilityState='hidden';b.emit('visibilitychange');},b=>b.emit('pageshow')]){
    const b=browser(),a=app(b);b.win.history.back();reset(b);assert.equal(b.win.history.state.screen,'home');
    b.win.history.back();assert.equal(b.left,0);assert.equal(a.calls.filter(c=>c==='exit prompt').length,2);
  }
});
test('opening a work after an exit prompt restores the guard and preserves other URL parameters',()=>{
  const b=browser('https://reader.example/aozora_viewer/?keep=1'),a=app(b);b.win.history.back();a.nav.open(624);
  assert.equal(b.win.location.search,'?keep=1&work=624');b.win.history.back();assert.equal(b.win.location.search,'?keep=1');
  b.win.history.back();assert.equal(b.left,0);b.win.history.back();assert.equal(b.left,1);
});
test('Back dismisses a dialog first on browsers without native modal Back handling',()=>{
  const b=browser(),a=app(b);a.nav.open(624);a.overlay=true;b.win.history.back();assert.equal(a.calls.at(-1),'close dialog');assert.equal(b.win.location.search,'?work=624');
  b.win.history.back();assert.equal(a.calls.at(-1),'home');a.overlay=true;b.win.history.back();assert.equal(a.calls.at(-1),'close dialog');assert.equal(b.win.history.state.screen,'home');
});
test('confirmed exit passes through history left by older app versions',()=>{
  const b=browser();b.win.history.pushState({},'','https://reader.example/aozora_viewer/?work=1');b.win.history.pushState({},'','https://reader.example/aozora_viewer/?work=624');
  const a=app(b,624);b.win.history.back();assert.equal(a.calls.at(-1),'home');b.win.history.back();assert.equal(a.calls.at(-1),'exit prompt');b.win.history.back();assert.equal(b.left,1);
});
