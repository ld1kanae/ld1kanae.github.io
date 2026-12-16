// Stable item IDs make each favorite / source-text point independently mutable.
const safe = n => Number.isSafeInteger(n) && n >= 0;
export function itemIds(key, values) {
  if (key === 'favorites') return values.filter(n => safe(n) && n > 0).map(n => 'f_'+n);
  const match = /^bookmarks:(\d+)$/.exec(key);
  if (!match || !safe(Number(match[1])) || Number(match[1]) === 0) return [];
  return values.filter(p => p && safe(p.block) && safe(p.offset)).map(p => 'b_'+Number(match[1])+'_'+p.block+'_'+p.offset);
}
export function itemPoint(id) {
  const parts = id.split('_');
  if (!parts.slice(1).every(p => /^(0|[1-9]\d*)$/.test(p) && safe(Number(p)))) return null;
  if (parts[0] === 'f' && parts.length === 2 && Number(parts[1]) > 0) return ['favorites', Number(parts[1])];
  if (parts[0] === 'b' && parts.length === 4 && Number(parts[1]) > 0) return ['bookmarks:'+parts[1], {block:Number(parts[2]),offset:Number(parts[3])}];
  return null;
}
export function changes(key, before, after) {
  const old = new Set(itemIds(key,before)), next = new Set(itemIds(key,after));
  return [...[...old].filter(id=>!next.has(id)).map(id=>({id,present:false})), ...[...next].filter(id=>!old.has(id)).map(id=>({id,present:true}))];
}
export function project(items, current) {
  const grouped = Object.fromEntries(Object.keys(current).map(key=>[key,[]]));
  for (const [id, value] of items) {
    const p = itemPoint(id);
    if (p && value.present === true) (grouped[p[0]] ||= []).push(p[1]);
  }
  for (const [key, values] of Object.entries(grouped)) {
    if (key === 'favorites') {
      const wanted = new Set(values);
      const kept = (current[key] || []).filter(id=>wanted.delete(id));
      grouped[key] = [...kept,...[...wanted].sort((a,b)=>a-b)];
    } else values.sort((a,b)=>a.block-b.block||a.offset-b.offset);
  }
  return grouped;
}
