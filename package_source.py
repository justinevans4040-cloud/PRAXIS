from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
ROOT=Path(__file__).resolve().parent
DEST=ROOT/'PRAXIS-SOURCE-v0.4.0.zip'
items=[ROOT/n for n in ('README.md','.gitignore','.gitattributes','AUDIT_2026-10-15.md','AUDIT_2026-10-16.md','build.ps1','package_source.py')]
excluded=set()
for folder in ('app','deploy','tests','praxis-gateway','docs','.github'):
    items.extend(p for p in (ROOT/folder).rglob('*')
                 if p.is_file() and not any(part in ('__pycache__','.git','node_modules','state')
                     for part in p.relative_to(ROOT).parts)
                 and p.name not in excluded)
assert all(p.is_file() for p in items)
assert not any(p.suffix.lower() in ('.apk','.idsig','.keystore','.p12','.pfx','.pem')
               or 'secret' in p.name.lower() or p.name=='.env' for p in items)
with ZipFile(DEST,'w',ZIP_DEFLATED) as z:
    for p in sorted(set(items)):
        z.write(p,p.relative_to(ROOT))
with ZipFile(DEST) as z:
    assert z.testzip() is None
    names=set(z.namelist())
    for required in ('app/src/main/assets/index.html',
        'app/src/main/java/com/forgefront/praxis/GatewayClient.java',
        'app/src/main/java/com/forgefront/praxis/PairingIdentity.java',
        'praxis-gateway/src/start.mjs',
        'praxis-gateway/src/auth.mjs',
        'praxis-gateway/deploy/praxis-gateway.service',
        'tests/android/praxis_network_contract.py'):
        assert required in names,required
    assert not any('secret' in item.lower() or '.keystore' in item or '.git' in Path(item).parts for item in names)
print('PRAXIS_V04_SOURCE_VERIFIED',len(names),'FILES',DEST.stat().st_size,'BYTES')
