"""Double-clickable local dashboard. No external services or credentials."""
import argparse
import gzip
import http.client
import json
import os
import re
import sys
import time
import webbrowser
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from usage import UsageReader


HOST = "127.0.0.1"
DEFAULT_PORT = 57321
WEB = Path(__file__).resolve().parent / "web"
ASSETS = {
    "/": ("index.html", "text/html"),
    "/style.css": ("style.css", "text/css"),
    "/pulse.js": ("pulse.js", "text/javascript"),
    "/wave.js": ("wave.js", "text/javascript"),
    "/logo.svg": ("logo.svg", "image/svg+xml"),
}


class LocalServer(ThreadingHTTPServer):
    # Disallow two instances sharing a listening port on Windows.
    allow_reuse_address = sys.platform != "win32"
    allow_reuse_port = False


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        server = self.server
        expected = f"{HOST}:{server.server_port}"
        if (self.headers.get("Host") != expected
                or self.headers.get("Origin", "http://" + expected) != "http://" + expected
                or self.headers.get("Sec-Fetch-Site") == "cross-site" and self.path != "/"):
            self.send_error(403)
            return
        server.last_seen = time.monotonic()
        if self.path == "/api/usage" or self.path.startswith("/api/usage?"):
            selected = None
            if "?" in self.path:
                match = re.fullmatch(r"/api/usage\?date=(\d{4}-\d{2}-\d{2})", self.path)
                try:
                    selected = date.fromisoformat(match[1]) if match else None
                except ValueError:
                    self.send_error(400, "Invalid date")
                    return
                if selected is None or not date.min < selected <= date.today():
                    self.send_error(400, "Date out of range")
                    return
            try:
                payload = server.reader.report(selected=selected)
                data = json.dumps(payload, separators=(",", ":")).encode()
            except Exception:
                self.send_error(500)
                return
            mime = "application/json"
        elif self.path == "/health":
            mime, data = "text/plain", b"codex-pulse-local-v1"
        elif self.path in ASSETS:
            asset, mime = ASSETS[self.path]
            data = (WEB / asset).read_bytes()
        else:
            self.send_error(404)
            return
        self.send_response(200)
        if len(data) > 1024 and "gzip" in self.headers.get("Accept-Encoding", ""):
            data = gzip.compress(data, compresslevel=2)
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        try:
            self.wfile.write(data)
        except (ConnectionError, TimeoutError):
            pass


def already_running(port):
    conn = http.client.HTTPConnection(HOST, port, timeout=0.8)
    try:
        conn.request("GET", "/health")
        return conn.getresponse().read(32) == b"codex-pulse-local-v1"
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def main():
    parser = argparse.ArgumentParser(description="Codex Pulse")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--idle", type=int, default=300, help="idle shutdown in seconds (0 = never)")
    args = parser.parse_args()
    try:
        server = LocalServer((HOST, args.port), Handler)
    except OSError:
        if already_running(args.port):
            if not args.no_browser:
                webbrowser.open(f"http://{HOST}:{args.port}/")
            return
        server = LocalServer((HOST, 0), Handler)
    with server:
        server.timeout = 1
        server.last_seen = time.monotonic()
        home = os.environ.get("CODEX_HOME") or Path.home() / ".codex"
        server.reader = UsageReader(Path(home).expanduser())
        url = f"http://{HOST}:{server.server_port}/"
        if sys.stdout:
            print(url, flush=True)
        if not args.no_browser and not webbrowser.open(url) and sys.platform == "win32":
            import ctypes
            ctypes.windll.user32.MessageBoxW(0, f"请在浏览器里打开 {url}", "Codex Pulse", 64)
        while not args.idle or time.monotonic() - server.last_seen < args.idle:
            server.handle_request()


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
