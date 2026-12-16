import test from 'node:test';import assert from 'node:assert/strict';
import {RANKING} from '../ranking.js';import {SYNOPSES} from '../synopses.js';import {countBody,bodyCount} from '../book-preview.js';
test('all top 100 IDs have original summaries of at most 140 characters',()=>{assert.equal(Object.keys(SYNOPSES).length,100);for(const {id} of RANKING.slice(0,100)){assert.ok(SYNOPSES[id]);assert.ok([...SYNOPSES[id]].length<=140);}});
test('body counts Unicode code points and punctuation, excluding whitespace',()=>{assert.equal(countBody([{text:'　猫、𠮷。'},{text:'\n 犬 '}]),5);});
test('cached original body excludes ruby, notes and credits',async()=>{const book={id:1,path:'000001/files/1',updated:'a'};assert.equal(await bodyCount(book,async()=>({sourceKey:book.path+'@a',raw:'題名\n作者\n\n猫《ねこ》。［＃注記］\n底本：本'})),2);});
