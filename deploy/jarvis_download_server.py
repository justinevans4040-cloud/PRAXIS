#!/usr/bin/env python3
"""Restricted, read-only JARVIS APK delivery. Bind to Tailscale only."""
from __future__ import annotations
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import shutil

HOST = "100.77.131.28"
PORT = 8875
ROOT = Path("/mnt/storage/forgefront-vault/02_PROJECTS/JARVIS_ANDROID_RECOVERY")
ALLOWED = frozenset(("100.83.225.17", "100.125.245.10"))
ARTIFACTS = {
    "/JARVIS-Recovery-S24-v0.2.0.apk": ("JARVIS-Recovery-S24-v0.2.0.apk", "application/vnd.android.package-archive"),
    "/JARVIS-Recovery-SOURCE-v0.2.0.zip": ("JARVIS-Recovery-SOURCE-v0.2.0.zip", "application/zip"),
}
MAX_FILE_BYTES = 20 * 1024 * 1024


def lookup(path: str, peer: str):
    """An allowlisted peer can fetch exactly the two published artifact names."""
    if peer not in ALLOWED:
        return 403, None
    try:
        parsed = urlsplit(path)
    except ValueError:
        return 404, None
    if parsed.path not in ARTIFACTS or parsed.query or parsed.fragment:
        return 404, None
    basename, mime = ARTIFACTS[parsed.path]
    target = ROOT / basename
    if not target.is_file() or not target.stat().st_size <= MAX_FILE_BYTES:
        return 503, None
    return 200, (target, mime)


class Handler(BaseHTTPRequestHandler):
    server_version = "JarvisRecoveryDownload/1.0"

    def do_GET(self):
        self.serve(send_body=True)

    def do_HEAD(self):
        self.serve(send_body=False)

    def serve(self, send_body: bool):
        self.connection.settimeout(15)
        status, item = lookup(self.path, self.client_address[0])
        if status != 200:
            self.send_error(status)
            return
        path, mime = item
        size = path.stat().st_size
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(size))
        self.send_header("Content-Disposition", f'attachment; filename="{path.name}"')
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "private, no-store, max-age=0")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        if send_body:
            with path.open("rb") as stream:
                shutil.copyfileobj(stream, self.wfile, length=65536)

    def do_POST(self): self.send_error(405)
    def do_PUT(self): self.send_error(405)
    def do_DELETE(self): self.send_error(405)


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), Handler)
    server.daemon_threads = True
    server.serve_forever()
