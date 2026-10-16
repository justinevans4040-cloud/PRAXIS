import sys,zipfile,pathlib,hashlib
r=pathlib.Path(sys.argv[1])
a=r/'JARVIS-Recovery-S24-v0.2.0.apk'
b=r/'JARVIS-Recovery-SOURCE-v0.2.0.zip'
with zipfile.ZipFile(a) as z:
    assert z.testzip() is None
    names=set(z.namelist())
    assert {'classes.dex','assets/index.html','AndroidManifest.xml'}<=names
    content=z.read('assets/index.html')
    local=(r/'app/src/main/assets/index.html').read_bytes()
    assert content==local
    dex=z.read('classes.dex')
    assert b'com/jarvis/recovery' in dex
    assert b'onRenderProcessGone' in dex
    print('APK_PAYLOAD_MATCH=PASS APK_ENTRIES',len(names))
with zipfile.ZipFile(b) as z:
    assert z.testzip() is None
    names=z.namelist()
    assert not any('keystore' in p or '.dpapi' in p or p.endswith('.apk') for p in names)
    assert 'AUDIT_REPORT_2026-10-14.md' in names
    print('SOURCE_ZIP_INTEGRITY=PASS SOURCE_ENTRIES',len(names))
