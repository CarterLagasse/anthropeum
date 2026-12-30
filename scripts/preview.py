"""Serve the public site locally without exposing repository internals."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import re
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = re.compile(r"/(?:assets/setup/index\.html|tracker\.js|(?:index|archive|collection)\.html|assets/(?:[\w-]+/)+[\w-]+\.(?:js|css)|data/(?:generated|reference|games/\d{4})/[\w-]+\.json)")


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path
        if path == "/":
            self.path = path = "/index.html"
        if not PUBLIC.fullmatch(path) or not (ROOT / path[1:]).resolve().is_relative_to(ROOT):
            return self.send_error(404)
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Preview) as server:
        url = f"http://127.0.0.1:{args.port}/"
        print(f"Preview at {url}", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
