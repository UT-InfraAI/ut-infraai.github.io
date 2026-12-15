"""Run alongside Jekyll. Open the same post on port 4001 to annotate it."""
import argparse
import json
from http.server import HTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
SITE = HERE.parent / "_site"
DB = HERE / "comments.json"
HOSTS = {"127.0.0.1:4001", "localhost:4001"}


# Only keep recent deletions in memory. Never write deleted notes to the site.
deleted = {}


class Review(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(SITE))

    def reply(self, data, mime):
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "script-src 'self' 'unsafe-inline'; connect-src 'self'")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") not in HOSTS:
            return self.send_error(403)
        path = Path(self.translate_path(self.path))
        if not path.resolve().is_relative_to(SITE):
            return self.send_error(403)
        if path.is_dir() and urlsplit(self.path).path.endswith("/"):
            path /= "index.html"
        if path.suffix == ".html" and path.is_file():
            page = path.read_bytes()
            if b'<article class="rp">' in page:
                page = page.replace(b"</body>", (HERE / "review.html").read_bytes() + b"</body>")
            return self.reply(page, "text/html")
        super().do_GET()

    def do_POST(self):
        if (self.path != "/_comments" or self.headers.get("Host") not in HOSTS
                or self.headers.get("Origin") != "http://" + self.headers["Host"]
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 500000:
                return self.send_error(413)
            req = json.loads(self.rfile.read(size))
            post, action = req["post"], req["action"]
            db = json.loads(DB.read_text()) if DB.exists() else {"next": 1, "posts": {}}
            notes = db["posts"].setdefault(post, [])
            if action == "add":
                note = {k: req[k] for k in ("quote", "before", "after", "comment")}
                if not all(isinstance(v, str) for v in note.values()):
                    return self.send_error(400)
                sections = req.get("sections", [])
                if not isinstance(sections, list) or not all(isinstance(s, str) for s in sections):
                    return self.send_error(400)
                notes.append(dict(note, id=db["next"], sections=sections))
                db["next"] += 1
            elif action == "delete":
                key = (post, req["id"])
                note = next((n for n in notes if n["id"] == req["id"]), None)
                if note is None:
                    return self.send_error(404)
                notes.remove(note)
            elif action == "undo":
                key = (post, req["id"])
                if key not in deleted:
                    return self.send_error(410)
                notes.append(deleted[key])
                notes.sort(key=lambda n: n["id"])
            elif action != "list":
                return self.send_error(400)
        except (KeyError, TypeError, ValueError):
            return self.send_error(400)
        if action != "list":
            tmp = DB.with_suffix(".json.tmp")
            tmp.write_text(json.dumps(db, indent=2, ensure_ascii=False) + "\n")
            tmp.replace(DB)
            if action == "delete":
                deleted[key] = note
                if len(deleted) > 50:
                    deleted.pop(next(iter(deleted)))
            elif action == "undo":
                del deleted[key]
        self.reply(json.dumps(notes).encode(), "application/json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", type=Path, default=SITE, help="Jekyll output directory (default: _site)")
    SITE = parser.parse_args().site.resolve()
    if not (SITE / "index.html").is_file():
        parser.error(f"Build the Jekyll site first: missing {SITE / 'index.html'}")
    HTTPServer(("127.0.0.1", 4001), Review).serve_forever()
