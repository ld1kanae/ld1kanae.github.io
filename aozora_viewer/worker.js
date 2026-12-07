import {convert,parseAozora,VERSION} from './engine.js';
self.onmessage = ({data})=>{
  try {
    const parsed=parseAozora(data.raw);
    const blocks=parsed.blocks.map(block=>({...block,segments:convert(block.text,{spelling:data.book.spelling,protectedNames:data.book.author.split('・')})}));
    self.postMessage({id:data.id,version:VERSION,blocks,credits:parsed.credits});
  } catch (error) {self.postMessage({id:data.id,error:error.message});}
};
