'use strict';

const $ = id => document.getElementById(id);
const project = projectId;
document.documentElement.dataset.studioProject = project;
const params = new URLSearchParams(location.search);
const embedded = params.get('embed') === '1';
if (embedded) document.documentElement.classList.add('workspace-embedded');
const nodes = selector => [...document.querySelectorAll(selector)];
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(id, href) {
  const node = $(id);
  node.hidden = !href;
  if (href) node.href = siteURL(href);
}
function switchMode(mode) {
  nodes('[data-mode]').forEach(node => node.setAttribute('aria-pressed',String(node.dataset.mode===mode)));
  for (const id of ['results','walk','methods']) $(id).hidden = mode !== id;
  if (mode !== 'results') workspaceData.then(({custom}) => {
    if(!custom && mode==='walk' && project==='svtr') openRestartChain();
    else if(!custom && project==='cppd') openCppdDiagram(mode);
    else loadMethods();
  }).catch(()=>{});
}
function switchSection(section) {
  nodes('[data-section]').forEach(node=>node.setAttribute('aria-pressed',String(node.dataset.section===section)));
  nodes('[data-pane]').forEach(node=>node.hidden=node.dataset.pane!==section);
}
nodes('[data-mode]').forEach(node=>node.onclick=()=>switchMode(node.dataset.mode));
nodes('[data-section]').forEach(node=>node.onclick=()=>switchSection(node.dataset.section));
switchSection(params.get('view')==='audit'?'history':'overview');

function openCppdDiagram(mode) {
  const id='cppd-'+mode+'-frame';
  if ($(id)) return;
  const frame=element('iframe',null,'restart-chain');
  frame.id=id;
  frame.title=mode==='methods'?'CPPD 课程与跨质量训练方法':'CPPD 并行转写链路';
  frame.src=siteURL('/diagrams/cppd.html?view='+mode);
  const host=$(mode==='methods'?'branches':'flow-detail');
  if (mode==='walk') $('flow').hidden=true;
  $(mode).classList.add('restart-walk');
  host.replaceChildren(frame);
  window.addEventListener('message',event=>{
    if (event.origin===location.origin && event.source===frame.contentWindow && event.data?.type==='cppd.chainSize') {
      frame.style.height=Math.min(1600,Math.max(440,Number(event.data.height)||0))+'px';
    }
  });
}
function openRestartChain() {
  if ($('restart-chain')) return;
  const frame=element('iframe',null,'restart-chain');
  frame.id='restart-chain';
  frame.title='SVTRv2 动态链路拆解';
  frame.src=siteURL('/diagrams/restart-chain.html');
  $('flow').hidden=true;
  $('flow-detail').replaceChildren(frame);
  $('walk').classList.add('restart-walk');
  window.addEventListener('message',event=>{
    if (event.origin===location.origin && event.source===frame.contentWindow && event.data?.type==='svtr.chainSize') {
      frame.style.height=Math.min(1500,Math.max(450,Number(event.data.height)||0))+'px';
    }
  });
}
// Schematic operations only. These coordinates are illustrative, not predictions.
function extremeSketch(stage) {
  const canvas=element('canvas',null,'ext-sketch');
  canvas.width=760; canvas.height=110;
  canvas.setAttribute('aria-label','计算过程示意图');
  canvas.setAttribute('role','img');
  const ctx=canvas.getContext('2d');
  if (!ctx) return canvas;
  function paint(t) {
    ctx.clearRect(0,0,760,110);
    ctx.font='bold 32px system-ui'; ctx.textBaseline='middle';
    const curve=x=>53+12*Math.cos(x/95);
    function word(x,color) {
      ctx.fillStyle=color;
      [...'MARKET'].forEach((letter,i)=>ctx.fillText(letter,x+i*42,curve(i*42)));
    }
    function outline(x,color,offset) {
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
      for(let i=0;i<=250;i+=10)ctx.lineTo(x+i,curve(i)-21+offset);
      for(let i=250;i>=0;i-=10)ctx.lineTo(x+i,curve(i)+21+offset);
      ctx.closePath();ctx.stroke();
    }
    function pyramid(x,active) {
      for(let i=0;i<4;i++){
        ctx.fillStyle=['#a4c7ed','#7aa2cc','#6285ac','#4e7092'][i];
        ctx.fillRect(x+i*18,80-i*19,236-i*36,12);
        if(active){ctx.fillStyle='#ffda88';ctx.fillRect(x+102,80-i*19,(35-i*5)*t,12);}
      }
    }
    const left=32,right=444;
    ctx.fillStyle='#ffdc90';ctx.fillText('→',345+8*t,55);
    if(stage===1){pyramid(left,false);pyramid(right,true);return;}
    if(stage===2){
      ctx.strokeStyle='#8095a5';ctx.beginPath();ctx.moveTo(left,55);ctx.lineTo(left+250,55);ctx.stroke();
      for(let i=0;i<14;i++){
        const h=30*Math.cos(i*.9)/(1+i*.08);
        ctx.fillStyle='#91d3cc';ctx.fillRect(left+i*18,55,11,h);
      }
    }else if(stage===4){
      ctx.fillStyle='#d9e5ef';ctx.font='24px monospace';ctx.fillText('MM·AARR·KET',left,55);
      ctx.font='bold 32px system-ui';
    }else word(left,'#eaf1f8');
    if(stage===0){
      word(right,'#eaf1f8');
      const g=ctx.createRadialGradient(right+100,54,2,right+100,54,62);
      g.addColorStop(0,'rgba(255,255,235,'+(.55+.45*t)+')');g.addColorStop(1,'transparent');
      ctx.fillStyle=g;ctx.fillRect(right,0,240,110);
    }else if(stage===2){word(right,'#8195a6');outline(right,'#ffdc90',0);}
    else if(stage===3){
      outline(left,'#ffdc90',0);
      for(let i=0;i<32;i++)for(let j=0;j<8;j++){
        ctx.fillStyle=i<32*t?'#91d3cc':'#557586';ctx.fillRect(right+i*8,23+j*8,6,6);
      }
    }else if(stage===4){
      ctx.fillStyle='#95d5cd';ctx.fillText('MARKET'.slice(0,Math.ceil(t*6)),right,55);
    }else{word(right,'#eaf1f8');outline(right,'#ffdc90',0);outline(right+5,'#91d3cc',4);}
  }
  paint(1);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const start=performance.now();
    requestAnimationFrame(function frame(now){
      if(!canvas.isConnected)return;
      const t=Math.min(1,(now-start)/800);paint(t);
      if(t<1)requestAnimationFrame(frame);
    });
  }
  return canvas;
}

function renderExtreme({papers, stages, branches}) {
  const walk=$('flow-detail');
  $('walk').querySelector('h2').textContent='三篇论文如何进入 ExtremeOCR';
  $('flow').hidden=true;
  const cards=element('div',null,'ext-papers');
  const controls=element('div',null,'ext-controls');
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label','选择计算环节');
  const diagram=element('article',null,'ext-diagram');
  function select(index) {
    const [name,operation,detail,role,input,output]=stages[index];
    Array.from(controls.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
    const visual=element('div',null,'ext-visual');
    visual.append(element('b',input),element('span','→','ext-arrow'),element('b',output));
    diagram.dataset.stage=index;
    diagram.replaceChildren(element('small',role),element('h3',operation),element('small','计算示意'),extremeSketch(index),visual,element('p',detail));
  }
  stages.forEach(([name],i)=>{
    const button=element('button',name);
    button.onclick=()=>select(i);
    controls.append(button);
  });
  papers.forEach(([role,name,detail,url,index])=>{
    const card=element('article');
    const source=element('a','论文 ↗');
    source.href=url; source.target='_blank'; source.rel='noopener';
    const jump=element('button','定位到'+stages[index][0]);
    jump.onclick=()=>{select(index);controls.children[index].focus();};
    const actions=element('div');actions.append(jump,source);
    card.append(element('small',role),element('h3',name),element('p',detail),actions);
    cards.append(card);
  });
  walk.append(cards,element('h3','一次推理经过哪些模块'),controls,diagram);
  select(1);
  const grid=element('div',null,'ext-branches');
  for (const branch of branches) {
    const card=element('article');
    card.append(element('small',branch.steps[0][0]),element('h3',branch.name),element('p',branch.steps[0][1]));
    for (const [title,text] of branch.steps.slice(1)) card.append(element('b',title),element('p',text));
    grid.append(card);
  }
  $('branches').replaceChildren(grid);
}

let methods;
function loadMethods() {
  if (methods) return methods;
  methods=workspaceData.then(async ({config,custom})=>{
    if(custom)return {custom,branches:config.methods||[]};
    const response=await fetch(siteURL('/showcase/content/methods-'+project+'.json'));
    if(!response.ok)throw Error(response.status);
    return response.json();
  }).then(data=>{
    if(project==='mm24'&&!data.custom){renderExtreme(data);return;}
    const branches=data.branches || [];
    if(!branches.length) $('branches').textContent='尚未配置项目方法分支。';
    for (const [index,branch] of branches.entries()) {
      const item=element('details');
      item.open=index===0;
      const steps=element('ol');
      steps.append(...branch.steps.map(([name,description])=>{
        const line=element('li');
        line.append(element('b',name),' · '+description);
        return line;
      }));
      item.append(element('summary',branch.name),steps);
      $('branches').append(item);
    }
    const original=branches[0];
    if (original) {
      const title=element('p',original.name+' · 已登记的流程细节');
      const steps=element('ol');
      steps.append(...original.steps.map(([name,description])=>{
        const detail=element('details');
        detail.append(element('summary',name),element('p',description));
        const item=element('li');
        item.append(detail);
        return item;
      }));
      $('flow-detail').replaceChildren(title,steps);
    }
  }).catch(()=>{$('branches').textContent='方法记录暂不可读取。';});
  return methods;
}
function scores(config) {
  const [title,value,scope,notice] = config.hero;
  const hero=element('div',null,'result-hero');
  hero.append(element('small',scope,'metric-scope'),element('h2',title),element('strong',value,'result-score'),element('small',notice));
  if (config.snapshot_at) {
    const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'numeric',day:'numeric'}).format(config.snapshot_at*1000);
    hero.append(element('small','成绩快照日期 · '+date));
  }
  const side=element('div',null,'result-side');
  for (const [name,score,criteria] of config.cards) {
    const card=element('div',null,'result-card');
    card.append(element('p',name),element('strong',score),element('small',criteria));
    side.append(card);
  }
  $('spotlight').replaceChildren(hero,side);
  $('comparison-rows').replaceChildren(...[config.hero,...config.cards].map(([name,score,scope,note])=>{
    const row=element('tr');
    row.append(element('td',name),element('td',score),element('td',scope+(note?' · '+note:'')));
    return row;
  }));
}
async function readWorkspace(){
  const runtime=await fetch(siteURL('/site-runtime.json')).then(response=>response.json()).catch(()=>({}));
  const custom=Boolean(runtime.workspaces?.includes(project));
  const configURL=custom? '/_local/workspaces/'+project+'.json' : '/showcase/content/workspace-'+project+'.json';
  const response=await fetch(siteURL(configURL));
  if(!response.ok)throw Error(response.status);
  return {config:await response.json(),custom};
}
const workspaceData=readWorkspace();
async function load() {
  const {config,custom}=await workspaceData;
  const projects=PROJECTS;
  document.title=config.name+' · 实验工作台';
  $('brand').textContent=config.name;
  $('projects').replaceChildren(...Object.entries(projects).map(([key,value])=>new Option(value,key,key===project,key===project)));
  $('projects').onchange=()=>location.assign(projectURL($('projects').value));
  const native=projectURL(project);
  for (const id of ['native','native-side','activity-link']) link(id,native);
  link('workspace-home',projectURL(project,'workspace'));
  document.documentElement.style.setProperty('--workspace-deep',config.deep);
  document.documentElement.style.setProperty('--s-accent',config.accent);
  $('title').textContent=config.title;
  $('description').textContent=config.description;
  $('goal').textContent=$('method-goal').textContent=config.goal;
  $('chips').replaceChildren(...config.chips.map(chip=>element('span',chip)));
  $('flow').replaceChildren(...config.flows.map(part=>element('li',part)));
  link('chain',config.chain);
  link('paper',config.paper);
  link('detail',config.detail);
  link('methods-link',custom ? config.methodsLink : '/methods/?project='+project);
  for (const [title,url] of [['项目研究记录',custom ? config.notes : '/showcase/content/demo-'+project+'.txt'],
    ['原版结果和历史明细',config.history],['旧机械链路',config.legacy_chain],['DropPath 机制对照',config.diagnosis],['阶段快照与冻结判据',config.snapshot]]) {
    if (url) {
      const anchor=element('a',title+' ↗');
      anchor.href=siteURL(url); anchor.target='_blank'; anchor.rel='noopener';
      $('sources').append(anchor);
    }
  }
  scores(config);
  if (params.get('view')==='audit') switchSection('history');
}
switchMode(params.get('view')==='methods'?'methods':params.get('view')==='walk'||params.get('direction')==='replacement'?'walk':'results');
load().catch(()=>{$('title').textContent='工作台摘要无法读取';});

async function refresh() {
  try {
    const {config,custom}=await workspaceData;
    const source=custom ? config.activity : '/showcase/content/activity-'+project+'.json';
    if(!source){$('live').textContent=$('activity').textContent='尚未配置运行状态来源。';return;}
    const reply=await fetch(siteURL(source));
    if(!reply.ok)throw Error(reply.status);
    const {phases,note}=await reply.json();
    for(const id of ['live','activity']){
      const host=$(id);
      host.replaceChildren(...phases.map(({title,status,subphase})=>{
        const item=element('div',null,'swan-live-task');
        item.append(element('b',title),element('small',subphase+' · '+({running:'运行中',done:'已完成',queued:'排队'})[status],'swan-live-task-meta'));
        return item;
      }));
      host.append(element('small',note,'swan-live-task-meta'));
    }
  }catch{$('live').textContent=$('activity').textContent='运行状态暂不可读取。';}
}
refresh();
