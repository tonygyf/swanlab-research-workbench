'use strict';

const config = JSON.parse(document.getElementById('site-config').textContent).workbench;
const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const requested = query.get('profile');
const activeProfile = Object.hasOwn(config.profiles, requested) ? requested : config.defaultProfile;
const registry = config.profiles[activeProfile];
const resultTabs = [['overview', '总览'], ['activity', '实验动态'], ['comparison', '指标对照'], ['history', '历史证据']];
const workspaceTabs = [['results', '实验结果'], ['walk', '链路拆解'], ['methods', '方法分支']];
let activity = {message: '正在读取配置…'};
let profile;

function node(tag, text, className) {
  const item = document.createElement(tag);
  if (text != null) item.textContent = text;
  if (className) item.className = className;
  return item;
}
function safeURL(value) {
  if (!value) return null;
  try {
    const url = new URL(value, location.origin);
    if (['http:', 'https:'].includes(url.protocol)) return url;
  } catch { /* Invalid destinations remain text. */ }
  return null;
}
function hubLink(value) {
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) {
    return config.hubBase == null ? null : safeURL(config.hubBase ? config.hubBase.replace(/\/$/, '') + value : siteURL(value));
  }
  return /^https?:\/\//i.test(value) ? safeURL(value) : null;
}
function link(label, url, className) {
  const anchor = node(url ? 'a' : 'span', label, className);
  if (url) {
    anchor.href = url.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
  }
  return anchor;
}
async function readJSON(url) {
  const response = await fetch(url, {cache: 'no-store'});
  if (!response.ok) throw new Error(response.status);
  return response.json();
}
function localFile(path) {
  return typeof path === 'string' && /^content\/(?:[\w-]+\/)*[\w-]+\.json$/.test(path) ? siteURL(`/showcase/${path}`) : null;
}
function setLink(id, url) {
  const anchor = $(id);
  anchor.hidden = !url;
  if (url) {
    anchor.href = url.href;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
  }
}
function panel(title) {
  const section = node('section', null, 'surface');
  section.append(node('h2', title));
  return section;
}
function statusLabel(status) {
  return {running:'运行中', queued:'待运行', smoke:'冒烟中', retrying:'重试中', stalled:'停滞', done:'已完成', failed:'失败', oom:'显存不足', blocked:'阻塞', interrupted:'已中断', killed:'已终止', stopped:'已停止'}[status] || '状态待核实';
}
const needsAttention = new Set(['failed', 'oom', 'blocked', 'stalled', 'interrupted', 'killed']);

function score(metric) {
  return Number.isFinite(metric.value) ? `${Number(metric.value.toFixed(2)).toLocaleString('zh-CN', {minimumFractionDigits:2,maximumFractionDigits:2})}${metric.unit || ''}` : '待验证';
}
function scope(metric) {
  return [metric.dataset, metric.split, Number.isFinite(metric.samples) ? `${metric.samples.toLocaleString('zh-CN')} 张` : ''].filter(Boolean).join(' · ');
}
function evidenceRows(parent, metric) {
  const provenance = [metric.evidence, metric.sourceField].filter(Boolean).join(' · ');
  if (provenance) parent.append(node('small', provenance));
  if (Number.isFinite(metric.seeds)) parent.append(node('small', `${metric.seeds} 种子`));
  const source = hubLink(metric.href);
  if (source) parent.append(link('原始证据 ↗', source, 'evidence-link'));
}
function overview() {
  const container = node('div');
  const [primary, ...references] = profile.metrics;
  if (primary) {
    const grid = node('div');
    grid.id = 'spotlight';
    if (!references.length) grid.classList.add('single-result');
    const hero = node('article', null, 'result-hero');
    if (scope(primary)) hero.append(node('small', scope(primary), 'metric-scope'));
    hero.append(node('h2', primary.label), node('div', score(primary), 'result-score'));
    if (primary.model) hero.append(node('div', primary.model));
    evidenceRows(hero, primary);
    grid.append(hero);
    if (references.length) {
      const side = node('div', null, 'result-side');
      for (const metric of references.slice(0, 3)) {
        const card = node('article', null, 'result-card');
        card.append(node('span', metric.label), node('strong', score(metric)));
        if (scope(metric)) card.append(node('small', scope(metric)));
        evidenceRows(card, metric);
        side.append(card);
      }
      grid.append(side);
    }
    container.append(grid);
  }
  const goal = panel('实验目标与验收');
  goal.append(node('p', profile.goal || '尚未登记研究目标。'));
  container.append(goal);
  return container;
}
function comparison() {
  const container = panel('指标对照');
  const scroll = node('div', null, 'table-scroll');
  const table = node('table');
  const head = table.createTHead().insertRow();
  for (const label of ['实验指标', '数值', '数据与划分', '配置和证据']) {
    const th = node('th', label);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const metric of profile.metrics) {
    const row = body.insertRow();
    for (const value of [metric.label, score(metric), scope(metric) || '待填写']) row.insertCell().textContent = value;
    const details = row.insertCell();
    if (metric.model) details.append(node('div', metric.model));
    evidenceRows(details, metric);
  }
  scroll.append(table);
  container.append(scroll);
  return container;
}
function history() {
  const section = panel('历史证据');
  const items = node('ul', null, 'evidence-list');
  for (const entry of profile.history) {
    const item = node('li');
    item.append(link(entry.label, hubLink(entry.href)));
    if (entry.href && !hubLink(entry.href)) item.append(node('small', entry.href, 'source-path'));
    items.append(item);
  }
  section.append(profile.history.length ? items : node('p', '尚未登记历史证据。'));
  return section;
}
function drawActivity(target, expanded = false) {
  const {phases, note, message} = activity;
  target.replaceChildren();
  if (message) target.append(node('p', message));
  const candidates = (phases || []).filter(job => expanded || job.status !== 'done');
  for (const job of (expanded ? candidates : candidates.slice(0, 3))) {
    const card = node('div', null, 'run-task');
    card.dataset.status = job.status;
    card.classList.toggle('attention', needsAttention.has(job.status));
    const title = node('div', null, 'run-task-top');
    title.append(node('strong', job.title), node('span', statusLabel(job.status), 'run-status'));
    card.append(title);
    if (job.subphase) card.append(node('small', job.subphase));
    if (Number.isFinite(job.eta_at) && ['running', 'smoke'].includes(job.status)) {
      const value = new Intl.DateTimeFormat('zh-CN', {timeZone:'Asia/Shanghai', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit'}).format(job.eta_at * 1000);
      card.append(node('small', `预计 ${value}`));
    }
    target.append(card);
  }
  if (!message && !candidates.length) target.append(node('p', expanded || !phases?.length ? '当前没有已登记的任务。' : '当前没有运行或排队的任务。'));
  if (note) target.append(node('small', note, 'run-note'));
}
function adaptActivity(data) {
  if (profile.activity?.format === 'smtr') {
    const focus = data.focus;
    const phases = [...focus.running, ...focus.failed, ...focus.upcoming].map(job => ({
      title: job.label || job.name,
      status: job.status,
      subphase: [job.gpu != null ? `GPU ${job.gpu}` : '', job.point?.epoch ? `第 ${job.point.epoch} 轮` : '', job.stale ? '状态已过期' : ''].filter(Boolean).join(' · '),
      eta_at: job.stale ? null : job.eta,
    }));
    return {phases, note: `${focus.done}/${focus.total} 个阶段已完成 · ${focus.queued} 排队`};
  }
  if (profile.activity?.format === 'darktext') {
    const phases = data.ensemble_v2?.phases || [];
    return {phases, note: phases.length ? `${phases.filter(job => job.status === 'done').length}/${phases.length} 个阶段已完成` : ''};
  }
  if (!Array.isArray(data.phases)) throw new Error('运行状态缺少 phases');
  return data;
}
let refreshing = false;
async function refreshActivity() {
  if (refreshing) return;
  const destination = localFile(profile.activity?.file) || hubLink(profile.links?.activity);
  if (!destination) { activity = {message: '尚未配置运行状态来源。'}; }
  else {
    refreshing = true;
    try { activity = adaptActivity(await readJSON(destination)); }
    catch { activity = {message: '运行状态暂不可读。'}; }
    finally { refreshing = false; }
  }
  drawActivity($('live'));
  const detail = $('activity-detail');
  if (detail) drawActivity(detail, true);
}
function experimentActivity() {
  const section = panel('实验动态');
  const detail = node('div');
  detail.id = 'activity-detail';
  drawActivity(detail, true);
  section.append(detail);
  const source = hubLink(profile.links?.activity);
  if (source) section.append(link('来源记录 ↗', source, 'evidence-link'));
  if (source || localFile(profile.activity?.file)) {
    const refresh = node('button', '刷新状态', 'inline-control');
    refresh.type = 'button';
    refresh.addEventListener('click', refreshActivity);
    section.append(refresh);
  }
  return section;
}

function state() {
  const [mode, section] = location.hash.slice(1).split('/');
  if (mode === 'walk') return {mode, section};
  if (mode === 'methods') return {mode};
  return {mode:'results', section: resultTabs.some(([id]) => id === section) ? section : 'overview'};
}
function flow(selected) {
  const wrap = panel('从输入到结果');
  if (profile.flow.description) wrap.append(node('p', profile.flow.description));
  const track = node('ol');
  track.id = 'flow';
  const details = node('section', null, 'trace-detail');
  details.id = 'flow-detail';
  const nodes = profile.flow.nodes;
  const focused = nodes.find(stage => stage.id === selected) || nodes[0];
  const controls = new Map();
  const activate = stage => {
    controls.forEach((button, id) => button.setAttribute('aria-pressed', String(id === stage.id)));
    details.replaceChildren(node('h3', stage.title), node('p', `输入 ${stage.input || '待填写'}`), node('p', `输出 ${stage.output || '待填写'}`));
    if (stage.parts?.length) {
      const more = node('details');
      more.open = true;
      const parts = node('ol');
      stage.parts.forEach(part => parts.append(node('li', part)));
      more.append(node('summary', '内部组件'), parts);
      details.append(more);
    }
  };
  for (const stage of nodes) {
    const cell = node('li');
    const button = node('button', stage.title);
    button.type = 'button';
    button.addEventListener('click', () => {
      historyReplaceStage(stage.id);
      activate(stage);
    });
    controls.set(stage.id, button);
    cell.append(button);
    track.append(cell);
  }
  wrap.append(track);
  if (profile.flow.feedback) wrap.append(node('p', profile.flow.feedback, 'trace-feedback'));
  if (focused) { activate(focused); wrap.append(details); }
  else wrap.append(node('p', '尚未配置链路节点。'));
  const original = hubLink(profile.links?.walk);
  if (original) wrap.append(link('打开原项目 ↗', original, 'evidence-link'));
  return wrap;
}
function historyReplaceStage(id) {
  window.history.replaceState(null, '', `#walk/${encodeURIComponent(id)}`);
}
function methods() {
  const section = panel('方法分支');
  const rows = node('div');
  rows.id = 'branches';
  for (const item of profile.methods) {
    const details = node('details');
    const stage = profile.flow.nodes.find(entry => entry.id === item.stage);
    details.append(node('summary', item.label), node('p', item.status), node('p', item.detail));
    if (stage) {
      const anchor = node('a', `查看位置 · ${stage.title}`);
      anchor.href = `#walk/${encodeURIComponent(stage.id)}`;
      details.append(anchor);
    }
    const source = hubLink(item.href);
    if (source) details.append(link('来源 ↗', source, 'evidence-link'));
    rows.append(details);
  }
  section.append(profile.methods.length ? rows : node('p', '尚未登记方法分支。'));
  return section;
}
function tabButton(label, hash, selected = false) {
  const button = node('button', label);
  button.type = 'button';
  button.setAttribute('aria-pressed', String(selected));
  button.addEventListener('click', () => { location.hash = hash; });
  return button;
}
function renderView() {
  const {mode, section} = state();
  for (const button of $('workbench-tabs').children) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  if (mode === 'walk') {
    let selection;
    try { selection = decodeURIComponent(section || ''); } catch { selection = ''; }
    $('view').replaceChildren(flow(selection));
    return;
  }
  if (mode === 'methods') { $('view').replaceChildren(methods()); return; }
  const tabs = node('nav', null, 'section-nav');
  tabs.setAttribute('aria-label', '实验结果分区');
  for (const [id, label] of resultTabs) tabs.append(tabButton(label, `results/${id}`, id === section));
  const views = {overview, activity: experimentActivity, comparison, history};
  $('view').replaceChildren(tabs, views[section]());
}

async function start() {
  profile = await readJSON(localFile(registry.file));
  const root = document.documentElement;
  for (const [key, css] of [['accent','--s-accent'],['deep','--s-deep'],['soft','--s-soft'],['heroDeep','--workspace-deep']]) {
    const color = profile.theme[key];
    if (/^#[\da-f]{6}$/i.test(color)) root.style.setProperty(css, color);
  }
  document.title = `${profile.name} · 实验工作台`;
  $('brand').textContent = profile.name;
  $('title').textContent = profile.title;
  $('description').textContent = profile.description;
  $('chips').replaceChildren(...profile.tags.map(tag => node('span', tag)));
  for (const [id, preset] of Object.entries(config.profiles)) {
    const option = node('option', preset.label);
    option.value = id;
    $('projects').append(option);
  }
  $('projects').value = activeProfile;
  $('projects').addEventListener('change', () => {
    const url = new URL(location.href);
    url.searchParams.set('profile', $('projects').value);
    url.hash = '';
    location.assign(url);
  });
  setLink('native', hubLink(profile.links?.native));
  setLink('native-side', hubLink(profile.links?.native));
  for (const [id, label] of workspaceTabs) {
    const button = tabButton(label, id === 'results' ? 'results/overview' : id);
    button.dataset.mode = id;
    $('workbench-tabs').append(button);
  }
  renderView();
  window.addEventListener('hashchange', renderView);
  await refreshActivity();
  if (hubLink(profile.links?.activity)) setInterval(() => { if (!document.hidden) refreshActivity(); }, 30000);
}
start().catch(() => {
  $('title').textContent = '工作台配置暂不可读';
  $('live').textContent = '运行状态不可用。';
});
