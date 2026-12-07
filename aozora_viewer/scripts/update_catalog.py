"""Refresh metadata only. Never import novel bodies into the application."""
import csv
import gzip
import io
import json
import pathlib
import urllib.request
import zipfile
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = 'https://www.aozora.gr.jp/index_pages/list_person_all_extended.zip'


def build(rows):
    grouped = {}
    for row in rows:
        grouped.setdefault(row['作品ID'], []).append(row)
    books = []
    for key, group in grouped.items():
        r = group[0]
        # A translator may retain rights even if the original author does not.
        if any(x['作品著作権フラグ'] != 'なし' or x['人物著作権フラグ'] != 'なし' for x in group):
            continue
        if not r['テキストファイルURL'].endswith('.zip'):
            continue
        authors = [x for x in group if x['役割フラグ'] == '著者'] or group[:1]
        names = [''.join([x['姓'], x['名']]) for x in authors]
        readers = [''.join([x['姓読み'], x['名読み']]) for x in authors]
        path = r['テキストファイルURL'].split('/cards/', 1)[1].removesuffix('.zip')
        books.append(dict(id=int(key), title=r['作品名'], subtitle=r['副題'],
                          author='・'.join(names), kana=r['作品名読み']+' '+ ' '.join(readers),
                          spelling=r['文字遣い種別'], path=path,
                          updated=r['テキストファイル最終更新日'], encoding=r['テキストファイル符号化方式'],
                          card=r['図書カードURL']))
    return dict(updated=datetime.now(timezone.utc).date().isoformat(), source=SOURCE, books=books)


if __name__ == '__main__':
    with urllib.request.urlopen(SOURCE, timeout=45) as response:
        archive = zipfile.ZipFile(io.BytesIO(response.read()))
    text = archive.read('list_person_all_extended.csv').decode('cp932')
    catalog = build(list(csv.DictReader(io.StringIO(text))))
    target = ROOT / 'catalog.json'
    target.write_text(json.dumps(catalog, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    target.with_suffix('.json.gz').write_bytes(gzip.compress(target.read_bytes(), mtime=0))
    print(f'{len(catalog["books"])} works; metadata only; {target.stat().st_size:,} bytes')
