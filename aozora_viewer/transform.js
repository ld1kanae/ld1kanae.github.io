import {parseAozora,convertBlock,VERSION} from './engine.js';
import {addAutomaticRubyToBlocks} from './auto-ruby.js';

export async function transformText(raw,book,yieldControl){
  const parsed=parseAozora(raw);
  const title=convertBlock({text:book.title,ruby:[],notes:[]},book);
  const converted=parsed.blocks.map(block=>convertBlock(block,book));
  const [titleBlock,...blocks]=await addAutomaticRubyToBlocks([title,...converted],yieldControl);
  return {version:VERSION,blocks,titleBlock,credits:parsed.credits};
}
