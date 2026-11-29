'use strict';

const config = JSON.parse(document.getElementById('site-config').textContent);
const currentPage = config.pages[config.currentPage];
const polishedHome = currentPage.appearance === 'swanlab-home';
const main = document.getElementById('main');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const assets = siteURL('/showcase/');
const svgNamespace = 'http://www.w3.org/2000/svg';
const iconPaths = {
  mark: 'M5 17V9m5 8V5m5 12v-4m5 4V7',
  data: 'M5 7c0-3 14-3 14 0s-14 3-14 0v10c0 3 14 3 14 0V7M5 12c0 3 14 3 14 0',
  train: 'M13 2 5 13h6l-1 9 9-12h-6l1-8Z',
  log: 'M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6m-6 4h6',
  visualize: 'M4 4v16h16M7 15l4-4 3 2 5-6',
  compare: 'M5 20h14M7 17V9m5 8V5m5 12v-6',
  collaborate: 'M8 15H5V5h14v10h-7l-4 4Zm0-6h8m-8 3h5'
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function svg(tag, attrs) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}
function icon(name) {
  const node = svg('svg', {viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.65, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
  node.classList.add('icon');
  node.append(svg('path', {d: iconPaths[name] || iconPaths.mark}));
  return node;
}
function button(label, className, action) {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
function link(label, href, className) {
  const node = element('a', className, label);
  try {
    const url = new URL(siteURL(href), location.href);
    if (href && ['http:', 'https:'].includes(url.protocol)) node.href = url.href;
  } catch { /* Invalid links remain text. */ }
  return node;
}
function assetURL(path) {
  if (typeof path !== 'string' || !/^(assets|content)\/(?:[\w-]+\/)*[\w.-]+$/.test(path)) throw new Error('无效素材路径');
  return assets + path;
}
async function content(path, format = 'json') {
  const response = await fetch(assetURL(path));
  if (!response.ok) throw new Error('素材暂不可用');
  return response[format]();
}
function descriptionList(rows) {
  const list = element('dl', 'facts');
  for (const [key, value] of rows) {
    const item = element('div');
    item.append(element('dt', '', key), element('dd', '', value));
    list.append(item);
  }
  return list;
}
function sectionHeading(section) {
  const heading = element('div', 'section-heading');
  heading.append(element('h2', '', section.title));
  if (section.description) heading.append(element('p', '', section.description));
  return heading;
}

function siteFooter() {
  const footer = element('div', 'footer-inner');
  footer.append(link(config.site.name, '/'));
  if (!polishedHome) footer.append(element('span', '', config.site.footer));
  document.getElementById('foot').append(footer);
}

let player;
function lottiePlayer() {
  if (!player) {
    player = new Promise((resolve, reject) => {
      const script = element('script');
      script.src = assetURL('assets/lottie-web.min.js');
      script.onload = () => window.lottie ? resolve(window.lottie) : reject(new Error('播放器不可用'));
      script.onerror = reject;
      document.head.append(script);
    });
  }
  return player;
}
function motionSlot(id, fallback, trigger, owner) {
  const slot = config.motion.slots[id];
  const frame = element('div', 'motion-slot');
  frame.append(fallback);
  if (!slot) return frame;
  frame.dataset.slot = id;
  if (!slot.src || reduceMotion.matches || trigger !== slot.trigger) return frame;

  let observer;
  const controls = new AbortController();
  const destroy = () => {
    controls.abort();
    observer?.disconnect();
  };
  owner.addEventListener('abort', destroy, {once: true});
  const stage = element('div', 'motion-render');
  stage.setAttribute('aria-hidden', 'true');
  frame.append(stage);
  async function play() {
    try {
      const [library, data] = await Promise.all([lottiePlayer(), content(slot.src)]);
      if (controls.signal.aborted || reduceMotion.matches) return;
      const animation = library.loadAnimation({container: stage, renderer: 'svg', loop: false, autoplay: false, animationData: data});
      controls.signal.addEventListener('abort', () => animation.destroy(), {once: true});
      animation.addEventListener('DOMLoaded', () => {
        if (controls.signal.aborted || reduceMotion.matches) return;
        frame.classList.add('has-motion');
        animation.play();
        const replay = button('↻', 'motion-replay', () => animation.goToAndPlay(0, true));
        replay.setAttribute('aria-label', '重播动画');
        replay.title = '重播动画';
        frame.append(replay);
      });
      animation.addEventListener('data_failed', () => animation.destroy());
    } catch { /* The static illustration is already rendered. */ }
  }
  if (trigger === 'visible' && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      play();
    }, {threshold: 0.25});
    observer.observe(frame);
  } else {
    play();
  }
  return frame;
}

function chart(data) {
  const layer = svg('svg', {viewBox: '0 0 544 171', role: 'img', 'aria-label': `${data.label}，${data.metric}随${data.axis}变化`});
  layer.classList.add('chart');
  for (const y of [13, 48, 83, 118, 153]) layer.append(svg('path', {d: `M10 ${y}H534`, class: 'chart-grid'}));
  for (const x of [10, 115, 220, 325, 430, 534]) layer.append(svg('path', {d: `M${x} 13V153`, class: 'chart-grid'}));
  const values = data.runs.flatMap(run => run.values).filter(Number.isFinite);
  const min = Math.min(0, ...values);
  const max = Math.max(min + 1e-9, ...values);
  const y = value => 153 - (value - min) * 125 / (max - min);
  const length = Math.max(2, ...data.runs.map(run => run.values.length));
  for (const [index, run] of data.runs.entries()) {
    let pen = 'M';
    const line = run.values.map((value, step) => {
      if (!Number.isFinite(value)) { pen = 'M'; return ''; }
      const point = `${pen}${(10 + step * 524 / (length - 1)).toFixed(1)} ${y(value).toFixed(1)}`;
      pen = 'L';
      return point;
    }).join(' ');
    layer.append(svg('path', {d: line, class: `chart-line series-${index % 2}`}));
    const last = run.values.at(-1);
    if (Number.isFinite(last)) layer.append(svg('circle', {cx: 10 + (run.values.length - 1) * 524 / (length - 1), cy: y(last), r: 4.5, class: `chart-point series-${index % 2}`}));
  }
  return layer;
}
function chartPanel(data) {
  const panel = element('figure', 'chart-panel');
  const top = element('figcaption', 'chart-top');
  top.append(element('strong', '', data.metric), element('span', 'tag', data.label));
  const legend = element('div', 'legend');
  data.runs.forEach((run, index) => legend.append(element('span', `series-${index % 2}`, run.label)));
  legend.append(element('span', 'chart-axis', data.axis));
  panel.append(top, chart(data), legend);
  return panel;
}
function hero(section, owner) {
  const hero = element('section', 'hero');
  const copy = element('div', 'hero-copy');
  const actions = element('div', 'actions');
  actions.append(link(section.primary.label, section.primary.href, 'action primary'));
  if (section.secondary && !polishedHome) actions.append(link(section.secondary.label, section.secondary.href, 'action secondary'));
  if (!polishedHome) copy.append(element('p', 'eyebrow', section.eyebrow));
  copy.append(element('h1', '', section.title), element('p', 'hero-description', section.description), actions);
  const visual = element('div', 'hero-visual');
  const illustration = element('div', 'instrument');
  const rail = element('div', 'instrument-top');
  rail.append(icon('mark'), element('span', '', '运行记录'), element('span', 'instrument-rule'));
  illustration.append(rail, element('div', 'chart-skeleton', '实验曲线'));
  if (polishedHome) {
    visual.append(motionSlot(section.slot, homepageVisual(section), 'visible', owner));
  } else {
    visual.append(motionSlot(section.slot, illustration, 'visible', owner));
    content(section.illustration).then(data => illustration.lastElementChild.replaceWith(chartPanel(data))).catch(() => {});
  }
  hero.append(copy, visual);
  return hero;
}

function graphRanks(flow) {
  const levels = new Map(flow.nodes.map(node => [node.id, 0]));
  if (levels.size !== flow.nodes.length) throw new Error('链路节点 ID 必须唯一');
  const edges = flow.edges.filter(edge => edge.kind !== 'feedback');
  const pending = new Map(flow.nodes.map(node => [node.id, 0]));
  for (const edge of flow.edges) {
    if (!levels.has(edge.from) || !levels.has(edge.to)) throw new Error('连线引用了未知节点');
    if (edge.kind !== 'feedback') pending.set(edge.to, pending.get(edge.to) + 1);
  }
  const queue = flow.nodes.map(node => node.id).filter(id => pending.get(id) === 0);
  for (const id of queue) {
    for (const edge of edges.filter(edge => edge.from === id)) {
      levels.set(edge.to, Math.max(levels.get(edge.to), levels.get(id) + 1));
      pending.set(edge.to, pending.get(edge.to) - 1);
      if (pending.get(edge.to) === 0) queue.push(edge.to);
    }
  }
  if (queue.length !== flow.nodes.length) throw new Error('流程回边需标记为 feedback');
  return levels;
}

let graphInstance = 0;
function wirePath(from, to, feedback) {
  const ax = from.left + from.width / 2;
  const bx = to.left + to.width / 2;
  const ay = from.top + from.height / 2;
  const by = to.top + to.height / 2;
  if (feedback) {
    const level = Math.min(from.top, to.top) - 9;
    return `M${ax} ${from.top} V${level} H${bx} V${to.top}`;
  }
  if (Math.abs(ax - bx) > 8 && (Math.abs(ay - by) < 12 || from.right + 10 < to.left || to.right + 10 < from.left) && Math.abs(ay - by) < Math.max(from.height, to.height)) {
    const start = ax < bx ? from.right : from.left;
    const end = ax < bx ? to.left : to.right;
    return `M${start} ${ay} H${(start + end) / 2} V${by} H${end}`;
  }
  const start = ay < by ? from.bottom : from.top;
  const end = ay < by ? to.top : to.bottom;
  return `M${ax} ${start} V${(start + end) / 2} H${bx} V${end}`;
}
function connectEdges(graph, wires, nodes, edges, owner) {
  const markerId = `flow-arrow-${++graphInstance}`;
  const marker = svg('marker', {id: markerId, markerWidth: 7, markerHeight: 8, refX: 7, refY: 4, orient: 'auto'});
  marker.append(svg('path', {d: 'M1 1 6 4 1 7', class: 'arrowhead'}));
  const defs = svg('defs', {});
  defs.append(marker);
  const paths = edges.map(edge => svg('path', {class: edge.kind === 'feedback' ? 'wire feedback' : 'wire', 'marker-end': `url(#${markerId})`}));
  wires.append(defs, ...paths);
  const draw = () => {
    const origin = graph.getBoundingClientRect();
    const bounds = new Map();
    for (const [id, node] of nodes) {
      const rect = node.getBoundingClientRect();
      bounds.set(id, {left: rect.left - origin.left, right: rect.right - origin.left, top: rect.top - origin.top, bottom: rect.bottom - origin.top, width: rect.width, height: rect.height});
    }
    paths.forEach((path, index) => {
      const edge = edges[index];
      path.setAttribute('d', wirePath(bounds.get(edge.from), bounds.get(edge.to), edge.kind === 'feedback'));
    });
  };
  const observer = new ResizeObserver(draw);
  observer.observe(graph);
  owner.addEventListener('abort', () => observer.disconnect(), {once: true});
}
function flowGraph(section, owner) {
  const container = element('section', 'block flow-section');
  container.dataset.flow = section.flow;
  const source = config.flows[section.flow];
  const subset = section.nodes && new Set(section.nodes);
  const flow = source && subset ? {
    nodes: source.nodes.filter(node => subset.has(node.id)),
    edges: source.edges.filter(edge => subset.has(edge.from) && subset.has(edge.to))
  } : source;
  container.append(sectionHeading(section));
  if (!flow?.nodes.length) { container.append(element('p', 'empty', '暂无链路节点')); return container; }
  let ranks;
  try { ranks = graphRanks(flow); }
  catch (error) { container.append(element('p', 'empty', error.message)); return container; }
  const scroller = element('div', 'graph-scroll');
  const graph = element('div', 'graph');
  const columns = Math.max(...ranks.values()) + 1;
  graph.style.setProperty('--columns', columns);
  graph.style.setProperty('--wide', `${columns * 117}px`);
  const wires = svg('svg', {'aria-hidden': 'true', class: 'wires'});
  const list = element('ol', 'nodes');
  const details = element('div', 'flow-detail');
  const nodes = new Map();
  const rows = new Map();
  let detailOwner;
  owner.addEventListener('abort', () => detailOwner?.abort(), {once: true});
  function select(node, trigger) {
    detailOwner?.abort();
    detailOwner = new AbortController();
    for (const [id, item] of nodes) item.setAttribute('aria-pressed', String(id === node.id));
    const image = element('div', 'node-visual');
    image.append(icon(node.icon));
    const prose = element('div', 'flow-explain');
    prose.append(element('h3', '', node.label), element('p', '', node.description));
    const facts = [['输入', node.input ?? '未配置'], ['产出', node.output ?? '未配置']];
    const motion = motionSlot(node.slot, image, trigger, detailOwner.signal);
    if (polishedHome && node.slot) {
      const slotLink = link(`FlowNode · ${node.slot}`, '/template#lottie-slots', 'node-spec');
      slotLink.setAttribute('aria-label', `查看 ${node.slot} 动效规格`);
      prose.append(slotLink);
    }
    details.replaceChildren(motion, prose, descriptionList(facts));
    container.dispatchEvent(new CustomEvent('flow-selection', {bubbles: true, detail: {node, trigger}}));
  }
  const ordered = [...flow.nodes].sort((a, b) => ranks.get(a.id) - ranks.get(b.id));
  ordered.forEach((node, index) => {
    const col = ranks.get(node.id);
    const row = (rows.get(col) ?? 0) + 1;
    rows.set(col, row);
    const li = element('li');
    li.style.setProperty('--col', col + 1);
    li.style.setProperty('--row', row);
    li.style.setProperty('--mobile-row', Math.floor(index / 2) + 1);
    li.style.setProperty('--mobile-col', [1, 2, 2, 1][index % 4]);
    const trigger = button('', 'flow-node', () => select(node, 'select'));
    trigger.setAttribute('aria-pressed', 'false');
    trigger.dataset.node = node.id;
    const label = element('span', 'node-title', node.label);
    label.prepend(icon(node.icon));
    trigger.append(label);
    if (polishedHome) {
      trigger.addEventListener('flow-demo', () => select(node, 'demo'));
    } else {
      trigger.append(element('span', 'node-component', 'FlowNode'));
      if (node.slot) trigger.append(element('span', 'node-slot', node.slot));
    }
    trigger.addEventListener('pointerenter', event => {
      if (!polishedHome && event.pointerType === 'mouse' && trigger.getAttribute('aria-pressed') !== 'true') select(node);
    });
    li.append(trigger);
    list.append(li);
    nodes.set(node.id, trigger);
  });
  const accessibleEdges = element('ul', 'sr-only');
  for (const edge of flow.edges) accessibleEdges.append(element('li', '', `${nodes.get(edge.from).firstChild.textContent} 至 ${nodes.get(edge.to).firstChild.textContent}${edge.kind === 'feedback' ? '，反馈' : ''}`));
  graph.append(wires, list, accessibleEdges);
  scroller.append(graph);
  container.append(scroller, details);
  connectEdges(graph, wires, nodes, flow.edges, owner);
  select(ordered[0]);
  return container;
}

function cardGrid(section, cases = false) {
  if (polishedHome && cases) return homepageProjects(section);
  const panel = element('section', 'block');
  const grid = element('div', 'cards');
  for (const item of section.items) {
    const card = element('article', 'card');
    if (item.tag) card.append(element('span', 'card-tag', item.tag));
    card.append(element('h3', '', item.title), element('p', '', item.text));
    if (cases && item.href) card.append(link('查看工作台', item.href, 'card-link'));
    grid.append(card);
  }
  panel.append(sectionHeading(section), grid);
  return panel;
}
function asyncSection(section, transform, format) {
  const panel = element('section', 'block');
  const message = element('div', 'empty', '正在加载内容');
  panel.append(sectionHeading(section), message);
  content(section.file, format).then(data => message.replaceWith(transform(data))).catch(() => { message.textContent = '内容暂不可用'; });
  return panel;
}
function metricView(section) {
  return asyncSection(section, data => {
    const body = element('div', 'metric-body');
    const summary = element('div', 'metric-summary');
    for (const run of data.runs) {
      const card = element('div', 'metric-card');
      card.append(element('span', '', `${run.label} · 末步`), element('strong', '', run.values.at(-1) ?? '未记录'));
      summary.append(card);
    }
    body.append(summary, chartPanel(data), descriptionList([['数据集', data.dataset], ['划分', data.split], ['单位', data.unit], ['来源', data.source || data.label], ['样本数', data.samples ?? '未记录']]));
    return body;
  });
}
function comparison(section) {
  return asyncSection(section, data => {
    const body = element('div', 'metric-body');
    const table = element('table', 'compare-table');
    table.createCaption().textContent = `${data.label} · ${data.dataset} / ${data.split}`;
    const head = table.createTHead().insertRow();
    for (const title of ['运行', '运行 ID', `${data.metric}（末步）`]) {
      const column = element('th', '', title);
      column.scope = 'col';
      head.append(column);
    }
    const tbody = table.createTBody();
    for (const run of data.runs) {
      const row = tbody.insertRow();
      for (const value of [run.label, run.id, run.values.at(-1) ?? '未记录']) row.insertCell().textContent = value;
    }
    body.append(chartPanel(data), table);
    return body;
  });
}
function codeExample(section) {
  return asyncSection(section, source => {
    const body = element('div', 'code-example');
    const bar = element('div', 'code-toolbar');
    const pre = element('pre');
    pre.append(element('code', '', source));
    const copy = button('复制代码', 'action secondary', async () => {
      try { await navigator.clipboard.writeText(source); copy.textContent = '已复制'; }
      catch { window.getSelection()?.selectAllChildren(pre); copy.textContent = '已选中，请复制'; }
    });
    bar.append(element('span', '', section.language), copy);
    body.append(bar, pre, element('p', '', section.note));
    return body;
  }, 'text');
}

const renderers = {Hero: hero, FlowGraph: flowGraph, FeatureGrid: section => cardGrid(section), ExperimentView: metricView,
  CodeExample: codeExample, Comparison: comparison, CaseGrid: section => cardGrid(section, true)};
function renderSection(id, owner) {
  const section = config.sections[id];
  if (!section || !Object.hasOwn(renderers, section.type)) return element('p', 'empty', `未知组件 ${id}`);
  const rendered = renderers[section.type](section, owner);
  rendered.id = id;
  return rendered;
}
function configureTheme() {
  for (const key of ['background', 'surface', 'mint', 'blue']) {
    const color = config.theme[key];
    if (/^#[\da-f]{6}$/i.test(color)) document.documentElement.style.setProperty(`--${key}`, color);
  }
}
function enterHomepage() {
  if (reduceMotion.matches || config.currentPage !== '/') return;
  try {
    if (sessionStorage.getItem('swan-showcase-entrance')) return;
    sessionStorage.setItem('swan-showcase-entrance', 'played');
  } catch { /* A private browser can still play the entrance. */ }
  document.body.classList.add('first-entry');
  const sweep = element('div', 'entry-sweep');
  sweep.setAttribute('aria-hidden', 'true');
  document.body.append(sweep);
  sweep.addEventListener('animationend', () => { sweep.remove(); document.body.classList.remove('first-entry'); }, {once: true});
}

configureTheme();
siteFooter();
const pageOwner = new AbortController();
if (currentPage.layout === 'template') {
  const module = document.createElement('script');
  module.src = assetURL('assets/template.js');
  module.onerror = () => main.append(element('p', 'empty', '模板页暂不可用'));
  document.head.append(module);
} else {
  for (const id of currentPage.sections ?? []) main.append(renderSection(id, pageOwner.signal));
  if (polishedHome) connectHomepage(pageOwner.signal);
  else enterHomepage();
}
