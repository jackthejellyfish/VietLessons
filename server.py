"""Tiny dev server: serves the site (no caching) and keeps your data in SQLite.

    python server.py            # http://localhost:8000

Data lives in data/progress.db (git-ignored). The browser still uses
localStorage as a fast cache; js/sync.js copies each change here and, on load,
restores from here, so clearing browser storage no longer loses anything.
"""
import json
import os
import sqlite3
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(ROOT, 'data', 'progress.db')
KEYS = {'vd.bank.v2', 'vd.progress.v1', 'vd.settings.v1', 'vd.saved.v1'}
MAX_BODY = 5_000_000


def db():
    con = sqlite3.connect(DB_PATH)
    con.execute(
        'CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated INTEGER NOT NULL)'
    )
    return con


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _key(self):
        path = urlparse(self.path).path
        if path == '/api/state':
            return ''
        if path.startswith('/api/state/'):
            return path[len('/api/state/'):]
        return None

    def do_GET(self):
        if self._key() == '':
            con = db()
            try:
                rows = con.execute('SELECT key, value, updated FROM kv').fetchall()
            finally:
                con.close()
            return self._json(200, {k: {'value': json.loads(v), 'updated': u} for k, v, u in rows})
        if urlparse(self.path).path.startswith('/api/'):
            return self._json(404, {'error': 'not found'})
        super().do_GET()

    def do_PUT(self):
        key = self._key()
        if not key or key not in KEYS:
            return self._json(404, {'error': 'unknown key'})
        try:
            n = int(self.headers.get('Content-Length', 0))
            if n > MAX_BODY:
                return self._json(413, {'error': 'too big'})
            data = json.loads(self.rfile.read(n))
            value, updated = data['value'], int(data['updated'])
        except (ValueError, KeyError, TypeError):
            return self._json(400, {'error': 'bad body'})
        con = db()
        try:
            with con:
                con.execute(
                    'INSERT INTO kv (key, value, updated) VALUES (?, ?, ?) '
                    'ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated = excluded.updated '
                    'WHERE excluded.updated >= kv.updated',
                    (key, json.dumps(value, ensure_ascii=False), updated),
                )
        finally:
            con.close()
        self._json(200, {'ok': True})

    def log_message(self, fmt, *args):
        if '/api/' in (args[0] if args else ''):
            return
        super().log_message(fmt, *args)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    db().close()
    print(f'http://localhost:{port}  (data: {os.path.relpath(DB_PATH, ROOT)})')
    ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
