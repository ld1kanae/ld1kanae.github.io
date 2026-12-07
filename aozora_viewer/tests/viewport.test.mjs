import test from 'node:test';import assert from 'node:assert/strict';import {installViewport} from '../viewport.js';
function setup(visual=true){
 const win=new EventTarget(),doc=new EventTarget(),vv=visual?new EventTarget():null,properties=new Map(),frames=new Map();let id=0,changes=0;
 Object.assign(win,{innerHeight:800,innerWidth:390,document:doc,visualViewport:vv,requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:i=>frames.delete(i)});
 if(vv)Object.assign(vv,{height:800,width:390,offsetTop:0,scale:1});
 const root={style:{setProperty:(key,value)=>properties.set(key,value)}},controller=installViewport(win,root,()=>changes++);
 const flush=()=>{const pending=[...frames.values()];frames.clear();for(const fn of pending)fn();};return {win,doc,vv,root,controller,properties,flush,get changes(){return changes;}};
}
test('keyboard close expands the entire app even when window.resize never fires',()=>{
 const v=setup();assert.equal(v.changes,0,'initial sizing must not reset a restored reading position');v.vv.height=460;v.vv.dispatchEvent(new Event('resize'));v.flush();assert.equal(v.properties.get('--app-height'),'460px');
 v.vv.height=840;v.vv.dispatchEvent(new Event('resize'));v.flush();assert.equal(v.properties.get('--app-height'),'840px');assert.equal(v.win.innerHeight,800);v.controller.dispose();
});
test('browser bars and visual panning update the visible height and top, without intercepting pinch zoom',()=>{
 const v=setup();v.vv.height=860;v.vv.offsetTop=18;v.vv.dispatchEvent(new Event('scroll'));v.flush();assert.equal(v.properties.get('--app-height'),'860px');assert.equal(v.properties.get('--app-top'),'18px');
 const previous=v.changes;v.vv.scale=2;v.vv.height=430;v.vv.dispatchEvent(new Event('resize'));v.flush();assert.equal(v.changes,previous);assert.equal(v.properties.get('--app-height'),'860px');
 v.vv.scale=1;v.vv.height=860;v.vv.offsetTop=0;v.doc.dispatchEvent(new Event('focusout'));v.flush();assert.equal(v.properties.get('--app-top'),'0px');v.controller.dispose();
});
test('window-only browsers, orientation changes and restored pages update without accumulating listeners',()=>{
 const v=setup(false);v.win.innerHeight=390;v.win.innerWidth=840;v.win.dispatchEvent(new Event('resize'));v.win.dispatchEvent(new Event('pageshow'));v.flush();assert.equal(v.properties.get('--app-height'),'390px');assert.equal(v.changes,1);
 v.controller.dispose();v.win.innerHeight=900;v.win.dispatchEvent(new Event('resize'));v.flush();assert.equal(v.properties.get('--app-height'),'390px');
});
