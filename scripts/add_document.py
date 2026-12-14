"""Append an authenticated document link and searchable text to the encrypted catalog."""
import argparse
import gzip
import json
import os
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZipFile, is_zipfile
from xml.etree import ElementTree
import re

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def extract(path):
    if path.suffix.lower() == ".pdf":
        result = subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True)
        return [line.strip() for line in result.stdout.decode(errors="replace").split("\f") if line.strip()]
    if not is_zipfile(path):
        return []
    if path.suffix.lower() == ".docx":
        with ZipFile(path) as archive:
            doc = ElementTree.fromstring(archive.read("word/document.xml"))
            ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
            return [line for p in doc.iter(ns+"p")
                    if (line := "".join(t.text or "" for t in p.iter(ns+"t")).strip())]
    if path.suffix.lower() == ".xlsx":
        from openpyxl import load_workbook
        book = load_workbook(path, read_only=True, data_only=True)
        try:
            return [" ".join([sheet.title] + [str(v) for v in row if v is not None])
                    for sheet in book for row in sheet.values if any(v is not None for v in row)]
        finally:
            book.close()
    if path.suffix.lower() == ".pptx":
        with ZipFile(path) as archive:
            slides = sorted((n for n in archive.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)),key=lambda n:int(re.search(r"(\d+)\.xml",n)[1]))
            return [f"{page}쪽 · " + " ".join(node.text or "" for node in ElementTree.fromstring(archive.read(name)).iter("{http://schemas.openxmlformats.org/drawingml/2006/main}t")) for page,name in enumerate(slides,1)]
    return []

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("document", type=Path)
    parser.add_argument("--key-file", type=Path, required=True)
    parser.add_argument("--library-id", required=True)
    parser.add_argument("--category", choices=["임원회의","Weekly","Monthly","사업기획"], required=True)
    parser.add_argument("--date", required=True)
    parser.add_argument("--description", required=True)
    args = parser.parse_args()
    if not re.fullmatch("libfile[-_][a-zA-Z0-9_-]+", args.library_id):
        parser.error("Use the authenticated original's Library ID.")
    root=Path(__file__).resolve().parents[1]/"reports"
    manifest=root/"catalog.json"
    shards=json.loads(manifest.read_text())
    aes=AESGCM(bytes.fromhex(args.key_file.read_text().strip()))
    def decrypt(name):
        payload=(root/name).read_bytes()
        return json.loads(gzip.decompress(aes.decrypt(payload[:12],payload[12:],None)))
    previous_ids={v if isinstance(v,str) else v["id"] for v in decrypt("files.bin").values()}
    for shard in shards:
        previous_ids.update(row.get("id") for row in decrypt(shard))
    if args.library_id in previous_ids:
        parser.exit(message="Original already registered.\n")
    record=dict(title=args.document.name, ext=args.document.suffix[1:].upper(), category=args.category,
                date=args.date, location="첨부 원본", desc=args.description, sections=extract(args.document), id=args.library_id)
    nonce=os.urandom(12)
    name=f"c-{nonce.hex()}.bin"
    (root/name).write_bytes(nonce+aes.encrypt(nonce,gzip.compress(json.dumps([record],ensure_ascii=False).encode()),None))
    with tempfile.NamedTemporaryFile(mode="w",dir=root,delete=False) as temp:
        json.dump(shards+[name],temp)
    os.replace(temp.name,manifest)
if __name__=="__main__":
    main()
