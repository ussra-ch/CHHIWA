"""Verify PDF source-pack checksums and extractable text. Requires pypdf."""
import hashlib
import json
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parent
manifest = json.loads((root / 'manifest.json').read_text())
assert manifest['fictional'] is True
assert manifest['ingested'] is False
for document in manifest['documents']:
    pdf = root / document['file']
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == document['sha256'], pdf
    reader = PdfReader(pdf)
    text = '\n'.join(page.extract_text() or '' for page in reader.pages)
    assert len(text) > 500, f'Insufficient extractable text: {pdf}'
    assert 'FICTIF' in text, f'Missing fictional label: {pdf}'
    print(f'PASS {pdf.name}: {len(reader.pages)} pages, {len(text)} text characters, checksum verified')
assert len(manifest['documents']) == 4
