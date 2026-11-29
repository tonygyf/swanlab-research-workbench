'use strict';

function homepageVisual(section) {
  const frame = element('section', 'home-demo');
  frame.dataset.illustration = section.illustration;
  frame.setAttribute('aria-label', '实验过程演示');
  const top = element('div', 'demo-top');
  const caption = element('div', 'demo-caption');
  caption.append(element('strong', '', '实验演示'), element('span', 'demo-step'));
  const controls = element('div', 'demo-controls');
  const play = element('button', 'demo-play', '播放演示');
  play.type = 'button';
  controls.append(play);
  top.append(caption, controls);
  const stage = element('div', 'demo-stage');
  stage.setAttribute('aria-hidden', 'true');
  frame.append(top, stage);
  return frame;
}

// Project marks and accent colors from the SwanLab Studio brand definitions.
const projectMarks = [
  ["cppd", "CPPD", "#217b6e", "<path d=\"M4 6h6v5H4zM14 6h6v5h-6zM9 15h6v5H9zM7 11v2h10v-2M12 13v2\"/>"],
  ["svtr", "SVTRv2", "#6853ad", "<path d=\"M3 7h7v5H3zM14 7h7v5h-7zM8 16h8v4H8zM6.5 12v2h11v-2M12 14v2\"/>"],
  ["smtr", "SMTR", "#bd6b30", "<path d=\"M3 5h18v14H3zM6 9h7M6 12h12M10 15h8M4 3v2M20 19v2\"/>"],
  ["seeread", "SeeRead", "#247e86", "<path d=\"M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>"],
  ["darktext", "DarkText", "#315d99", "<path d=\"m12 3 9 9-9 9-9-9 9-9z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>"],
  ["routing", "Routing OCR", "#9c5988", "<path d=\"M3 12h6m6-6h6m-6 12h6M9 12l6-6m-6 6 6 6\"/><circle cx=\"9\" cy=\"12\" r=\"2\"/>"],
  ["mm24", "MM24", "#917123", "<rect x=\"3\" y=\"4\" width=\"8\" height=\"7\" rx=\"2\"/><rect x=\"13\" y=\"4\" width=\"8\" height=\"7\" rx=\"2\"/><rect x=\"7\" y=\"14\" width=\"10\" height=\"6\" rx=\"2\"/><path d=\"M7 11v1h10v-1M12 12v2\"/>"],
  ["str-kd", "str-kd", "#387c55", "<rect x=\"3\" y=\"4\" width=\"9\" height=\"9\" rx=\"2\"/><rect x=\"15\" y=\"14\" width=\"6\" height=\"6\" rx=\"1.5\"/><path d=\"m9 15 4 4m0-4v4H9\"/>"]
];

function homepageBackground() {
  const background = element('div', 'home-background');
  background.setAttribute('aria-hidden', 'true');
  const plane = element('div', 'home-icon-plane');
  for (let row = 0; row < 8; row += 1) {
    const track = element('div', 'home-icon-track');
    track.style.animationDelay = `${-row * 5.7}s`;
    track.style.animationDuration = `${64 + (row % 3) * 9}s`;
    const group = element('div', 'home-icon-group');
    for (let column = 0; column < projectMarks.length; column += 1) {
      const [id, name, color, shape] = projectMarks[(column + row * 3) % projectMarks.length];
      const tile = element('span', 'home-project-mark');
      tile.dataset.project = id;
      tile.title = name;
      tile.style.setProperty('--project-color', color);
      const glyph = svg('svg', {viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.65, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
      glyph.innerHTML = shape;
      tile.append(glyph);
      group.append(tile);
    }
    track.append(group, group.cloneNode(true));
    plane.append(track);
  }
  const meteors = element('div', 'home-meteors');
  for (let index = 0; index < 12; index += 1) {
    const meteor = element('i');
    meteor.style.setProperty('--start-x', `${18 + (index * 31) % 93}%`);
    meteor.style.setProperty('--start-y', `${-10 + (index * 17) % 92}%`);
    meteor.style.animationDelay = `${-index * 1.7}s`;
    meteor.style.animationDuration = `${7 + (index % 5) * 1.25}s`;
    meteors.append(meteor);
  }
  background.append(plane, meteors);
  document.body.prepend(background);
  const toggle = button('❚❚', 'home-background-toggle', () => {
    const paused = background.classList.toggle('background-paused');
    toggle.textContent = paused ? '▶' : '❚❚';
    toggle.setAttribute('aria-label', paused ? '播放背景动效' : '暂停背景动效');
    toggle.title = toggle.getAttribute('aria-label');
  });
  toggle.setAttribute('aria-label', '暂停背景动效');
  toggle.title = '暂停背景动效';
  return toggle;
}

function homepageProjects(section) {
  const container = element('section', 'block home-projects');
  const list = element('ul', 'project-list');
  for (const item of section.items) {
    const row = element('li');
    const entry = item.href ? link('', item.href, 'project-entry') : element('div', 'project-entry');
    entry.append(element('strong', '', item.title), element('span', '', item.tag || item.text));
    if (item.href) {
      const chevron = svg('svg', {viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': 'true'});
      chevron.append(svg('path', {d: 'M6 3l5 5-5 5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6}));
      entry.append(chevron);
    }
    row.append(entry);
    list.append(row);
  }
  container.append(sectionHeading(section), list);
  return container;
}

function animateDemoStage(stage, node, data, animated) {
  stage.classList.toggle('demo-animated', animated);
  stage.dataset.step = node.id;
  const contentView = element('div', 'demo-art');
  const stageIcon = element('span', 'demo-stage-icon');
  stageIcon.append(icon(node.icon));
  let title = node.output;
  let art = stageIcon;
  if (node.id === 'data') {
    title = '样本 → 训练划分';
    art = element('div', 'demo-samples');
    ['A7', 'K2', 'M4', 'P8', 'R5', 'T1'].forEach((label, index) => {
      const sample = element('span', '', label);
      sample.style.setProperty('--delay', `${60 + index * 100}ms`);
      sample.style.setProperty('--tilt', `${index % 2 === 0 ? -28 : -17}deg`);
      art.append(sample);
    });
  } else if (node.id === 'train') {
    title = '按批次训练';
    art = element('div', 'demo-batches');
    [34, 63, 93].forEach((progress, index) => {
      const row = element('div');
      const bar = element('i');
      bar.style.setProperty('--travel', `${progress}%`);
      bar.style.setProperty('--delay', `${index * 180}ms`);
      row.append(element('span', '', `Step ${index + 1}`), bar);
      art.append(row);
    });
  } else if (node.id === 'log') {
    title = '训练损失写入 Run';
    art = element('div', 'demo-records');
    for (const [index, value] of (data?.runs[0]?.values ?? []).slice(0, 3).entries()) {
      const row = element('div');
      row.style.setProperty('--delay', `${index * 150}ms`);
      row.append(element('span', '', `step ${index + 1}`), element('strong', '', value.toFixed(2)));
      art.append(row);
    }
  } else if (data && ['visualize', 'compare'].includes(node.id)) {
    title = node.id === 'visualize' ? '训练损失曲线' : '两次运行 · 同步对比';
    art = chart({...data, runs: node.id === 'visualize' ? data.runs.slice(0, 1) : data.runs});
    art.querySelectorAll('.chart-line').forEach(line => line.setAttribute('pathLength', '1'));
  } else if (node.id === 'collaborate') {
    title = '生成可复核的实验引用';
    art = element('div', 'demo-report');
    art.append(icon('collaborate'), element('div', '', '运行 · 指标 · 证据链接'));
  }
  const heading = element('div', 'demo-art-heading');
  heading.append(element('strong', '', title));
  if (node.id === 'compare' && data) {
    const keys = element('div', 'demo-series');
    data.runs.forEach((run, index) => keys.append(element('span', `series-${index % 2}`, run.label)));
    heading.append(keys);
  }
  contentView.append(heading, art);
  stage.replaceChildren(contentView);
}

function connectHomepage(owner) {
  const demo = main.querySelector('.home-demo');
  const triggers = [...main.querySelectorAll('.flow-section .flow-node')];
  if (!demo) return;
  demo.querySelector('.demo-controls').append(homepageBackground());
  if (!triggers.length) {
    demo.querySelector('.demo-play').hidden = true;
    const stage = demo.querySelector('.demo-stage');
    const overview = {id: 'compare', icon: 'compare', output: '实验曲线'};
    animateDemoStage(stage, overview, null, false);
    content(demo.dataset.illustration).then(data => animateDemoStage(stage, overview, data, false)).catch(() => {});
    return;
  }
  const activeFlow = triggers[0].closest('.flow-section');
  const visible = [...activeFlow.querySelectorAll('.flow-node')];
  const model = new Map(config.flows[activeFlow.dataset.flow].nodes.map(node => [node.id, node]));
  const stage = demo.querySelector('.demo-stage');
  const stepLabel = demo.querySelector('.demo-step');
  const play = demo.querySelector('.demo-play');
  let demoData;
  let hasStarted = false;
  let running = false;
  let timer;
  let activeIndex = 0;
  const duration = 1450;

  function syncButton() {
    play.textContent = reduceMotion.matches ? '下一步' : running ? '暂停演示' : activeIndex === visible.length - 1 ? '重播演示' : '播放演示';
  }
  function stop() {
    clearTimeout(timer);
    running = false;
    syncButton();
  }
  function show(node, animated) {
    stage.classList.remove('demo-paused');
    stepLabel.textContent = `${node.label} · ${activeIndex + 1} / ${visible.length}`;
    animateDemoStage(stage, node, demoData, animated && !reduceMotion.matches);
  }
  function select(index) {
    activeIndex = index;
    visible[index].dispatchEvent(new Event('flow-demo'));
  }
  function advance() {
    if (activeIndex === visible.length - 1) { stop(); return; }
    select(activeIndex + 1);
    timer = setTimeout(advance, duration);
  }
  function start() {
    if (document.hidden || reduceMotion.matches) return;
    const startIndex = !hasStarted || activeIndex === visible.length - 1 ? 0 : activeIndex;
    hasStarted = running = true;
    select(startIndex);
    timer = setTimeout(advance, duration);
  }

  activeFlow.addEventListener('flow-selection', event => {
    const {node, trigger} = event.detail;
    activeIndex = visible.findIndex(button => button.dataset.node === node.id);
    if (trigger !== 'demo') { hasStarted = true; stop(); }
    show(node, true);
    syncButton();
  }, {signal: owner});
  play.addEventListener('click', () => {
    hasStarted = true;
    if (reduceMotion.matches) select((activeIndex + 1) % visible.length);
    else if (running) { stop(); stage.classList.add('demo-paused'); }
    else start();
  }, {signal: owner});
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); }, {signal: owner});
  reduceMotion.addEventListener('change', stop, {signal: owner});
  owner.addEventListener('abort', stop, {once: true});
  function showCurrent() {
    const node = model.get(visible[activeIndex].dataset.node);
    if (node) show(node, false);
  }
  showCurrent();
  syncButton();
  content(demo.dataset.illustration).then(data => {
    demoData = data;
    const current = visible[activeIndex].dataset.node;
    if (!running || ['log', 'visualize', 'compare'].includes(current)) showCurrent();
  }).catch(() => {});
  if (!reduceMotion.matches) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { if (running) stop(); return; }
      if (!hasStarted && !demo.closest('.has-motion')) start();
    }, {threshold: .35});
    observer.observe(demo);
    owner.addEventListener('abort', () => observer.disconnect(), {once: true});
  }
}
