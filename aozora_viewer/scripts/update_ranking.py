"""Refresh 2022 ranking metadata; never download novel bodies."""
from html.parser import HTMLParser
import json,pathlib,re,urllib.request,sys,csv,io,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
SOURCE='https://www.aozora.gr.jp/access_ranking/2022_xhtml.html'
class RankingParser(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=None;self.cell=None
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag=='tr':self.row=[]
  if tag=='td':self.cell={'text':'','href':None}
  if tag=='br' and self.cell is not None:self.cell['text']+='\n'
  if tag=='a' and self.cell is not None and re.search(r'/card\d+\.html$',attrs.get('href','')):self.cell['href']=attrs['href']
 def handle_data(self,data):
  if self.cell is not None:self.cell['text']+=data
 def handle_endtag(self,tag):
  if tag=='td' and self.row is not None:self.row.append(self.cell);self.cell=None
  if tag=='tr' and self.row:self.rows.append(self.row);self.row=None
text=pathlib.Path(sys.argv[1]).read_text() if len(sys.argv)>1 else urllib.request.urlopen(SOURCE,timeout=30).read().decode('utf-8')
if len(sys.argv)>2:
 metadata=json.loads(pathlib.Path(sys.argv[2]).read_text())
else:
 archive=zipfile.ZipFile(io.BytesIO(urllib.request.urlopen('https://www.aozora.gr.jp/index_pages/list_person_all_extended.zip',timeout=45).read()))
 metadata=list(csv.DictReader(io.StringIO(archive.read('list_person_all_extended.csv').decode('cp932'))))
readings={int(r['作品ID']):r['作品名読み'] for r in metadata}
parser=RankingParser();parser.feed(text);rows=[]
for cells in parser.rows:
 if len(cells)!=4 or not cells[0]['text'].strip().isdigit():continue
 title=[s.strip() for s in cells[1]['text'].strip().splitlines() if s.strip()]
 rows.append(dict(rank=int(cells[0]['text']),id=int(re.search(r'card(\d+)\.html',cells[1]['href'])[1]),access=int(cells[3]['text']),title=title[0],subtitle=' '.join(title[1:]),author=' '.join(cells[2]['text'].split()),card=cells[1]['href'],kana=''))
assert len(rows)==500 and [r['rank'] for r in rows]==list(range(1,501))
assert len({r['id'] for r in rows})==500
for row in rows:row['kana']=readings.get(row['id'],'')
assert all(r['kana'] for r in rows)
(ROOT/'ranking.js').write_text('// Aozora Bunko 2022 XHTML access ranking. Metadata only.\nexport const RANKING_SOURCE='+json.dumps(SOURCE)+';\nexport const RANKING_YEAR=2022;\nexport const RANKING='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print(len(rows),'ranking entries')
