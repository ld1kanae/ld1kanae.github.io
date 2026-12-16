import test from 'node:test';
import assert from 'node:assert/strict';
import {itemIds,itemPoint,changes,project} from '../sync-model.js';

test('favorites and source positions have stable distinct IDs',()=>{
  assert.deepEqual(itemIds('favorites',[42,624]),['f_42','f_624']);
  assert.deepEqual(itemIds('bookmarks:624',[{block:0,offset:12}]),['b_624_0_12']);
  assert.deepEqual(itemPoint('b_624_0_12'),['bookmarks:624',{block:0,offset:12}]);
  assert.equal(itemPoint('b_624_00_12'),null);
});
test('only changed items are written; an empty array records deletions',()=>{
  assert.deepEqual(changes('favorites',[42,624],[624,127]),[{id:'f_42',present:false},{id:'f_127',present:true}]);
  assert.deepEqual(changes('bookmarks:624',[{block:0,offset:12}],[]),[{id:'b_624_0_12',present:false}]);
});
test('remote projection keeps surviving order and removes tombstones',()=>{
  const remote=new Map([['f_42',{present:false}],['f_624',{present:true}],['f_127',{present:true}],['b_624_0_12',{present:false}],['b_624_1_0',{present:true}]]);
  assert.deepEqual(project(remote,{favorites:[42,624],'bookmarks:624':[{block:0,offset:12}]}),{favorites:[624,127],'bookmarks:624':[{block:1,offset:0}]});
});
