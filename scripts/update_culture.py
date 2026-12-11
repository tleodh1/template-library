"""Update a single month's private lunch records in the encrypted annual index."""
import argparse
import gzip
import json
import os
import re
from pathlib import Path
from tempfile import NamedTemporaryFile
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('month', help='YYYY-MM')
    cli.add_argument('input', type=Path, help='Private UTF-8 JSON outside the repository')
    cli.add_argument('--key-file', required=True, type=Path)
    cli.add_argument('--index', type=Path, default=Path(__file__).resolve().parents[1]/'reports/culture.bin')
    opt = cli.parse_args()
    if not re.fullmatch(r'\d{4}-(0[1-9]|1[0-2])', opt.month):
        cli.error('월을 YYYY-MM 형식으로 입력하세요.')
    aes = AESGCM(bytes.fromhex(opt.key_file.read_text().strip()))
    blob = opt.index.read_bytes()
    data = json.loads(gzip.decompress(aes.decrypt(blob[:12], blob[12:], None)))
    new = json.loads(opt.input.read_text())
    if not isinstance(new,dict) or not new or set(new)-{'people','issues','docs'}:
        cli.error('지원 키는 people, issues, docs입니다.')
    if int(opt.month[:4]) != data['year']:
        cli.error('해당 연도 색인을 선택하세요.')
    fields = {'people':{'name','team','registeredTeam','grade','source'},
              'issues':{'title','topic','family','request','state','result','basis'}}
    m = str(int(opt.month[5:]))
    for k,keys in fields.items():
        if k not in new: continue
        rows = new[k]
        if not isinstance(rows,list) or any(not isinstance(r,dict) or set(r)!=keys or not all(isinstance(v,str) for v in r.values()) for r in rows):
            cli.error('필수 필드와 형식을 확인하세요. '+k)
        if k=='people' and len({r['name'] for r in rows})!=len(rows): cli.error('중복된 참여자입니다.')
        data[k][m]=rows
    for d in new.get('docs',[]):
        if d.get('sub') not in ['대상자','운영결과'] or not re.fullmatch(r'libfile_[a-zA-Z0-9_-]+',d.get('id','')) or not d.get('title') or not isinstance(d.get('sections'),list):
            cli.error('월별 파일의 원본 링크와 제목 또는 본문을 확인하세요.')
        row={k:d[k] for k in ['title','sub','id','sections']}
        row.update(category='조직문화',ext=Path(row['title']).suffix[1:].upper(),date=opt.month,location='오픈토크런치',desc=row['sub'])
        data['docs']=[a for a in data['docs'] if a['id']!=row['id']]
        data['docs'].append(row)
    iv=os.urandom(12)
    encoded=iv+aes.encrypt(iv,gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()),None)
    with NamedTemporaryFile(dir=opt.index.parent,delete=False) as f:
        f.write(encoded); tmp=f.name
    os.replace(tmp,opt.index)
if __name__=='__main__': main()
