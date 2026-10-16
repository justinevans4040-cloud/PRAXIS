#!/usr/bin/env python3
"""Tailnet peer-restricted and filename-allowlisted PRAXIS v0.4 release distribution."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import shutil
HOST='100.77.131.28'
PORT=18877
ROOT=Path('/mnt/storage/forgefront-vault/02_PROJECTS/PRAXIS_RELEASE_V04')
ALLOWED=frozenset(('100.83.225.17','100.125.245.10'))
ARTIFACTS={
 '/PRAXIS-S24-v0.4.0.apk':('PRAXIS-S24-v0.4.0.apk','application/vnd.android.package-archive'),
 '/PRAXIS-SOURCE-v0.4.0.zip':('PRAXIS-SOURCE-v0.4.0.zip','application/zip')
}
def lookup(raw,peer):
    if peer not in ALLOWED:return 403,None
    try:part=urlsplit(raw)
    except ValueError:return 404,None
    if part.path not in ARTIFACTS or part.query or part.fragment:return 404,None
    name,mime=ARTIFACTS[part.path]
    path=ROOT/name
    if not path.is_file() or path.stat().st_size>32*1024*1024:return 503,None
    return 200,(path,mime)
class Handler(BaseHTTPRequestHandler):
    server_version='PRAXISRelease/0.4'
    def do_GET(self):self.serve(True)
    def do_HEAD(self):self.serve(False)
    def do_POST(self):self.send_error(405)
    def do_PUT(self):self.send_error(405)
    def do_DELETE(self):self.send_error(405)
    def serve(self,body):
        self.connection.settimeout(15)
        status,item=lookup(self.path,self.client_address[0])
        if status!=200:self.send_error(status);return
        path,mime=item
        self.send_response(200)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(path.stat().st_size))
        self.send_header('Content-Disposition',f'attachment; filename="{path.name}"')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','private, no-store, max-age=0')
        self.end_headers()
        if body:
            with path.open('rb') as source:shutil.copyfileobj(source,self.wfile,65536)
if __name__=='__main__':
    server=ThreadingHTTPServer((HOST,PORT),Handler)
    server.daemon_threads=True
    server.serve_forever()
