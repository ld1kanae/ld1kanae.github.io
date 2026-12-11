import {transformBase,enhanceText} from './transform.js';
self.onmessage = async ({data})=>{
  try {
    const base=transformBase(data.raw,data.book);
    if(data.preview)self.postMessage({id:data.id,phase:'base',...base});
    self.postMessage({id:data.id,phase:'complete',...await enhanceText(base)});
  } catch (error) {self.postMessage({id:data.id,error:error.message});}
};
