"""Render the existing 5094 page templates for a static host, including GitHub Pages."""

import html
import json
import re
from pathlib import Path
from urllib.parse import quote

from data.demo_projects import PROJECTS, demo_profiles
from data.smtr_demo import smtr_static
from showcase.serve import render_page, template_bundle

ROOT = Path(__file__).resolve().parent
CONTENT = ROOT / 'showcase' / 'content'


def write(path, value):
    output = ROOT / path
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(value, encoding='utf-8')


def data(path, payload):
    write(path, json.dumps(payload, ensure_ascii=False, indent=2) + '\n')


def page(path, markup):
    prefix = '../' * (len(Path(path).parts) - 1) or './'
    write(path, re.sub(r'((?:href|src)=[\"\'])/(?!/)', lambda m: m[1] + prefix, markup))


def diagram_samples():
    for key, word, prediction in [('repeat','will','will'),('short','go','go'),('blur','scope','scooe'),('long','research','research')]:
        def view(width, height, blur):
            svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 128 32"><defs><filter id="b"><feGaussianBlur stdDeviation="{blur}"/></filter></defs><rect width="128" height="32" fill="#bdd1d4"/><path d="M0 9L128 3M0 29L128 25" stroke="#91a9b8"/><text x="64" y="23" text-anchor="middle" font-family="monospace" font-weight="bold" font-size="21" fill="#264655" filter="url(#b)">{word}</text></svg>'
            return dict(image='data:image/svg+xml,'+quote(svg),native=[width,height],resize=[128,32])
        lr = view(128, 32, .75)
        frames = [''] + [token for char in prediction for token in (char, char, '')]
        lr.update(prediction=prediction,frames=frames,probability=[.75+.18*(i%5)/4 for i in range(len(frames))],
                  maps={'stem': [[(x*17+y*8+x*y)%95 for x in range(15)] for y in range(5)]})
        yield key, dict(id='demo-'+key,target=word,views=dict(lr=lr,hr=view(256,64,.07)))


def build():
    for index, project in enumerate(PROJECTS):
        compact, expanded, methods, activity = demo_profiles(project,index)
        for key, model in [('workspace',compact),('workbench',expanded),('methods',methods),('activity',activity)]:
            data(CONTENT / f'{key}-{project}.json',model)
        write(CONTENT / f'demo-{project}.txt', f'{compact["name"]} · 合成演示\n\n数据、运行状态、预测和指标均由代码生成，用于展示工作区与图表。\n划分：Demo。不可用于实验结论。\n')
    data('diagrams/svtr-examples.json',dict(diagram_samples()))
    smtr_static(data, write)
    for route, target in [('/','index.html'),('/template','template/index.html'),('/template/preview','template/preview/index.html')]:
        page(target,render_page(route))
    page('charts/index.html',(ROOT/'dashboard/native.html').read_text())
    workspace=(ROOT/'dashboard/workspace.html').read_text()
    page('workspace/index.html',workspace)
    page('methods/index.html',(ROOT/'dashboard/project-methods.html').read_text())
    study = (ROOT/'studies/page.html').read_text()
    for path, project in [('comparison','seeread'),('cppd','cppd'),('research/focused','svtr')]:
        script=f'<script>const here=new URL(location.href);here.searchParams.set("project","{project}");history.replaceState(null,"",here);</script>'
        page(path+'/index.html',study.replace('<script src="/dashboard/projects.js">',script+'<script src="/dashboard/projects.js">'))
    for profile in ('smtr','darktext','blank'):
        output=ROOT/'template'/'download'/f'{profile}.zip'
        output.parent.mkdir(parents=True,exist_ok=True)
        output.write_bytes(template_bundle(profile=profile))


if __name__=='__main__':
    build()
