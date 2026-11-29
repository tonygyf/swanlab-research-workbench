'use strict';
const $ = id => document.getElementById(id);
const steps = {
  image: ['文字图像', '输入', '同一个模型可以接收不同宽度的图。短图按宽高比分桶，长图切成左、右、中三个互相重叠的片段。'],
  stem: ['卷积入口', '固定骨干', '把原图压成网格。每格保存附近一小块图像的线索，宽度方向仍保留从左到右的顺序。'],
  mix: ['FocalSVTR', '视觉特征混合', '先用小窗口找细笔画，再扩大视野找完整字符。门值决定每个位置从近处、远处和全图取多少信息。'],
  prompt: ['已读子串', 'SMTR 解码', '把最近五个字符变成一个查询。就像用手指按住刚读过的词，下一步知道该从哪里继续。'],
  match: ['找图中位置', 'SMTR 解码', '拿着刚才的查询在特征网格里找对应区域，再从附近读出一个新字符。图中的亮格示意这个搜索过程。'],
  read: ['读出下一字', 'SMTR 解码', '把匹配到的视觉特征变成字符分数。读出一个字符后更新子串，循环直到模型输出结束符。'],
  output: ['识别结果', '输出', '短图直接读完整串。长图先读左右，再用中片补接交界处的字符。'],
  train: ['训练数据流', '仅训练时', '图像提供视觉特征。人工标注同时提供五字符提示和正确邻字。交叉熵比较预测分数与答案，梯度再回到模型。'],
};
const explodedParts = {
  mix: [['scale3', '3×3'], ['scale5', '5×5'], ['scale7', '7×7'], ['global', '全图均值'], ['gate', '尺度门'],
    ['mixnorm', '混合前归一化'], ['ffnnorm', 'FFN 前归一化'], ['ffn', '通道 FFN']],
  prompt: [['promptpos', '位置向量'], ['queryattn', '子串查询']],
  match: [['matchattn', '图像匹配']],
  read: [['headnorm', '分类前归一化']],
};
const deckNames = {mix:'末段第一个 Focal 块', prompt:'五字符提示', match:'视觉匹配', read:'字符读出'};
const extraParts = {mix:[['ctxmod','乘法调制']], prompt:[['prompt_qnorm','提示查询端归一化'], ['prompt_kvnorm','提示内容端归一化']],
  match:[['match_qnorm','匹配查询端归一化'], ['match_kvnorm','匹配视觉端归一化']]};
const trainingEdges = [
  ['image', '.train-augment', 'forward'], ['.train-augment', 'stem', 'forward'],
  ['.train-label', 'prompt', 'label'], ['prompt', 'match', 'label'], ['.train-label', '.train-target', 'label'],
  ['read', '.train-loss', 'forward'], ['.train-target', '.train-loss', 'label'], ['.train-loss', '.train-update', 'forward'],
  ['.train-update', 'mix', 'gradient'], ['.train-update', 'match', 'gradient'],
];
const svgNS = 'http://www.w3.org/2000/svg';
const playback = [['image', 0], ['stem', 0], ['mix', 0], ['prompt', 0], ['match', 0], ['read', 0],
  ['prompt', 1], ['match', 1], ['read', 1], ['output', 1]];
const groups = {clean:'原图', blur:'模拟模糊', lowres:'模拟低清', curve:'模拟弯曲', long26:'长文本 26–35', long36:'长文本 36–55', long56:'长文本 56+'};
const testGroups = {Common:'Common', Union14M:'Union14M', LTB:'长文本总体', curve:'真实曲形', multi_oriented:'多方向',
  artistic:'艺术字', contextless:'无上下文', salient:'显著文本', multi_words:'多词', general:'普通',
  LTB_26_35:'长文本 26–35', LTB_36_55:'长文本 36–55', LTB_56:'长文本 56+',
  LTB_repeat5:'长文本 · 有重复五字串', LTB_unique5:'长文本 · 无重复五字串',
  IIIT5k:'IIIT5k', SVT:'SVT', IC13_857:'IC13', IC15_1811:'IC15', SVTP:'SVTP', CUTE80:'CUTE80'};
let state = {modules:{}, scores:{}, samples:{}, selected:[], training:{}, shapes:{}, queue:{}};
let currentLtbJobs;
let devScope = 'Demo Dev（120 张）';
const formalScope = 'Demo Test（120 张）';
const metricPercent = (value, scope) => value.toFixed(2) + '% · ' + scope;
const reproductionScope = label => label.startsWith('Common') ? 'Common · Demo'
  : label.startsWith('Union14M') ? 'Union14M · Demo' : formalScope;
const testCounts = Object.fromEntries(Object.keys(testGroups).map(key => [key, 120]));
function testScope(metric, ctc=false) {
  const bins = {'LTB 26–35':'LTB_26_35','LTB 36–55':'LTB_36_55','LTB ≥56':'LTB_56'};
  const key = bins[metric] || metric;
  if (key.startsWith('LTB ') || key === 'LTB') return formalScope;
  const count = testCounts[key];
  return (testGroups[key] || metric) + (count ? `（${count.toLocaleString()} 张）` : '（该子集样本数未同步）');
}
let currentStage = 'image';
let currentModule = '';
let example = 'clean';
let promptOffset = 0;
let playing = false;
let timer = null;

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}
function delta(value) {
  return (value >= 0 ? '+' : '−') + Math.abs(value).toFixed(2) + ' pp';
}
function status(key) {
  const training = state.training[key];
  if (training?.critical) return '承重墙';
  if (training?.paired.length === 3) return '重训未确认承重';
  if (training?.paired.length) return `重训 ${training.paired.length}/3`;
  if (state.selected.includes(key)) return 'Top-5 · 待重训';
  if (state.supplement?.selected?.includes(key)) return '补充筛选 · 待重训';
  if (state.supplement?.training_only?.includes(key)) return '仅训练 · 待重训';
  if (state.scores[key]) return '推理筛选';
  return state.modules[key]?.stage === 'train' ? '训练期干预' : '待评测';
}
function sourceLink(mod) {
  const link = element('a', mod.file);
  link.href = mod.source;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}
function buildComponentDeck() {
  for (const [stage, pieces] of Object.entries(explodedParts)) {
    const column = element('section', undefined, 'component-column');
    column.dataset.owner = stage;
    column.append(element('h3', deckNames[stage]));
    const row = element('div', undefined, stage === 'mix' ? 'component-row focal-row' : 'component-row');
    for (const [id, name] of [...pieces, ...(extraParts[stage] || [])]) {
      const button = element('button', undefined, 'component-piece');
      button.type = 'button';
      button.dataset.component = id;
      if (!pieces.some(([primary]) => primary === id)) button.dataset.supplement = '';
      button.append(smtrOperatorFigure(id, true), element('b', name));
      button.onclick = () => { stop(); showStage(stage, id); };
      row.append(button);
    }
    column.append(row);
    $('component-columns').append(column);
  }
}
function animatePieces() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const column of document.querySelectorAll('[data-owner]')) {
    const origin = document.querySelector(`[data-stage="${column.dataset.owner}"] .drawing`).getBoundingClientRect();
    for (const [index, piece] of [...column.querySelectorAll('button:not([hidden])')].entries()) {
      for (const previous of piece.getAnimations()) previous.cancel();
      const target = piece.getBoundingClientRect();
      const dx = origin.left + origin.width / 2 - target.left - target.width / 2;
      const dy = origin.top + origin.height / 2 - target.top - target.height / 2;
      piece.animate([{opacity: 0, transform: `translate(${dx}px,${dy}px) scale(.32) rotate(-10deg)`},
        {opacity: 1, transform: 'translate(0,0) scale(1) rotate(0)'}],
      {duration: 475, delay: index * 44, fill: 'backwards', easing: 'cubic-bezier(.16,.75,.29,1.11)'});
    }
  }
  window.setTimeout(drawWires, 800);
}
function drawWires() {
  if ($('walk').hidden) return;
  const wires = $('component-wires');
  wires.replaceChildren();
  if (!$('component-deck').hidden) {
    const origin = wires.getBoundingClientRect();
    for (const column of document.querySelectorAll('[data-owner]')) {
      const owner = document.querySelector(`[data-stage="${column.dataset.owner}"]`).getBoundingClientRect();
      const target = column.getBoundingClientRect();
      const x1 = owner.left + owner.width / 2 - origin.left;
      const y1 = owner.bottom - origin.top;
      const x2 = target.left + target.width / 2 - origin.left;
      const y2 = target.top - origin.top + 2;
      const bend = y2 - Math.min(20, Math.abs(y2 - y1) / 2);
      const wire = document.createElementNS(svgNS, 'path');
      wire.setAttribute('d', `M${x1},${y1} V${bend} H${x2} V${y2}`);
      wires.append(wire);
    }
    const mixing = document.querySelector('[data-component=gate]').getBoundingClientRect();
    const mixIn = mixing.left + mixing.width / 2 - origin.left;
    const mixTop = mixing.top - origin.top;
    for (const id of ['scale3', 'scale5', 'scale7', 'global']) {
      const source = document.querySelector(`[data-component=${id}]`).getBoundingClientRect();
      if (Math.abs(mixing.top - source.bottom) > 32) continue;
      const x = source.left + source.width / 2 - origin.left;
      const y = source.bottom - origin.top;
      const bend = (y + mixTop) / 2;
      const wire = document.createElementNS(svgNS, 'path');
      wire.classList.add('mix-wire');
      wire.setAttribute('d', `M${x},${y} V${bend} H${mixIn} V${mixTop}`);
      wires.append(wire);
    }
    const track = $('replacement-track');
    const selected = document.querySelector('[data-component][aria-pressed="true"]');
    if (!track.hidden && selected?.offsetParent) {
      const part = selected.offsetParent.getBoundingClientRect();
      const target = track.getBoundingClientRect();
      const x = part.left + selected.offsetLeft + selected.offsetWidth / 2 - origin.left;
      const y = part.top + selected.offsetTop + selected.offsetHeight - origin.top;
      const end = target.top - origin.top;
      const wire = document.createElementNS(svgNS, 'path');
      wire.classList.add('replacement-wire');
      const span = selected.closest('.component-column').getBoundingClientRect();
      const lane = x + selected.offsetWidth / 2 + 3;
      const lead = span.bottom - origin.top - y > 12 ? `V${y + 5} H${lane}` : '';
      wire.setAttribute('d', `M${x},${y} ${lead} V${end}`);
      wires.append(wire);
    }
  }
  const train = $('training-wires');
  train.replaceChildren();
  if ($('training-map').hidden) return;
  const origin = train.getBoundingClientRect();
  const defs = document.createElementNS(svgNS, 'defs');
  for (const kind of ['forward', 'label', 'gradient']) {
    const marker = document.createElementNS(svgNS, 'marker');
    marker.setAttribute('id', 'training-arrow-' + kind);
    marker.setAttribute('viewBox', '0 0 7 7');
    marker.setAttribute('refX', '6');
    marker.setAttribute('refY', '3.5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto');
    const head = document.createElementNS(svgNS, 'path');
    head.setAttribute('d', 'M1 1 L6 3.5 L1 6');
    head.classList.add(`train-wire-${kind}`);
    marker.append(head);
    defs.append(marker);
  }
  train.append(defs);
  for (const [from, to, kind] of trainingEdges) {
    const selector = value => value.startsWith('.') ? value : `[data-stage="${value}"]`;
    const alignment = from === 'prompt' && to === 'match';
    const a = document.querySelector(selector(from) + (alignment ? ' .drawing' : '')).getBoundingClientRect();
    const b = document.querySelector(selector(to) + (alignment ? ' .drawing' : '')).getBoundingClientRect();
    const ax = a.left + a.width / 2 - origin.left;
    const bx = b.left + b.width / 2 - origin.left;
    const sy = a.top - origin.top;
    const ty = b.top - origin.top;
    const bottom = a.bottom - origin.top;
    const path = document.createElementNS(svgNS, 'path');
    if (kind === 'gradient') {
      const floor = origin.height - (to === 'match' ? 10 : 16);
      path.setAttribute('d', `M${ax},${bottom} V${floor} H${bx} V${b.bottom - origin.top}`);
    } else if ((alignment || Math.abs(sy - ty) < 22) && a.right < b.left) {
      path.setAttribute('d', `M${a.right - origin.left},${sy + a.height / 2} L${b.left - origin.left},${ty + b.height / 2}`);
    } else {
      const descending = a.top < b.top;
      const startY = descending ? bottom : sy;
      const endY = descending ? ty : b.bottom - origin.top;
      const bend = (startY + endY) / 2;
      path.setAttribute('d', `M${ax},${startY} C${ax},${bend} ${bx},${bend} ${bx},${endY}`);
    }
    path.classList.add(`train-wire-${kind}`);
    path.dataset.link = `${from} → ${to}`;
    path.setAttribute('marker-end', `url(#training-arrow-${kind})`);
    train.append(path);
  }
}
function renderReplacement(ranking) {
  const track = $('replacement-track');
  const mod = state.modules[currentModule];
  const candidate = state.replacements?.[currentModule];
  track.hidden = $('component-deck').hidden || !mod || !candidate;
  if (track.hidden) return;
  const label = element('span', mod.title, 'replacement-anchor');
  const title = element('strong', candidate.name);
  const progress = replacementProgress(candidate, ranking);
  const result = screeningResult(candidate.arm);
  const stage = element('span', progress.label, 'replacement-status');
  const history = [candidate.legacy_epoch && '旧首轮已跑', candidate.legacy_f1 && '有旧 F1 训练'].filter(Boolean);
  const links = element('div', undefined, 'replacement-links');
  for (const [name, href] of [['论文', candidate.paper], ['开源实现', candidate.code]]) {
    const link = element('a', name);
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener';
    links.append(link);
  }
  track.replaceChildren(label, element('span', '⤷', 'replacement-arrow'), title, stage,
    smtrOperatorFigure(candidate.arm, true), element('p', candidate.idea), element('p', candidate.cost, 'replacement-cost'), links);
  if (result) track.append(element('span', 'seed42 · W-Avg '+metricPercent(result.score*100,devScope)
    +' · 对照 '+delta(result.gain*100), 'replacement-cost'));
  if (candidate.arm === 'dyt_prompt_kvnorm') {
    const method = element('a','看 DyT 逐图证据 →');
    method.href = '#methods';
    links.prepend(method);
  }
  if (history.length) track.append(element('span', history.join(' · '), 'replacement-cost'));
}
function screeningResult(arm) {
  const jobs = state.ltb_jobs || [];
  const completed42 = name => jobs.find(job=>job.arm===name && job.seed==='42' && job.status==='complete')?.peak?.w_avg;
  const base = completed42('control');
  const score = completed42(arm);
  return base == null || score == null ? null : {score, gain:score-base};
}
function rankedSlots() {
  const candidates = Object.entries(state.replacements || {});
  const promoted = state.ltb_screening?.promoted;
  if (promoted) return promoted.map(arm=>candidates.find(([,candidate])=>candidate.arm===arm)).filter(Boolean);
  return candidates.map(([key,candidate])=>[key,candidate,screeningResult(candidate.arm)])
    .filter(([, , result])=>result?.gain > 0).sort((a,b)=>b[2].score-a[2].score).slice(0,3);
}
function replacementProgress(candidate, ranking) {
  const jobs = (state.ltb_jobs || []).filter(job => job.arm.split('+').includes(candidate.arm));
  const singles = jobs.filter(job => job.arm === candidate.arm);
  const finished = singles.filter(job => job.status === 'complete').length;
  const active = jobs.find(job => job.status === 'running');
  const rank = ranking.findIndex(([,entry])=>entry.arm===candidate.arm);
  const promoted = state.ltb_screening?.promoted;
  const selected = state.ltb_route?.selected;
  if (selected?.split('+').includes(candidate.arm)) return {kind:'confirmed', label:'结构已冻结'};
  if (jobs.some(job => job.status === 'failed')) return {kind:'failed', label:'训练异常'};
  if (promoted && rank >= 0) {
    if (active) return {kind:'running', label:'已晋级 · 训练 seed '+active.seed};
    return {kind:'confirmed', label:`已晋级 · ${finished}/3`};
  }
  if (active) return {kind:'running', label:'初筛训练中'};
  if (promoted && finished) return {kind:'screened', label:'未晋级'};
  if (rank >= 0) return {kind:'leading', label:`暂列第 ${rank+1}`};
  if (finished) return {kind:'screened', label:'初筛已出分'};
  if (candidate.ltb_smoke && !singles.length) return {kind:'smoke', label:'冒烟已过'};
  return {kind:'queued', label:singles.length ? '等待初筛' : '待排队'};
}
function renderReplacementOverview() {
  const strip = $('replacement-overview');
  const total = Object.keys(state.replacements || {}).length;
  strip.hidden = !total;
  if (!total) return;
  const ranking = rankedSlots();
  const promoted = state.ltb_screening?.promoted;
  const heading = state.ltb_route?.selected ? '冻结结构与晋级记录'
    : promoted ? '已晋级三种子验证' : '暂时领先的替换候选';
  const nodes = [element('strong', heading)];
  const list = element('div',undefined,'replacement-shortlist');
  for (const [id, candidate] of ranking) {
    const part = state.modules[id];
    const name = candidate.name.split(' · ')[0].split(' 启发')[0];
    const result = screeningResult(candidate.arm);
    const button = element('button',`${part.title} → ${name}${result ? ' · '+delta(result.gain*100) : ''}`);
    button.type = 'button';
    button.onclick = () => {
      openPiece(id);
      document.querySelector(`[data-component="${id}"]`).focus();
    };
    list.append(button);
  }
  if (ranking.length) nodes.push(list,element('small',`seed42 · W-Avg 相对原结构 · ${devScope}`));
  else nodes.push(element('span',promoted ? '没有候选晋级' : '等待初筛出分'));
  const jump = element('button', `展开全部 ${total} 个候选`, 'all-replacements');
  jump.type = 'button';
  jump.hidden = !$('component-deck').hidden;
  jump.onclick = () => {
    setExploded(true);
    document.querySelector('[data-component]:has(.slot-candidate)')?.focus();
  };
  nodes.push(jump);
  strip.replaceChildren(...nodes);
}
function selectPieces(id) {
  const arms = new Set((state.ltb_jobs || []).filter(job=>job.status==='running').flatMap(job=>job.arm.split('+')));
  const ranking = rankedSlots();
  const owners = new Set();
  const extraPriority = Object.entries(state.supplement?.screen_deltas || {}).sort((a, b) => a[1] - b[1])
    .slice(0, 2).map(([key]) => key);
  for (const button of document.querySelectorAll('[data-component]')) {
    const key = button.dataset.component;
    const candidate = state.replacements?.[key];
    if ('supplement' in button.dataset) button.hidden = !candidate && key !== id && !extraPriority.includes(key) && !state.training[key]?.critical;
    button.setAttribute('aria-pressed', String(key === id));
    const running = Boolean(candidate && arms.has(candidate.arm));
    button.classList.toggle('architecture-active',running);
    button.classList.toggle('shortlist',state.selected.includes(key) || extraPriority.includes(key));
    button.classList.toggle('critical',Boolean(state.training[key]?.critical));
    button.classList.toggle('replacement-leader',ranking.some(([id])=>id===key));
    if (running) owners.add(state.modules[key]?.stage);
    if (candidate) {
      const progress = replacementProgress(candidate, ranking);
      let chip = button.querySelector('.slot-candidate');
      if (!chip) {
        chip = element('span', undefined, 'slot-candidate');
        chip.append(element('b'), element('span'));
        button.append(chip);
      }
      chip.dataset.state = progress.kind;
      chip.firstElementChild.textContent = '↳ ' + candidate.name.split(' · ')[0].split(' 启发')[0];
      const result = screeningResult(candidate.arm);
      chip.lastElementChild.textContent = result ? `${progress.label} · ${delta(result.gain*100)}` : progress.label;
    }
    button.title = state.modules[key]?.title || '';
  }
  for (const node of document.querySelectorAll('#diagram [data-stage]')) {
    node.classList.toggle('architecture-active',owners.has(node.dataset.stage));
    node.classList.toggle('critical',Object.entries(state.training).some(([key,value]) =>
      value.critical && state.modules[key]?.stage===node.dataset.stage));
  }
  renderReplacement(ranking);
  requestAnimationFrame(drawWires);
}
function tokenTrace() {
  const sample = state.samples[example];
  const chars = [...(sample?.pred || '')];
  const target = [...(sample?.target || '')];
  const training = !$('training-map').hidden;
  const prompt = training ? target.slice(1, 6) : chars.slice(promptOffset, promptOffset + 5);
  $('prompt-tokens').replaceChildren(...Array.from({length:5}, (_,i) => element('span', prompt[i]?.toUpperCase() || '·')));
  $('prompt-title').textContent = training ? '标注子串' : '已读子串';
  $('prompt-caption').textContent = training ? '正向 / 反向提问' : '记住最近五字';
  $('read-token').textContent = training ? 'P' : chars[promptOffset + 5]?.toUpperCase() || '⊣';
  $('read-title').textContent = training ? '预测邻字' : '读出下一字';
  $('read-caption').textContent = training ? '输出类别分数' : '重复到结束';
  $('output-text').textContent = sample?.pred || (sample ? '〈空输出〉' : '等待样本');
  $('output-text').title = sample?.pred || '';
  $('output-mode').textContent = sample?.group.startsWith('long') ? '三片拼接' : '逐字输出';
  $('training-example-text').textContent = sample?.target || '';
  const answer = target.length >= 7 ? [target[0], target[6]] : [];
  $('training-answer-text').textContent = answer.length ? `前 ${answer[0]} ／ 后 ${answer[1]}` : '正向 / 反向答案';
  const img = $('sample-image');
  img.hidden = !sample;
  if (sample) {
    const url = './images/' + example + '.svg';
    if (!img.getAttribute('src') || img.getAttribute('src') !== url) img.src = url;
  }
}
function showStage(stage, moduleId = '') {
  currentStage = stage;
  const active = document.querySelector('button[data-stage="' + stage + '"]');
  const diagram = $('diagram');
  const signal = $('flow-signal');
  const scene = diagram.getBoundingClientRect();
  const part = active?.getBoundingClientRect();
  signal.classList.toggle('moving', playing && stage !== 'train');
  if (part && scene.width) {
    signal.style.left = (part.left + part.width / 2 - scene.left) + 'px';
    signal.style.top = (part.top + 45 - scene.top) + 'px';
  }
  const available = Object.entries(state.modules).filter(([,m]) => m.stage === stage);
  currentModule = moduleId || (available.some(([id])=>id===currentModule) ? currentModule : available[0]?.[0]) || '';
  selectPieces(currentModule);
  for (const node of document.querySelectorAll('[data-stage]')) {
    node.setAttribute('aria-pressed', String(node.dataset.stage === stage));
  }
  for (const node of document.querySelectorAll('[data-train]')) {
    node.setAttribute('aria-pressed', String(currentModule === node.dataset.train));
  }
  const [name, kind, explain] = steps[stage];
  $('stage-name').textContent = name;
  $('stage-kind').textContent = kind;
  $('stage-explain').textContent = explain;
  $('module-buttons').className = available.length ? 'modules' : '';
  $('module-buttons').replaceChildren(...available.map(([id, mod]) => {
    const btn = element('button', mod.title);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(id === currentModule));
    btn.addEventListener('click', () => { stop(); showStage(stage,id); });
    return btn;
  }));
  const info = $('stage-data');
  const detail = $('module-data');
  info.replaceChildren();
  detail.replaceChildren();
  const sample = state.samples[example];
  if (stage === 'image' || stage === 'output') {
    const long = sample?.group.startsWith('long');
    if (sample) {
      info.append(element('span', `标注 ${sample.target}`, 'shape'));
      if (stage === 'output') info.append(element('p', `识别 ${sample.pred || '〈空输出〉'}`));
    }
    if (sample?.repeated_window) info.append(element('p', `标注里「${sample.repeated_window}」重复出现。`));
    else if (stage === 'image') info.append(element('p', long ? '合成长行 · 三个重叠片段' : '同一合成图可切换原图和低清'));
    if (long) {
      const slices = element('div', undefined, 'slices');
      for (const name of ['左片 →', '← 右片', '中片补接']) {
        const panel = element('span', name);
        panel.style.backgroundImage = `url(./images/${example}.svg)`;
        slices.append(panel);
      }
      info.append(slices);
    }
  }
  if (stage === 'stem' || stage === 'mix') {
    const keys = stage === 'stem' ? ['stem'] : ['stage0', 'stage1', 'stage2'];
    const values = keys.map(key => state.shapes[key]?.[1]?.join('×')).filter(Boolean);
    if (values.length) {
      info.append(element('span', values.join('  →  '), 'shape'));
      info.append(element('p', '输入 1 × 3 × 32 × 128 时的实际张量。'));
    }
  }
  if (stage === 'prompt' && sample) {
    info.append(element('p', sample.repeated_window ? `同一个五字串「${sample.repeated_window}」可以指向图里的两个位置。`
      : '用这条识别结果演示五字符窗口怎么往后移动。'));
  }
  const mod = state.modules[currentModule];
  const demo = $('operator-demo');
  demo.hidden = !mod;
  if (mod && demo.dataset.module !== currentModule) {
    demo.replaceChildren(smtrOperatorFigure(currentModule), element('span', '机制示意'));
    demo.dataset.module = currentModule;
  }
  if (!mod) return;
  detail.append(element('span', mod.shape, 'shape'), element('p', mod.purpose), sourceLink(mod));
  const scores = state.scores[currentModule];
  if (scores && state.scores.control) {
    const row = element('div', undefined, 'live-compare');
    const change = scores.macro - state.scores.control.macro;
    row.append(element('div', mod.intervention), element('div', `总体 ${delta(change)} · ${status(currentModule)}`, 'score-drop'));
    const prediction = scores.examples?.[example];
    if (sample && prediction !== undefined) {
      const words = element('p');
      words.append(element('span','保留 ','compare-label'), element('strong',sample.pred || '〈空输出〉','compare-word'),
                   element('span','　去掉 ','compare-label'), element('strong',prediction || '〈空输出〉','compare-word'));
      row.append(words);
    }
    const training = state.training[currentModule];
    if (training?.critical) row.append(element('p', '解决的问题 · ' + mod.purpose));
    detail.append(row);
  } else {
    detail.append(element('p', mod.intervention));
  }
}
function setTab(results) {
  $('methods').hidden = true;
  $('walk').hidden = results;
  $('results').hidden = !results;
  $('walk-tab').setAttribute('aria-pressed', String(!results));
  $('results-tab').setAttribute('aria-pressed',String(results));
  $('methods-tab').setAttribute('aria-pressed','false');
  if (results) {stop(); renderRanking();}
  else {
    for (const button of document.querySelectorAll('[data-result-view]')) button.setAttribute('aria-pressed','false');
    requestAnimationFrame(drawWires);
  }
}
function openPiece(id) {
  setTab(false);
  setExploded(true);
  showStage(state.modules[id].stage, id);
}
function renderRanking() {
  const body = $('rank');
  body.replaceChildren();
  const phase = $('phase').value;
  $('removed-accuracy').hidden = phase !== 'screen';
  const official = phase === 'heldout' || phase === 'ctc';
  const labels = official ? testGroups : groups;
  const selector = $('subset');
  const previous = selector.value;
  if (selector.dataset.version !== String(labels === testGroups)) {
    selector.replaceChildren(...Object.entries(labels).map(([id, label]) => new Option(label, id)));
    if (previous in labels) selector.value = previous;
    selector.dataset.version = String(labels === testGroups);
  }
  const subset = selector.value;
  $('result-title').textContent = {screen:'推理掉点排序',retrain:'配对重训',heldout:'真实测试对照',replacement:'候选替换',ctc:'CTC 编码器迁移'}[phase];
  $('subset-label').hidden = phase === 'replacement';
  $('result-note').textContent = {
    screen:'这是筛选用的初步线索，不是结论。负数表示准确率下降；三次配对重训均下降至少 1 pp 才标记为承重。',
    retrain:'每个数值来自相同 seed 的改动模型与原模型。期中只显示已完成的配对。',
    heldout:'在冻结的原模型和干预组上评测 Common、Union14M、LTB。',
    replacement:'仅用 LTB-dev W-Avg 选模。三种子使用相同的数据、训练设置和解码。',
    ctc:'SMTR 中追平总体的编码器替换，才进入 CTC 同种子对照。',
  }[phase];
  $('overall-header').textContent = '总体变化';
  $('subset-header').textContent = labels[subset] + '变化';
  const ctrl = state.scores.control;
  if (!ctrl) {
    $('result-status').textContent = '原始模型验证正在准备。';
    return;
  }
  const zero = key => state.scores[key].macro === 0 || state.scores[key].groups[subset]?.acc === 0;
  const keys = Object.keys(state.scores).filter(k=>k !== 'control')
    .sort((a,b)=>Number(zero(a))-Number(zero(b)) || state.scores[a].macro-state.scores[b].macro);
  const total = Object.values(state.modules).filter(x=>x.stage!=='train').length;
  const macroScope = '合成消融（120 张）';
  const subsetScope = `${groups[subset]}（${ctrl.groups[subset]?.n} 张）`;
  $('result-status').textContent = `原模型总体 ${metricPercent(ctrl.macro,macroScope)} · 已完成 ${keys.length}/${total} 项`;
  const progress = state.queue;
  const extra = state.supplement_queue || {};
  const done = (progress.finished || []).filter(run => run.startsWith('retrain/')).length;
  const live = [...Object.values(progress.running || {}), ...Object.values(extra.running || {})].map(run => {
    const name = run.split('/').at(-1);
    const id = name.split('-seed')[0];
    const measures = state.live?.[run];
    return (state.modules[id]?.title || '原模型') + ' · seed ' + name.split('-seed').at(-1) +
      (measures ? ' · ' + measures.step.toLocaleString() + ' 步' : '');
  }).join('，');
  const trainingSummary = progress.stage ? [`主队列 ${done}/${progress.planned}`] : [];
  if (extra.stage) trainingSummary.push(`补充 ${extra.finished.length}/${extra.planned}${extra.stage === 'waiting' ? ' · 等待 GPU' : ''}`);
  if (live) trainingSummary.push(live);
  if (progress.stage === 'failed' || extra.stage === 'failed') trainingSummary.push('有失败任务，查看日志');
  $('training-status').textContent = trainingSummary.join(' · ');
  if (phase === 'replacement') {
    const jobs = state.ltb_jobs || [];
    const finished = jobs.filter(job => job.status === 'complete' && job.peak);
    const controls = new Map(finished.filter(job => job.arm === 'control')
      .map(job => [job.name.split('-seed').at(-1), job.peak]));
    $('result-status').textContent = `LTB-dev · ${finished.length}/${jobs.length} 次训练完成`;
    $('training-status').textContent = state.ltb_route?.selected ? '冻结结构 · ' + state.ltb_route.selected : '';
    $('overall-header').textContent = '配对 W-Avg 变化';
    $('subset-header').textContent = 'LTB-dev W-Avg';
    for (const arm of new Set(['control', ...Object.values(state.replacements || {}).map(x => x.arm), ...jobs.map(job => job.arm)])) {
      const attempts = jobs.filter(job => job.arm === arm);
      const done = finished.filter(job => job.arm === arm);
      const paired = done.flatMap(job => {
        const control = controls.get(job.name.split('-seed').at(-1));
        return control ? [100 * (job.peak.w_avg - control.w_avg)] : [];
      });
      const average = rows => rows.reduce((sum, value) => sum + value, 0) / rows.length;
      const row = element('tr');
      const name = element('td', arm === 'control' ? '原结构' : arm);
      const slot = Object.entries(state.replacements || {}).find(([, candidate]) => candidate.arm === arm);
      if (slot) {
        const [id, candidate] = slot;
        const link = element('button', state.modules[id].title + ' → ' + candidate.name.split(' · ')[0]);
        link.onclick = () => openPiece(id);
        name.replaceChildren(link);
      }
      row.append(name,
        element('td', paired.length ? delta(average(paired)) + ` · ${paired.length}/3` : '—'),
        element('td', done.length ? metricPercent(100 * average(done.map(job => job.peak.w_avg)),devScope) : '—'),
        element('td', attempts.some(job=>job.status==='running') ? '见实验动态' : `${done.length}/3 已完成`));
      body.append(row);
    }
    return;
  }
  if (phase === 'heldout') {
    const report = state.ltb_formal;
    $('result-title').textContent = '正式 LTB · 冻结权重';
    $('training-status').textContent = '';
    $('subset-label').hidden = true;
    $('overall-header').textContent = '配对变化';
    $('subset-header').textContent = '候选分数';
    $('result-note').textContent = '正式测试在结构和最终权重冻结后进行。';
    if (!report?.arm) {
      $('result-status').textContent = '等待冻结权重后正式评测。';
      return;
    }
    const selected = report.summary[report.arm];
    $('result-status').textContent = report.passed ? '已达到论文 W-Avg 目标' : '尚未达到论文 W-Avg 目标';
    $('training-status').textContent = '同评测脚本 · 三种子均值 ± 样本标准差';
    for (const [metric, score] of Object.entries(selected)) {
      const row = element('tr');
      row.append(element('td', metric), element('td', delta(score.paired_pp)),
        element('td', `${metricPercent(score.mean,testScope(metric))} ± ${score.sd.toFixed(2)} pp`),
        element('td', `原结构 ${metricPercent(report.summary.control[metric].mean,testScope(metric))}`));
      body.append(row);
    }
    return;
  }
  if (official) {
    const native = phase === 'ctc' ? 'ctc' : 'smtr';
    const report = phase === 'ctc' ? state.ctc_heldout : state.heldout;
    const progress = state.official_progress?.[native];
    $('result-status').textContent = '最后一轮检查点 · 真实挑战子集';
    if (progress?.stage) $('result-status').textContent += ` · ${progress.finished.length}/${progress.planned}`;
    const replacementNames = Object.fromEntries(Object.values(state.replacements || {}).map(item => [item.arm, item.name.split(' · ')[0]]));
    const final = Object.entries(report || {}).filter(([id])=>state.modules[id] || id==='control' || replacementNames[id]);
    if (!final.length) {
      const row = element('tr');
      const cell = element('td', phase === 'ctc' ? '等待 SMTR 编码器替换的总体结果' : '待配对训练或真实测试完成');
      cell.colSpan=4;
      row.append(cell);
      body.append(row);
      return;
    }
    for (const [id,result] of final) {
      const row = element('tr');
      const group = result[subset];
      row.append(element('td',state.modules[id]?.title || replacementNames[id] || '原模型'),
        element('td',delta(result.macro.delta_mean)), element('td',group ? delta(group.delta_mean) : '—'),
        element('td',group ? `${metricPercent(group.mean,testScope(subset,phase==='ctc'))} ± ${group.std.toFixed(2)} pp` : '—'));
      body.append(row);
    }
    return;
  }
  const confirm = [...state.selected, ...(state.supplement?.selected || []), ...(state.supplement?.training_only || [])];
  for (const id of (phase === 'retrain' ? confirm : keys)) {
    const result = state.scores[id];
    const paired = state.retrain_summary?.[id];
    const row = element('tr');
    row.className = state.training[id]?.critical ? 'critical' : state.selected.includes(id) ? 'candidate' : '';
    const cell = element('td');
    const button = element('button', state.modules[id].title);
    button.onclick = () => openPiece(id);
    cell.append(button);
    const evidence = element('td', phase==='screen' && zero(id) ? '归零，无法区分' : status(id));
    const training = state.training[id];
    if (training?.paired.length) {
      const value = training.variance === null ? '' : ` · 方差 ${training.variance.toFixed(2)} pp²`;
      evidence.append(element('small', ` · ${delta(training.average)}${value}`));
    }
    const overall = phase === 'retrain' ? paired ? delta(paired.macro_delta) : '待配对结果' : delta(result.macro-ctrl.macro);
    const subgroup = phase === 'retrain' ? paired ? delta(paired.groups[subset].delta_mean) : '—' : delta(result.groups[subset].acc-ctrl.groups[subset].acc);
    row.append(cell, element('td', overall), element('td', subgroup));
    if (phase === 'screen') {
      const after = element('td',metricPercent(result.macro,macroScope));
      after.append(element('small',metricPercent(result.groups[subset].acc,subsetScope)));
      row.append(after);
    }
    row.append(evidence);
    body.append(row);
  }
}
function stop() {
  if (timer) window.clearTimeout(timer);
  timer = null;
  playing = false;
  $('flow-signal').classList.remove('moving');
  $('play').replaceChildren(element('span','▷'),' 播放链路');
}
function setExploded(expanded) {
  const wasClosed = $('component-deck').hidden;
  $('diagram').classList.toggle('exploded', expanded);
  $('component-deck').hidden = !expanded;
  const candidateToggle = $('replacement-overview').querySelector('.all-replacements');
  if (candidateToggle) candidateToggle.hidden = expanded;
  $('explode').setAttribute('aria-pressed', String(expanded));
  $('explode').replaceChildren(element('span', expanded ? '◆' : '◇'), expanded ? ' 合上部件' : ' 拆开部件');
  selectPieces(currentModule);
  if (expanded && wasClosed) animatePieces();
  requestAnimationFrame(drawWires);
}
function setTraining(open) {
  stop();
  $('diagram').classList.toggle('training-active', open);
  $('training-map').hidden = !open;
  $('train-key').hidden = !open;
  $('training-flow').setAttribute('aria-pressed', String(open));
  $('training-flow').textContent = open ? '收起训练数据流' : '训练数据流';
  tokenTrace();
  if (open) showStage('train', 'noaug');
  else if (currentStage === 'train') showStage('image');
  requestAnimationFrame(drawWires);
}
function play() {
  if (playing) {stop();return;}
  if (!$('training-map').hidden) setTraining(false);
  setExploded(true);
  playing = true;
  $('play').replaceChildren(element('span','Ⅱ'),' 暂停');
  let index = 0;
  function advance() {
    const [stage, offset] = playback[index];
    promptOffset = offset;
    tokenTrace();
    showStage(stage);
    index++;
    timer = window.setTimeout(index < playback.length ? advance : stop, 1480);
  }
  advance();
}
async function refresh() {
  try {
    const response = await fetch('./evidence.json', {cache:'no-store'});
    if (!response.ok) throw new Error('证据服务未就绪');
    state = await response.json();
    if (currentLtbJobs) state.ltb_jobs = currentLtbJobs;
    renderReplacementOverview();
    $('load-status').textContent = '';
    tokenTrace();
    showStage(currentStage, currentModule);
    renderRanking();
  } catch (err) {
    $('load-status').textContent = '实验记录暂时无法读取。页面会自动重试。';
  }
}
for (const node of document.querySelectorAll('[data-stage]')) {
  node.addEventListener('click', () => {stop();showStage(node.dataset.stage);});
}
for (const node of document.querySelectorAll('[data-example]')) {
  node.onclick = () => {
    example = node.dataset.example;
    promptOffset = 0;
    for (const n of document.querySelectorAll('[data-example]')) n.setAttribute('aria-pressed',String(n===node));
    tokenTrace();
    showStage(currentStage,currentModule);
  };
}
$('explode').onclick = () => {
  const expanded = !$('diagram').classList.contains('exploded');
  setExploded(expanded);
  if (expanded && currentStage === 'image') showStage('mix');
};
$('play').onclick = play;
$('training-flow').onclick = () => setTraining($('training-map').hidden);
for (const node of document.querySelectorAll('[data-train]')) {
  node.onclick = () => showStage('train', node.dataset.train);
}
$('walk-tab').onclick = () => setTab(false);
$('subset').onchange = renderRanking;
$('phase').onchange = renderRanking;
buildComponentDeck();
new ResizeObserver(drawWires).observe(document.querySelector('.instrument'));
tokenTrace();
showStage('image');
refresh();
window.setInterval(refresh, 20000);
