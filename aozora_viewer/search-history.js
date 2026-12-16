export const DEFAULT_SEARCH_HISTORY=['梶井基次郎','芥川龍之介','太宰治'];
export function cleanHistory(value){return Array.isArray(value)?[...new Set(value.filter(x=>typeof x==='string').map(x=>x.trim()).filter(Boolean))]:[...DEFAULT_SEARCH_HISTORY];}
export function rememberSearch(history,query){const q=query.trim();const list=cleanHistory(history);return q?[q,...list.filter(x=>x!==q)]:list;}
export function forgetSearch(history,query){return cleanHistory(history).filter(x=>x!==query);}
