import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';
const get=name=>fs.readFile(new URL('../'+name,import.meta.url));
test('PWA manifest points to a standalone viewer and valid PNG icon dimensions',async()=>{
  const m=JSON.parse(await get('manifest.webmanifest'));assert.equal(m.display,'standalone');assert.equal(m.scope,'./');assert.equal(m.start_url,'./');
  for(const i of m.icons){const p=await get(i.src);assert.equal(p.subarray(0,8).toString('hex'),'89504e470d0a1a0a');const [w,h]=i.sizes.split('x').map(Number);assert.equal(p.readUInt32BE(16),w);assert.equal(p.readUInt32BE(20),h);}
});
test('manifest, touch icon and cached shell use the same paths',async()=>{
  const html=(await get('index.html')).toString(),sw=(await get('sw.js')).toString();
  for(const path of ['manifest.webmanifest','icons/icon-180.png']){assert(html.includes('./'+path));assert(sw.includes('./'+path));}
  for(const path of ['icons/icon-192.png','icons/icon-512.png'])assert(sw.includes('./'+path));
  assert(html.includes('20261216-sync-5-name-startup-ranking-preview-history-favicon-more-500'));assert(sw.includes('20261216-sync-5-name-startup-ranking-preview-history-favicon-more-500'));
});


test('web favicon uses the app icon',async()=>{const html=(await get('index.html')).toString();assert.ok(html.includes('rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png"'));});
