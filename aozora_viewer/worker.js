import {transformText} from './transform.js';
self.onmessage = async ({data})=>{
  try {
    self.postMessage({id:data.id,...await transformText(data.raw,data.book)});
  } catch (error) {self.postMessage({id:data.id,error:error.message});}
};
