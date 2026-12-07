"""Extract unambiguous non-joyo word readings from pinned JMdict JSON.
Usage: python scripts/build-rare-readings.py /path/to/jmdict.json
Input: jmdict-simplified 3.6.2+20261201004531, JMdict date 2026-12-01.
Archive SHA256: 7cfd77275c340adce8bd71041a6f5d36a3f27c8b459f7a650c8f74b87ce0c5c1
Derived dictionary: CC BY-SA 4.0; see vendor/JMdict-NOTICE.txt.
"""
import collections, gzip, json, pathlib, re, sys
root=pathlib.Path(__file__).resolve().parent.parent
joyo=set(re.search(r"new Set\('([^']+)'",(root/'joyo.js').read_text())[1])
def han(c):return '\u3400'<=c<='\u9fff' or '\U00020000'<=c<='\U000323af'
def hira(s):return ''.join(chr(ord(c)-0x60) if 'ァ'<=c<='ヶ' else c for c in s)
data=json.loads(pathlib.Path(sys.argv[1]).read_text())
readings=collections.defaultdict(set)
for word in data['words']:
 for k in word['kanji']:
  term=k['text']
  if not any(han(c) and c not in joyo for c in term):continue
  if not all(han(c) or 'ぁ'<=c<='ゖ' or c in '々〆ー' for c in term):continue
  for kana in word['kana']:
   if 'ok' in kana['tags']:continue
   if '*' not in kana['appliesToKanji'] and term not in kana['appliesToKanji']:continue
   reading=hira(kana['text'])
   if all('ぁ'<=c<='ゖ' or c=='ー' for c in reading):readings[term].add(reading)
words={k:next(iter(v)) for k,v in sorted(readings.items()) if len(v)==1}
out={'source':'JMdict / EDRDG; jmdict-simplified 3.6.2+20261201004531','license':'CC BY-SA 4.0','words':words}
raw=json.dumps(out,ensure_ascii=False,separators=(',',':')).encode()
(root/'rare-readings.json.gz').write_bytes(gzip.compress(raw,mtime=0))
print(len(words),'words;',len(raw),'JSON bytes;',len(gzip.compress(raw,mtime=0)),'gzip bytes')
