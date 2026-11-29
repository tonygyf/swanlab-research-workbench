"""Serve the same static pages locally, with optional read-only SwanLab connections."""

import argparse
import json
import mimetypes
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, quote, unquote
from urllib.request import Request, urlopen

from data.demo_projects import PROJECTS

ROOT = Path(__file__).resolve().parent


class Site(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def reply(self, status, content, media_type):
        self.send_response(status)
        self.send_header('Content-Type', media_type)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        route = urlsplit(self.path)
        if route.path == '/site-runtime.json':
            payload = dict(backends=list(self.server.backends), workspaces=list(self.server.workspaces))
            self.reply(200,json.dumps(payload).encode(), 'application/json')
        elif route.path.startswith('/_local/workspaces/'):
            name = route.path.removeprefix('/_local/workspaces/').removesuffix('.json')
            document = self.server.workspaces.get(name)
            if document is None:
                self.send_error(404)
            else:
                self.reply(200,json.dumps(document,ensure_ascii=False).encode(),'application/json')
        elif route.path.startswith('/_local/swanlab/'):
            self.native(route)
        elif unquote(route.path).endswith('.local.json') or any(part.startswith('.') for part in unquote(route.path).split('/')):
            self.send_error(404)
        else:
            super().do_GET()

    def native(self, route):
        key, _, path = route.path.removeprefix('/_local/swanlab/').partition('/')
        upstream = self.server.backends.get(key)
        if not upstream or not path.startswith('api/v1/') or any(part in {'.','..'} for part in unquote(path).split('/')):
            self.send_error(404)
            return
        target = upstream + '/' + quote(path, safe='/%')
        if route.query:
            target += '?' + route.query
        try:
            with urlopen(Request(target,headers={'Accept':'application/json'}),timeout=20) as reply:
                media = reply.headers.get('Content-Type') or mimetypes.guess_type(path)[0] or 'application/octet-stream'
                self.reply(reply.status,reply.read(),media)
        except HTTPError as error:
            self.reply(error.code,error.read(),error.headers.get('Content-Type','application/json'))
        except (URLError, TimeoutError, ValueError):
            self.reply(502,b'{"code":502,"message":"SwanLab backend unavailable"}','application/json')


def load_settings(path):
    if not path.exists():
        return {}, {}
    config = json.loads(path.read_text(encoding='utf-8'))
    backends, workspaces = {}, {}
    for key, address in config.get('backends', {}).items():
        url = urlsplit(address)
        if key not in PROJECTS or url.scheme not in {'http','https'} or not url.hostname or url.username or url.query or url.fragment:
            raise ValueError(f'Invalid SwanLab backend for {key}')
        backends[key] = address.rstrip('/')
    for key, filename in config.get('workspaces',{}).items():
        if key not in PROJECTS:
            raise ValueError(f'Unknown workspace: {key}')
        profile = (path.parent / filename).resolve()
        workspaces[key] = json.loads(profile.read_text(encoding='utf-8'))
    return backends,workspaces


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Run the SwanLab Research Workbench locally')
    parser.add_argument('--port',type=int,default=8080)
    parser.add_argument('--config',type=Path,default=ROOT/'config.local.json')
    args=parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1',args.port),Site) as server:
        server.backends,server.workspaces=load_settings(args.config)
        print(f'http://127.0.0.1:{args.port}/',flush=True)
        server.serve_forever()
