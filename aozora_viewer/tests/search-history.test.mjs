import test from 'node:test';import assert from 'node:assert/strict';import {cleanHistory,rememberSearch,forgetSearch} from '../search-history.js';
test('latest searches are placed left, repeated queries move without duplication',()=>{let h=cleanHistory(null);h=rememberSearch(h,' こころ ');assert.equal(h[0],'こころ');h=rememberSearch(h,'太宰治');assert.deepEqual(h,['太宰治','こころ','梶井基次郎','芥川龍之介']);assert.deepEqual(rememberSearch(h,'  '),h);assert.deepEqual(forgetSearch(h,'こころ'),['太宰治','梶井基次郎','芥川龍之介']);});
test('empty saved history remains empty',()=>assert.deepEqual(cleanHistory([]),[]));
