import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {centerPoint,pointRect,toSourceOffset,toRenderedOffset} from '../reader-points.js';

test('source offsets survive a kana conversion that changes its length',()=>{
 const b={text:'今はきのふ。',segments:[{start:0,end:2,text:'今は',original:'今は',changed:false},{start:2,end:5,text:'きのう',original:'きのふ',changed:true},{start:5,end:6,text:'。',original:'。',changed:false}]};
 assert.equal(toSourceOffset(b,4),4);assert.equal(toRenderedOffset(b,4),4);
 const short={text:'ABCDEF',segments:[{start:0,end:1,text:'A',original:'A',changed:false},{start:1,end:5,text:'xy',original:'BCDE',changed:true},{start:5,end:6,text:'F',original:'F',changed:false}]};assert.equal(toSourceOffset(short,2),1);assert.equal(toRenderedOffset(short,3),1);assert.equal(toSourceOffset(short,3),5);
});
test('bookmark selects the central column inside a long paragraph, excluding ruby',()=>{
 const dom=new JSDOM('<article><p data-block="0">一二三四五六七八九十<ruby>甲<rt>こう</rt></ruby></p></article>');const d=dom.window.document,v=d.querySelector('article'),p=d.querySelector('p');
 const box=(x)=>({left:x,right:x+10,top:0,bottom:200,width:10,height:200});v.getBoundingClientRect=()=>({left:0,right:210,top:0,bottom:200});p.getBoundingClientRect=()=>({left:0,right:210,top:0,bottom:200});
 d.createRange=()=>{let node,start=0,whole=false;return{selectNodeContents(n){node=n;whole=true;},setStart(n,o){node=n;start=o;},setEnd(){},getClientRects(){return whole?[box(180),box(100),box(20)]:[this.getBoundingClientRect()];},getBoundingClientRect(){return box(180-Math.floor(start/4)*80);}};};
 const block={text:'一二三四五六七八九十甲',segments:[{start:0,end:11,text:'一二三四五六七八九十甲',original:'一二三四五六七八九十甲',changed:false}]};
 const point=centerPoint(v,[p],[block]);assert.deepEqual(point,{block:0,offset:4});assert.equal(pointRect(p,block,point).left,100);assert(point.offset>0,'bookmark is not the paragraph start');dom.window.close();
});
