from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
ROOT=Path(__file__).resolve().parent
DEST=ROOT/'PRAXIS-SOURCE-v0.3.0.zip'
items=[ROOT/n for n in ('README.md','AUDIT_2026-10-15.md','build.ps1','package_source.py')]
for folder in ('app','deploy','tests'):
    items.extend(p for p in (ROOT/folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts
                 and not p.name.startswith('jarvis') and p.name not in
                 ('verify.py','hostile_gate.py','ui-smoke.cjs','inspect_binary.py','test_server.py','ic_jarvis.xml'))
assert all(p.is_file() for p in items)
assert not any('keystore' in p.name.lower() or p.suffix.lower() in ('.apk','.idsig') for p in items)
with ZipFile(DEST,'w',ZIP_DEFLATED) as z:
    for p in items:z.write(p,p.relative_to(ROOT))
with ZipFile(DEST) as z:
    assert z.testzip() is None
    names=set(z.namelist())
    assert 'app/src/main/assets/index.html' in names
    assert 'tests/praxis-smoke.cjs' in names
    assert 'deploy/praxis_download_server.py' in names
print('PRAXIS_SOURCE_VERIFIED',len(names),'FILES',DEST.stat().st_size,'BYTES')
