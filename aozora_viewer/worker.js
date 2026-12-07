import {convertBlock,parseAozora,VERSION} from './engine.js';
self.onmessage = ({data})=>{
  try {
    const parsed=parseAozora(data.raw);
    const blocks=parsed.blocks.map(block=>convertBlock(block,data.book));
    self.postMessage({id:data.id,version:VERSION,blocks,credits:parsed.credits});
  } catch (error) {self.postMessage({id:data.id,error:error.message});}
};
