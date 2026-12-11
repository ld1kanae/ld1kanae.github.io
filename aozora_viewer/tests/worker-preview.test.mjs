import test from 'node:test';import assert from 'node:assert/strict';
test('worker delivers readable text before a blocked automatic-ruby dictionary completes',async()=>{
 const messages=[];globalThis.self={postMessage:data=>messages.push(data)};let rejectDictionary;
 globalThis.fetch=()=>new Promise((_,reject)=>rejectDictionary=reject);await import('../worker.js?preview');
 const job=self.onmessage({data:{id:99,preview:true,raw:'檸檬\n梶井基次郎\n\n　檸檬を見た。\n底本：本',book:{title:'檸檬',author:'梶井基次郎',spelling:'新字新仮名'}}});
 assert.equal(messages[0].phase,'base');assert.equal(messages[0].blocks[0].text,'　檸檬を見た。');assert(messages[0].rubyPending);rejectDictionary(Error('dictionary blocked'));await job;assert(messages[1].error);assert.equal(messages[0].blocks[0].segments.map(s=>s.text).join(''),'　檸檬を見た。');
});
