import {copy, routes} from './copy.js';
import {localize, sampleImage, statuses, validate} from './model.js';

const byId = id => document.getElementById(id);
const icons = {
  results:'M3 18h18M6 14v-5m6 5V5m6 9V8',
  activity:'M2 12h5l3-7 4 14 3-7h5',
  architecture:'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  methods:'M6 4v12m0-4c7 0 5-6 12-6M6 4h0m12 2h0M6 18h0',
  image:'M3 5h18v14H3zM3 17l5-6 5 5 4-4 4 4M16.5 9h0',
  layers:'M10 3 4 6v11l6 3 6-3V6l-6-3ZM10 20v-10l6-4M10 10 4 6m12 1 4 2v11l-6 3-4-2',
  match:'M3 5h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zM3 12h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zm-7 7h4',
  output:'M4 6h16M8 12h8m-5-6v12m-3 0h8',
};
let language = 'en';
try { if (localStorage.getItem('workbench-language') === 'zh') language = 'zh'; } catch {}
let demo;
let experiment;
let imported = false;
let selectedStage = '';
let selectedPart = '';
let exampleIndex = 0;

const t = key => copy[key][language === 'zh' ? 1 : 0];
const locale = () => language === 'zh' ? 'zh-CN' : 'en';
const label = value => localize(value, language);
const number = value => value.toLocaleString(locale());
const scope = () => {
  const {name, split, samples} = experiment.dataset;
  return [label(name), label(split), number(samples) + ' ' + t('samples')].join(' · ');
};

function el(tag, text, style) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (style) node.className = style;
  return node;
}
function link(text, href, style) {
  const node = el('a',text,style);
  node.href = href;
  return node;
}
function button(text, action, style) {
  const node = el('button',text,style);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}
function svgIcon(kind) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path = document.createElementNS(ns,'path');
  path.setAttribute('d',icons[kind]);
  svg.append(path);
  return svg;
}
function announce(key) {
  const notice = byId('notice');
  notice.dataset.message = key;
  notice.textContent = key ? t(key) : '';
  notice.hidden = !key;
}
function currentRoute() {
  const hash = location.hash.slice(1);
  return routes.includes(hash) ? hash : 'home';
}
function openSection(destination) {
  location.hash = destination;
}
function readout(value) {
  return value === null ? t('pending') : value.toFixed(2) + '%';
}
function change() {
  const {baseline, candidate} = experiment;
  if (baseline.score === null || candidate.score === null) return t('pending');
  const delta = candidate.score - baseline.score;
  return (delta >= 0 ? '+' : '−') + Math.abs(delta).toFixed(2) + ' pp';
}
function runCaption(run) {
  const details = [];
  if (run.seed !== undefined) details.push(t('seed') + ' ' + number(run.seed));
  if (run.epoch !== undefined) details.push(t('epoch') + ' ' + number(run.epoch));
  if (run.steps !== undefined) details.push(number(run.steps) + (language === 'zh' ? ' 步' : ' steps'));
  return details.join(' · ');
}
function counts(runs) {
  return Object.fromEntries(statuses.map(key => [key, runs.filter(run=>run.status === key).length]));
}

function runRow(run) {
  const row = el('li',undefined,'run-row');
  const identity = el('div');
  identity.append(el('strong',label(run.title)),el('small',runCaption(run)));
  const state = el('span',t(run.status),'badge status ' + run.status);
  row.append(identity,state);
  if (run.remainingHours !== undefined) {
    row.append(el('small',t('estimate') + ' · ' + number(run.remainingHours) + (language === 'zh' ? ' 小时' : ' h'),'run-detail'));
  }
  return row;
}

function sidebar() {
  const runs = experiment.activity.runs;
  const running = runs.filter(run=>run.status === 'running');
  const jobs = counts(runs);
  const root = byId('sidebar');
  const status = el('section',undefined,'side-status');
  status.append(el('span',t('live'),'eyebrow'));
  status.append(el('h2',jobs.completed + ' / ' + runs.length + ' ' + t('completed'),'side-count'));
  const segments = el('div',undefined,'segments');
  segments.setAttribute('role','img');
  segments.setAttribute('aria-label',statuses.map(key=>t(key)+' '+jobs[key]).join(', '));
  for (const key of statuses) {
    if (!jobs[key]) continue;
    const segment = el('i',undefined,key);
    segment.style.flexGrow = jobs[key];
    segments.append(segment);
  }
  status.append(segments,el('p',t('running')+' '+jobs.running+' · '+t('queued')+' '+jobs.queued,'side-meta'));
  if (running.length) {
    const list = el('ul',undefined,'run-list compact');
    list.append(...running.map(runRow));
    status.append(list);
  } else status.append(el('p',t('noRunning'),'side-meta'));
  status.append(link(t('activity'),'#activity','side-link'));
  root.replaceChildren(status,button(t('tryLocal'),()=>byId('json-file').click(),'import-button'));
  if (imported && demo) root.append(button(t('reset'),()=>{
    setExperiment(demo,false);
    announce('');
  },'import-button'));
}

function results() {
  const group = el('div',undefined,'score-grid');
  const lead = el('article',undefined,'result-lead');
  lead.append(el('span',t('evaluation'),'eyebrow'),el('h2',label(experiment.candidate.label)),
    el('strong',readout(experiment.candidate.score),'score'),el('p',label(experiment.metric)+' · '+scope()));
  const cards = el('div',undefined,'supporting');
  for (const [title,value,detail] of [[t('baseline'),readout(experiment.baseline.score),scope()],[t('gain'),change(),scope()]]) {
    const article = el('article',undefined,'surface stat');
    article.append(el('span',title),el('strong',value),el('small',detail));
    cards.append(article);
  }
  group.append(lead,cards);
  const comparison = el('section',undefined,'surface comparison');
  comparison.append(el('h2',t('validation')),el('p',scope(),'muted'));
  for (const item of [experiment.baseline,experiment.candidate]) {
    const row = el('div',undefined,'compare-row');
    row.append(el('strong',label(item.label)));
    const bar = el('div',undefined,'compare-track');
    bar.setAttribute('aria-hidden','true');
    const fill = el('i');
    fill.style.width = (item.score ?? 0) + '%';
    bar.append(fill);
    row.append(bar,el('b',readout(item.score)));
    comparison.append(row);
  }
  return [group,comparison];
}

function activity() {
  const activity = experiment.activity;
  const section = el('section',undefined,'surface');
  section.append(el('h2',t('queue')),
    el('p',(experiment.synthetic?t('simulation'):t('snapshot'))+' · '+t('updated')+' '+new Date(activity.updated)
      .toLocaleString(locale(), {dateStyle:'medium',timeStyle:'short'}),'muted'));
  const jobs = counts(activity.runs);
  const summary = el('div',undefined,'activity-count');
  summary.append(...statuses.map(key=>el('span',t(key)+' '+jobs[key],'badge status '+key)));
  section.append(summary);
  for (const key of ['running','queued','failed','completed']) {
    const rows = activity.runs.filter(run=>run.status === key);
    if (!rows.length && !['running','queued'].includes(key)) continue;
    const title = el('h3',t(key));
    const list = el('ul',undefined,'run-list');
    list.append(...rows.map(runRow));
    const empty = el('p',t(key==='running'?'noRunning':'noQueue'),'muted');
    section.append(title, rows.length ? list : empty);
  }
  return [section];
}

function selectStage(stage, part = '') {
  selectedStage = stage;
  selectedPart = part;
  renderView();
  if (part) byId('component-'+part)?.focus({preventScroll:true});
  else byId('stage-'+stage)?.focus({preventScroll:true});
}
function architecture() {
  const section = el('section',undefined,'surface architecture');
  const header = el('div',undefined,'section-heading');
  header.append(el('h2',t('architecture')),button(t(selectedStage?'collapse':'expand'),()=>{
    if (selectedStage) {
      selectedStage = '';
      selectedPart = '';
      renderView();
      byId('expand-model')?.focus();
    } else selectStage(experiment.method.node,experiment.method.component);
  },'outline-button'));
  header.lastElementChild.id = 'expand-model';
  section.append(header,el('p',t('hint'),'muted'));
  const flow = el('ol',undefined,'flow');
  for (const stage of experiment.architecture) {
    const item = el('li');
    const isSelected = selectedStage === stage.id;
    const card = button(undefined,()=>selectStage(stage.id),'stage');
    card.id = 'stage-'+stage.id;
    card.setAttribute('aria-expanded',String(isSelected));
    if (isSelected) card.setAttribute('aria-controls','expanded-stage');
    const image = el('span',undefined,'stage-icon '+stage.kind);
    image.append(svgIcon(stage.kind));
    card.append(image,el('strong',label(stage.name)));
    if (stage.id===experiment.method.node) card.append(el('span',t('candidate'),'badge candidate'));
    item.append(card);
    flow.append(item);
  }
  section.append(flow);
  const stage = experiment.architecture.find(item=>item.id===selectedStage);
  if (stage) {
    const deck = el('section',undefined,'component-deck');
    deck.id = 'expanded-stage';
    deck.append(el('h3',label(stage.name)),el('p',label(stage.description),'muted'));
    const list = el('ul',undefined,'components');
    for (const part of stage.components) {
      const isCandidate = stage.id===experiment.method.node && part.id===experiment.method.component;
      const item = el('li',undefined,isCandidate?'mapped-slot':'');
      const trigger = button(label(part.name),()=>selectStage(stage.id,part.id),'component');
      trigger.id = 'component-'+part.id;
      trigger.setAttribute('aria-pressed',String(part.id===selectedPart));
      item.append(trigger,el('p',label(part.description),'muted'));
      if (isCandidate) item.append(link(label(experiment.method.title),'#methods','candidate-link'));
      list.append(item);
    }
    deck.append(stage.components.length ? list : el('p',t('emptyComponents'),'muted'));
    section.append(deck);
  }
  return [section];
}

function methods() {
  const method = experiment.method;
  const section = el('section',undefined,'surface');
  const header = el('div',undefined,'section-heading');
  header.append(el('h2',label(method.title)),el('span',t('candidate'),'badge candidate'));
  section.append(header);
  const sample = method.cases[exampleIndex];
  if (sample) {
    const header = el('div',undefined,'section-heading evidence-title');
    header.append(el('h3',t('methodTitle')+' · '+t(sample.outcome)));
    const picker = el('select');
    picker.id = 'case-picker';
    picker.setAttribute('aria-label',t('choose'));
    for (const [index,item] of method.cases.entries()) picker.append(new Option(label(item.label),index));
    picker.value = exampleIndex;
    picker.onchange = () => {
      exampleIndex = Number(picker.value);
      renderView();
      byId('case-picker').focus();
    };
    header.append(picker);
    section.append(header);
    if (sampleImage(sample.image)) {
      const image = el('img',undefined,'sample-image');
      image.src = sample.image;
      image.alt = sample.reference;
      section.append(image);
    }
    const comparison = el('div',undefined,'readings');
    for (const [name,segments] of [[label(experiment.baseline.label),sample.before],[label(experiment.candidate.label),sample.after]]) {
      const isBaseline = segments === sample.before;
      const correct = isBaseline === (sample.outcome === 'regressed');
      const reading = el('article',undefined,correct?'correct':'incorrect');
      reading.append(el('h4',name));
      const transcript = el('p',undefined,'transcript');
      for (const segment of segments) transcript.append(el(segment.mark ? 'mark' : 'span',segment.text));
      reading.append(transcript);
      comparison.append(reading);
    }
    section.append(comparison,el('p',t('reference')+' · '+sample.reference,'reference'),el('small',t('changed'),'muted'));
  } else section.append(el('p',t('noEvidence'),'muted'));
  const explanation = el('details',undefined,'method-detail');
  explanation.append(el('summary',t('location')),el('p',label(method.description)));
  const locate = link(t('reveal'),'#architecture','side-link');
  locate.onclick = () => {
    selectedStage = method.node;
    selectedPart = method.component;
  };
  explanation.append(locate);
  section.append(explanation);
  return [section];
}

const viewRenderers = {results,activity,architecture,methods};
function renderView() {
  const route = currentRoute();
  if (route === 'home' || !experiment) return;
  byId('view').replaceChildren(...viewRenderers[route]());
}
function render() {
  const route = currentRoute();
  document.documentElement.lang = locale();
  document.querySelectorAll('[data-copy]').forEach(node=>{node.textContent = t(node.dataset.copy);});
  const languageControl = byId('language');
  languageControl.textContent = language==='zh'?'English':'中文';
  languageControl.lang = language==='zh'?'en':'zh-CN';
  languageControl.setAttribute('aria-label',language==='zh'?'Switch to English':'切换到中文');
  for (const id of ['home-index','workspace','tabs']) byId(id).setAttribute('aria-label',t('workspace'));
  byId('home-index').replaceChildren(...routes.map(view=>{
    const item = link(undefined,'#'+view,'home-entry');
    item.append(svgIcon(view),el('strong',t(view)),el('small',t(view+'Help')));
    return item;
  }));
  byId('home').hidden = route !== 'home';
  byId('workspace').hidden = route === 'home';
  if (byId('notice').dataset.message) announce(byId('notice').dataset.message);
  if (route === 'home' || !experiment) return;
  const header = byId('project-header');
  const tags = el('div',undefined,'project-tags');
  tags.append(el('span',imported?t('imported'):experiment.synthetic?t('demo'):t('snapshot'),'badge project-tag'),
    el('span',scope(),'badge'));
  header.replaceChildren(el('span',t('workspace'),'eyebrow'),el('h1',label(experiment.title)),
    el('p',label(experiment.description),'muted'),tags);
  byId('tabs').replaceChildren(...routes.map(view=>{
    const tab = link(t(view),'#'+view);
    if (view === route) tab.setAttribute('aria-current','page');
    return tab;
  }));
  sidebar();
  renderView();
}

function setExperiment(data, isImported) {
  experiment = data;
  imported = isImported;
  selectedStage = '';
  selectedPart = '';
  exampleIndex = 0;
  render();
}
byId('home-import').onclick = event => {
  event.preventDefault();
  byId('json-file').click();
};
byId('language').onclick = () => {
  language = language === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('workbench-language',language); } catch {}
  render();
};
byId('json-file').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!validate(data)) throw new Error('Invalid experiment format');
    setExperiment(data,true);
    if (currentRoute() === 'home') openSection('results');
    announce('ready');
  } catch {
    announce('error');
  }
};
window.addEventListener('hashchange',()=>{
  render();
  window.scrollTo(0,0);
});
render();
try {
  const response = await fetch(new URL('../data/experiment.json',import.meta.url));
  if (!response.ok) throw new Error('Missing demo');
  demo = await response.json();
  if (!validate(demo)) throw new Error('Invalid demo format');
  if (!imported) setExperiment(demo,false);
} catch {
  if (!imported) announce('error');
}
