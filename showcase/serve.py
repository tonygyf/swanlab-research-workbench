"""Shared page rendering, asset routing and portable template export."""
import argparse
import html
import io
import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
ASSET_URL = '/showcase/'
WORKSPACE_THEME = 'assets/workspace.css'


def read_config():
    return json.loads((ROOT / 'site.config.json').read_text(encoding='utf-8'))


def render_page(path):
    config = read_config()
    page = config['pages'].get(path)
    if page is None:
        return None
    config['currentPage'] = path
    packed = json.dumps(config, ensure_ascii=False).replace('<', '\\u003c')
    shell_name = 'workbench.html' if page.get('layout') == 'workbench' else 'index.html'
    shell = (ROOT / shell_name).read_text(encoding='utf-8')
    if shell_name == 'index.html':
        classes = 'research-template' if page.get('layout') == 'template' else (
            'showcase-home' if page.get('appearance') == 'swanlab-home' else '')
        name = html.escape(config['site']['name'])
        links = []
        for item in config['site']['navigation']:
            href = item['href']
            address = f' href="{html.escape(href)}"' if urlsplit(href).scheme in {'', 'http', 'https'} else ''
            current = ' aria-current="page"' if href.rstrip('/') == path.rstrip('/') else ''
            links.append(f'<a{address}{current}>{html.escape(item["label"])}</a>')
        nav = ('<nav class="nav" aria-label="主导航"><a href="/" class="brand">'
               f'<img class="icon" src="{ASSET_URL}assets/swanlab-blue.svg" alt="">{name}</a>'
               f'<div class="nav-links">{"".join(links)}</div></nav>')
        shell = shell.replace('__APPEARANCE__', classes).replace('__NAV__', nav)
    return shell.replace('__TITLE__', html.escape(page['title'])).replace('__CONFIG__', packed)


def asset_file(name):
    path = (ROOT / name).resolve()
    for directory in ('assets', 'content'):
        if path.is_relative_to((ROOT / directory).resolve()) and path.is_file():
            return path
    if name == WORKSPACE_THEME and (ROOT.parent / 'workspace.css').is_file():
        return ROOT.parent / 'workspace.css'
    return None


def template_bundle(requested=None, profile=None):
    config = read_config()
    if requested is None:
        selected = config['workbench']['defaultProfile'] if profile is None else profile
        registry = config['workbench']['profiles']
        if selected not in registry:
            raise ValueError('未知工作台模板')
        config['workbench']['defaultProfile'] = selected
        if config['workbench']['hubBase'] == '':
            config['workbench']['hubBase'] = None
        config['pages']['/'] = {'title': registry[selected]['label'] + ' · 实验工作台', 'layout': 'workbench'}
    else:
        select_showcase_sections(config, requested)
    archive_bytes = io.BytesIO()
    with ZipFile(archive_bytes, 'w', ZIP_DEFLATED) as archive:
        def pack(name, content):
            archive.writestr(ZipInfo(str(name)),content,compress_type=ZIP_DEFLATED)
        pack('assets/lottie/', '')
        pack('site.config.json', json.dumps(config, indent=2, ensure_ascii=False) + '\n')
        root_script = ROOT / 'assets' / 'root.js'
        if not root_script.is_file():
            pack('assets/root.js',(ROOT.parent / 'assets' / 'root.js').read_bytes())
        for name in ('index.html', 'workbench.html', 'serve.py', 'README.md'):
            pack(name,(ROOT / name).read_bytes())
        theme = asset_file(WORKSPACE_THEME)
        if theme and theme != ROOT / WORKSPACE_THEME:
            pack(WORKSPACE_THEME,theme.read_bytes())
        for folder in ('assets', 'content'):
            for path in sorted((ROOT / folder).rglob('*')):
                name = path.relative_to(ROOT)
                if not path.is_symlink() and asset_file(str(name)) is not None:
                    pack(name,path.read_bytes())
    return archive_bytes.getvalue()


def select_showcase_sections(config, requested):
    valid = config['sections']
    sections = requested.split(',')
    if not sections or len(set(sections)) != len(sections) or any(key not in valid for key in sections):
        raise ValueError('组件列表无效')
    config['pages']['/'] = {'title': config['site']['name'], 'appearance': 'swanlab-home', 'sections': sections}
    flow_id = next((key for key in sections if valid[key]['type'] == 'FlowGraph'), None)
    default_workspace = config['site']['workspace']
    if default_workspace['href'].startswith(('/charts?', '/charts/?', '/#')):
        config['site']['workspace'] = {'label': '查看实验示例', 'href': f'/#{flow_id}' if flow_id else '/'}
    for section in valid.values():
        if section['type'] == 'Hero' and section.get('primary') == default_workspace:
            section['primary'] = config['site']['workspace']
        if section['type'] == 'CaseGrid':
            for item in section['items']:
                if item.get('href', '').startswith(('/charts?', '/charts/?')):
                    item.pop('href')


class SiteHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path)
        path = unquote(url.path)
        if path == '/assets/root.js':
            script = ROOT / 'assets' / 'root.js'
            if not script.is_file():
                script = ROOT.parent / 'assets' / 'root.js'
            self.send_payload(script.read_bytes(), 'text/javascript')
            return
        if path == '/template/download' or (path.startswith('/template/download/') and path.endswith('.zip')):
            try:
                options = parse_qs(url.query, keep_blank_values=True)
                data = template_bundle(options.get('sections', [None])[0], options.get('profile', [Path(path).stem if path.endswith('.zip') else None])[0])
            except ValueError:
                self.send_error(400)
                return
            self.send_payload(data, 'application/zip', archive=True)
        elif path.startswith(ASSET_URL):
            name = path.removeprefix(ASSET_URL)
            file = asset_file(name)
            if file is None:
                self.send_error(404)
                return
            self.send_payload(file.read_bytes(), mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
        else:
            page = render_page(path.rstrip('/') or '/')
            if page is None:
                self.send_error(404)
                return
            self.send_payload(page.encode(), 'text/html; charset=utf-8')

    def send_payload(self, data, media_type, archive=False):
        self.send_response(200)
        self.send_header('Content-Type', media_type)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        if archive:
            self.send_header('Content-Disposition', 'attachment; filename="swanlab-site-template.zip"')
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Preview the SwanLab site template')
    parser.add_argument('--port', type=int, default=8080)
    args = parser.parse_args()
    print(f'Preview: http://127.0.0.1:{args.port}/', flush=True)
    with ThreadingHTTPServer(('127.0.0.1', args.port), SiteHandler) as server:
        server.serve_forever()
