import {RANKING} from './ranking.js';
export const rankingById=new Map(RANKING.map(row=>[row.id,row]));
const collator=new Intl.Collator('ja',{sensitivity:'base',numeric:true});
export function sortBooks(books,order){
  const kana=(a,b)=>collator.compare(a.kana||a.title,b.kana||b.title)||collator.compare(a.title,b.title)||a.id-b.id;
  return [...books].sort((a,b)=>order==='ranking'?((rankingById.get(a.id)?.rank??Infinity)-(rankingById.get(b.id)?.rank??Infinity)||kana(a,b)):kana(a,b));
}
export function rankedBooks(books){
  const byId=new Map(books.map(book=>[book.id,book]));
  return RANKING.map(row=>byId.get(row.id)||{...row,external:true});
}

export function searchableBooks(books){
  return [...books,...rankedBooks(books).filter(book=>book.external)];
}
