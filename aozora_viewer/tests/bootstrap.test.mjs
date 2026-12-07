import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs/promises';
const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8'),source=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
async function start(saved=new Map(),url='https://reader.example/aozora_viewer/?work=624'){
 const replaced=[],deleted=[],timers=[],state={hidden:false,children:[],replaceChildren(){this.children=[];},append(...nodes){this.children.push(...nodes);}},button={};
 const location={href:url,replace:u=>{location.href=u;replaced.push(u);},reload:()=>replaced.push('reload')};const window={};
 const context=vm.createContext({window,location,URL,Date,navigator:{},sessionStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},history:{replaceState:(_,__,url)=>location.href=String(url)},document:{getElementById:id=>id==='state'?state:button,createElement:()=>({})},caches:{keys:async()=>['aozora-viewer-shell-old','aozora-kuromoji-0.1.2'],delete:async k=>deleted.push(k)},setTimeout:fn=>timers.push(fn),clearTimeout:()=>{}});
 new vm.Script(source,{importModuleDynamically:()=>Promise.reject(Error('missing module'))}).runInContext(context);await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));return{replaced,deleted,state,window,saved};
}
test('missing startup code automatically repairs only the shell, retaining the selected work',async()=>{
 const b=await start();assert.equal(b.replaced.length,1);assert.equal(new URL(b.replaced[0]).searchParams.get('work'),'624');assert(new URL(b.replaced[0]).searchParams.has('_recover'));assert.deepEqual(b.deleted,['aozora-viewer-shell-old']);
});
test('startup repair does not loop indefinitely and offers manual retry',async()=>{
 const saved=new Map([['aozora:boot-recovery','1']]),b=await start(saved);assert.equal(b.replaced.length,0);assert.match(b.state.children[0].textContent,/通信状態/);assert.equal(b.state.children[1].textContent,'再読み込み');
 b.state.children[1].onclick();await new Promise(r=>setImmediate(r));assert.equal(b.replaced.length,1);
});
