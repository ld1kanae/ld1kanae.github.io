// Bookmarks use original source offsets, so cached conversions can be rebuilt
// without changing the saved passage. Ruby and editorial labels are excluded.
export function toSourceOffset(block,offset){
  let at=0;
  for(const s of block.segments){if(offset<at+s.text.length){const local=offset-at;return !s.changed||s.text.length===s.original.length?s.start+local:s.start;}at+=s.text.length;}
  return block.text.length;
}
export function toRenderedOffset(block,offset){
  let at=0;
  for(const s of block.segments){if(offset<s.end)return at+(!s.changed||s.text.length===s.original.length?Math.max(0,offset-s.start):0);at+=s.text.length;}
  return at;
}
function textNodes(paragraph){
  const walker=paragraph.ownerDocument.createTreeWalker(paragraph,4),nodes=[];let node,offset=0;
  while((node=walker.nextNode())){if(node.parentElement.closest('rt,.source-note'))continue;nodes.push({node,offset});offset+=node.length;}
  return nodes;
}
function rect(range){return range.getBoundingClientRect?.()||range.getClientRects?.()[0];}
function charRange(node,offset){
  const range=node.ownerDocument.createRange();offset=Math.max(0,Math.min(node.length-1,offset));
  if(offset>0&&/[\uDC00-\uDFFF]/.test(node.data[offset]))offset--;
  range.setStart(node,offset);range.setEnd(node,Math.min(node.length,offset+String.fromCodePoint(node.data.codePointAt(offset)).length));return range;
}
export function pointRect(paragraph,block,point){
  if(!paragraph)return null;
  const offset=toRenderedOffset(block,point.offset),nodes=textNodes(paragraph);
  for(const item of nodes)if(offset<item.offset+item.node.length)return rect(charRange(item.node,offset-item.offset));
  const last=nodes.at(-1);return last?rect(charRange(last.node,last.node.length-1)):null;
}
export function centerPoint(viewer,paragraphs,blocks){
  const viewport=viewer.getBoundingClientRect(),middle=(viewport.left+viewport.right)/2;
  let best=null;
  for(const p of paragraphs){
    const bounds=p.getBoundingClientRect();if(bounds.right<viewport.left||bounds.left>viewport.right)continue;
    for(const item of textNodes(p)){
      if(!item.node.data.trim())continue;
      const range=p.ownerDocument.createRange();range.selectNodeContents(item.node);
      for(const box of range.getClientRects?.()||[]){
        if(!box.width||!box.height||box.bottom<viewport.top||box.top>viewport.bottom)continue;
        const distance=Math.abs((box.left+box.right)/2-middle);
        if(!best||distance<best.distance)best={p,item,box,distance};
      }
    }
  }
  if(!best)return null;
  // Text in vertical-rl progresses from right to left. Find the first character
  // in the selected central column instead of using its paragraph's first line.
  const {p,item,box}=best;let lo=0,hi=item.node.length-1;
  while(lo<hi){const mid=(lo+hi)>>1,r=rect(charRange(item.node,mid));if(!r)return null;if((r.left+r.right)/2>box.right)lo=mid+1;else hi=mid;}
  const block=Number(p.dataset.block);
  return {block,offset:toSourceOffset(blocks[block],item.offset+lo)};
}
