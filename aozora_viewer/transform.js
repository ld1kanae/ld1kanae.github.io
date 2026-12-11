import {parseAozora,convertBlock,VERSION} from './engine.js';
import {addAutomaticRubyToBlocks} from './auto-ruby.js';

export function transformBase(raw,book){
  const parsed=parseAozora(raw);
  return {version:VERSION,blocks:parsed.blocks.map(block=>convertBlock(block,book)),titleBlock:convertBlock({text:book.title,ruby:[],notes:[]},book),credits:parsed.credits,rubyPending:true};
}
export async function enhanceText(base,yieldControl){
  const [titleBlock,...blocks]=await addAutomaticRubyToBlocks([base.titleBlock,...base.blocks],yieldControl);
  return {...base,blocks,titleBlock,rubyPending:false};
}
export async function transformText(raw,book,yieldControl){return enhanceText(transformBase(raw,book),yieldControl);}
