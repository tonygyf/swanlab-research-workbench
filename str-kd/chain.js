'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const ns = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const state = {mode:'current', training:false, expanded:false, sample:0, focus:'', card:'', playing:false, step:0};
  let config, timer, cards = new Map();
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function svg(tag, attrs) {
    const node = document.createElementNS(ns, tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    return node;
  }
  function link(title, url) {
    const node = el('a',title); node.href=url; node.target='_blank'; node.rel='noopener'; return node;
  }
  function validate(c) {
    for (const chain of [c.mainChain,c.trainingChain]) {
      if (!chain.length || chain.length>7) throw Error('主链必须为1–7个节点');
      if (new Set(chain.map(n=>n.id)).size!==chain.length) throw Error('主链ID重复');
    }
    if (!c.mainChain.some(n=>n.id===c.changedNode)) throw Error('改动节点不存在');
    for (const [id,entry] of Object.entries(c.focus)) for (const focus of [entry,...(entry.baseline?[entry.baseline]:[])]) {
      if (!focus.sequence.length || focus.sequence.length>4 || focus.support.length>4) throw Error('焦点卡数量超限：'+id);
      if (focus.support.filter(n=>n.loadBearing).length>3) throw Error('候选承重超过3项');
      const ids=new Set(focus.sequence.map(n=>n.id));
      for (const node of focus.support) if ((node.dependsOn||[]).some(x=>!ids.has(x))) throw Error('辅助依赖不存在：'+node.id);
    }
    for (const node of [...c.mainChain,...c.trainingChain]) if (!c.focus[node.id]) throw Error('缺少焦点配置：'+node.id);
  }
  function chain() { return state.training?config.trainingChain:config.mainChain; }
  function focusData() {const f=config.focus[state.focus];return state.mode==='baseline'&&f.baseline?{...f,...f.baseline}:f;}
  function firstCard(f) {const preferred=cards.get(f.defaultCard);return preferred&&!(state.mode==='baseline'&&preferred.baseline?.enabled===false)?preferred.id:f.sequence[0].id;}
  function data(node) { return state.mode==='baseline'?{...node,...node.baseline,status:'base'}:node; }
  function tone(node) {
    if (state.mode==='baseline') return 'base';
    if (node.status==='changed'||node.changed||node.id===config.changedNode) return 'mod';
    return node.tone==='train'?'train':'base';
  }
  function figure(node, animate, colour, large=false) {
    const detailed=large?config.detailFigures?.[node.id]:null;
    const shapes=detailed?.shapes||config.icons?.[node.icon];
    if (!shapes) return svtrFigure(node.icon,{animate,tone:colour});
    const drawing=svg('svg',{viewBox:detailed?.viewBox||'0 0 112 54',class:'am-operator '+colour,'aria-hidden':'true'});
    for (const shape of shapes) {
      if (!['path','rect','circle','text','line'].includes(shape.tag)) throw Error('不支持的图标图元');
      const item=svg(shape.tag,shape.attrs);if(shape.text)item.textContent=shape.text;drawing.append(item);
    }
    return drawing;
  }
  function macroDrawing(node) {
    const d=data(node),sample=config.samples[state.sample],drawing=el('span',undefined,'drawing macro-drawing');
    const kind=node.macro||'operator';drawing.dataset.macro=kind;
    if (kind==='layers'||kind==='mixer') {
      drawing.classList.add(kind==='layers'?'stem':'mixer');
      for(let i=0;i<(kind==='layers'?4:5);i++)drawing.append(el('i'));
    } else if(kind==='queries') {
      drawing.classList.add('query-assembly');const grid=el('span',undefined,'query-map');
      for(let i=0;i<9;i++)grid.append(el('i'));drawing.append(grid);
      const queries=el('span',undefined,'query-slots');for(let i=0;i<3;i++)queries.append(el('i','q'+(i+1)));drawing.append(queries);
    } else if(kind==='slots') {
      drawing.classList.add('prediction-slots');
      const word=state.mode==='baseline'?sample.baselineOutput:sample.output;
      for(const c of [...word.slice(0,3),...(word.length>3?['…']:[]),'EOS'])drawing.append(el('i',c));
    } else if(kind==='word') {drawing.classList.add('output');drawing.append(el('span',state.mode==='baseline'?sample.baselineOutput:sample.output));}
    else if(node.sampleImage) {drawing.classList.add('photo');const img=el('img');img.src=sample.image;img.alt=sample.label+' · 合成 LR';drawing.append(img);}
    else drawing.append(figure(d,false,tone(node),true));
    return drawing;
  }
  function makeCard(node, kind, muted=false) {
    const d=data(node), button=el('button',undefined,'node-card');
    button.type='button'; button.dataset.card=node.id; button.dataset.kind=kind;
    button.dataset.status=state.mode==='baseline'?'base':(node.status||(node.changed||node.id===config.changedNode?'changed':'base'));
    button.dataset.tone=tone(node)==='train'?'train':tone(node);
    button.setAttribute('aria-pressed',String((kind==='main'?state.focus:state.card)===node.id));
    if (state.playing&&state.focus===node.id) button.dataset.playing='true';
    if (muted) button.classList.add('is-muted');
    if (node.loadBearing&&state.mode!=='baseline') button.classList.add('is-bearing');
    const sample=config.samples[state.sample];
    if(kind==='main')button.append(macroDrawing(node));
    else if (node.sampleImage&&d.enabled!==false) {
      const img=el('img'); img.src=node.sampleImage==='hr'?sample.hrImage:sample.image; img.alt=sample.label+' · 合成 '+(node.sampleImage==='hr'?'HR':'LR')+'图像'; button.append(img);
    } else {
      const animate=state.card===node.id&&!reduced.matches&&['local','attention','sequence'].includes(node.animation);
      button.append(figure(d,animate,tone(node)));
    }
    button.append(el('strong',d.name));
    const mark=state.mode==='baseline'?'':node.status==='pending'?'待验证':node.status==='changed'||node.changed?'已改':'';
    if (state.mode==='compare'&&(node.status==='changed'||node.changed)) {
      const pair=el('span',undefined,'compare');
      pair.append(el('span',node.baseline?.name||node.from||'无此支路','before'),el('span','→','compare-arrow'),el('span',(mark?mark+' · ':'')+(node.compareName||node.name),'after'));
      button.append(pair);
    } else button.append(el('small',(mark?mark+' · ':'')+(d.sub||'基线未动')));
    if (kind==='main'&&node.id===config.changedNode&&state.mode!=='baseline') button.append(el('span',node.changeLabel||config.changeLabel||'本实验改动','change-badge'));
    if (node.loadBearing&&state.mode!=='baseline') button.append(el('span','候选承重 · 待验证','bearing-badge'));
    if (node.sampleOutput&&kind!=='main') {
      const text=state.mode==='baseline'?sample.baselineOutput:state.mode==='compare'?sample.baselineOutput+' → '+sample.output:sample.output;
      button.append(el('span',text,'output-word'));
    }
    button.onclick=()=>{stop();if(kind==='main')selectNode(node.id);else{state.card=node.id;render();}};
    return button;
  }
  function selectNode(id) {
    state.focus=id; state.card=firstCard(focusData()); render();if(state.expanded)requestAnimationFrame(animatePieces);
  }
  function animatePieces() {
    if(reduced.matches)return;
    const owner=$('main-chain').querySelector(`[data-card="${CSS.escape(state.focus)}"]`).getBoundingClientRect();
    for(const [i,piece] of [...$('focus-panel').querySelectorAll('.node-card')].entries()) {
      const r=piece.getBoundingClientRect();
      piece.animate([{opacity:0,transform:`translate(${owner.left+owner.width/2-r.left-r.width/2}px,${owner.top+owner.height/2-r.top-r.height/2}px) scale(.25) rotate(-6deg)`},
        {opacity:piece.classList.contains('is-muted')?.4:1,transform:'translate(0,0) scale(1) rotate(0)'}],
        {duration:480,delay:i*38,easing:'cubic-bezier(.16,.75,.29,1.05)',fill:'backwards'});
    }
  }
  async function toggleExploded() {
    stop();if(state.animating)return;
    if(!state.expanded){state.expanded=true;render();requestAnimationFrame(animatePieces);return;}
    if(!reduced.matches){
      state.animating=true;$('kd-app').classList.remove('exploded');
      const r=$('main-chain').querySelector(`[data-card="${CSS.escape(state.focus)}"]`).getBoundingClientRect();
      await Promise.all([...$('focus-panel').querySelectorAll('.node-card')].map((p,i)=>{
        const b=p.getBoundingClientRect();return p.animate([{transform:'none',opacity:1},{transform:`translate(${r.left+r.width/2-b.left-b.width/2}px,${r.top+r.height/2-b.top-b.height/2}px) scale(.2)`,opacity:0}],
          {duration:240,delay:i*12,fill:'forwards'}).finished.catch(()=>{});
      }));state.animating=false;
    }
    state.expanded=false;render();
  }
  function renderFocus() {
    const host=$('focus-panel'), focus=focusData(), owner=chain().find(n=>n.id===state.focus);
    host.replaceChildren();
    host.append(el('h2',focus.title||owner.name),el('p',state.mode==='baseline'?(focus.baselineNote||focus.note):focus.note,'focus-note'));
    host.hidden=!state.expanded;if(!state.expanded)return;
    const bearing=state.mode!=='baseline'&&focus.support.some(n=>n.loadBearing);
    const row=el('div',undefined,'sequence-row');row.style.setProperty('--cards',focus.sequence.length);
    for (const node of focus.sequence) row.append(makeCard(node,'sequence',bearing&&!node.loadBearing));
    host.append(row);
    const support=focus.support.filter(n=>state.mode!=='baseline'||n.baseline?.enabled!==false);
    if (support.length) {
      const wrap=el('div',undefined,'support-wrap');wrap.append(el('span','辅助支路／训练约束 · 虚线表示影响，非串行前向','support-title'));
      const supports=el('div',undefined,'support-row');supports.style.setProperty('--cards',support.length);
      for (const node of support) supports.append(makeCard(node,'support',bearing&&!node.loadBearing));
      wrap.append(supports);host.append(wrap);
    }
  }
  function renderInspector() {
    const owner=chain().find(n=>n.id===state.focus),f=focusData(),selected=cards.get(state.card)||owner;
    const info=config.componentDetails?.[selected.id]||{};
    $('inspect-kind').textContent=state.training?'训练链路 / '+owner.name:'识别链路 / '+owner.name;
    $('inspect-name').textContent=data(selected).name;
    $('inspect-explain').textContent=info.explain||data(selected).sub||f.note;
    $('inspect-shape').textContent=info.shape||'';
    $('inspect-purpose').textContent=info.purpose||'机制示意；不表示实测特征响应。';
    const animated=!reduced.matches&&['local','attention','sequence'].includes(selected.animation);
    $('large-figure').replaceChildren(figure(selected,animated,tone(selected),true),el('small','机制示意 · 非实测激活'));
    const buttons=$('component-buttons');buttons.replaceChildren();
    for(const n of [...f.sequence,...f.support].filter(n=>state.mode!=='baseline'||n.baseline?.enabled!==false)){
      const mark=n.status==='pending'?'待验证':n.status==='changed'?'已接入':'';
      const b=el('button',n.name+(mark?' · '+mark:''));b.setAttribute('aria-pressed',String(n.id===state.card));b.dataset.status=state.mode==='baseline'?'base':n.status;
      b.onclick=()=>{stop();state.card=n.id;render();};buttons.append(b);
    }
    const links=$('inspect-links');links.replaceChildren();const metadata={...selected.details,...config.replacements[selected.id]};
    if(metadata.code)links.append(link('对应实现 ↗',metadata.code));
  }
  function renderDetail() {
    const node=cards.get(state.card)||cards.get(state.focus),d=data(node),host=$('detail-bar');host.replaceChildren();
    const detail=state.mode==='baseline'?(node.baseline?.details||node.details||{}):{...node.details,...config.replacements[node.id]};
    host.dataset.status=state.mode==='baseline'?'base':node.status||'base';
    host.append(el('strong',d.name));
    if(state.mode!=='baseline'&&config.replacements[node.id])host.append(figure(d,false,tone(node)));
    for (const [field,prefix] of [['to','→ '],['source',''],['metric',''],['delta','Δ '],['params','参数 '],['flops','FLOPs ']]) {
      if (detail[field]) host.append(el('span',prefix+detail[field]));
    }
    const status=state.mode==='baseline'?(node.baseline?.enabled===false?'基线不启用此支路':'基线保留'):detail.status|| (node.loadBearing?'组合已实现，承重待验证':node.status==='changed'?'已改':'基线未动');
    host.append(el('span',status,'detail-status'));
    for (const [key,title] of [['paper','论文 ↗'],['code','开源实现 ↗']]) if (detail[key]) host.append(link(title,detail[key]));
  }
  function render() {
    $('kd-app').dataset.view=state.mode;
    $('kd-app').classList.toggle('exploded',state.expanded);
    $('training-flow').setAttribute('aria-pressed',String(state.training));
    $('explode').setAttribute('aria-expanded',String(state.expanded));
    $('explode').setAttribute('aria-pressed',String(state.expanded));
    $('explode').textContent=state.expanded?'收起部件':'拆开部件';
    $('play').textContent=state.playing?'Ⅱ 暂停链路':'▷ 播放链路';
    $('play').setAttribute('aria-pressed',String(state.playing));
    for (const b of $('mode-switch').children) b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
    for (const [i,b] of [...$('sample-tabs').children].entries()) b.setAttribute('aria-pressed',String(i===state.sample));
    $('view-note').textContent=state.training?config.trainingNote:config.inferenceNote;
    const sample=config.samples[state.sample];
    $('sample-readout').textContent=`标注 ${sample.scoreLabel} · ${config.experiment.baselineName||'基线'} ${sample.baselineOutput} · ${config.experiment.currentName||'当前'} ${sample.output}`;
    $('sample-readout').title=`原始标注：${sample.label}；ID：${sample.id}；${sample.source}`;
    const main=$('main-chain');main.style.setProperty('--nodes',chain().length);
    main.setAttribute('aria-label',state.training?'独立训练数据流':'推理主链');
    const signature=JSON.stringify([state.training,state.mode,state.sample]);
    if(main.dataset.signature!==signature){main.replaceChildren(...chain().map(n=>makeCard(n,'main')));main.dataset.signature=signature;}
    for(const button of main.children){button.setAttribute('aria-pressed',String(button.dataset.card===state.focus));if(state.playing&&button.dataset.card===state.focus)button.dataset.playing='true';else delete button.dataset.playing;}
    renderFocus();renderInspector();renderDetail();
    const other=$('other-nodes');other.replaceChildren();
    for (const n of chain().filter(n=>n.id!==state.focus)) {
      const b=el('button','› '+n.name);b.onclick=()=>{stop();selectNode(n.id);};other.append(b);
    }
    requestAnimationFrame(drawWires);
  }
  function drawWires() {
    if (!config) return;
    const plane=$('chain-plane'),wire=$('chain-wires'),origin=plane.getBoundingClientRect();
    const point=(node,bottom=false)=>{const r=node.getBoundingClientRect();return{x:r.left-origin.left+plane.scrollLeft+r.width/2,y:(bottom?r.bottom:r.top)-origin.top+plane.scrollTop};};
    const nodes=[...$('main-chain').children],centres=nodes.map(n=>{const icon=n.querySelector('.macro-drawing');const p=point(icon);p.y+=icon.getBoundingClientRect().height/2;return p;});
    wire.replaceChildren();wire.setAttribute('viewBox',`0 0 ${plane.scrollWidth} ${plane.scrollHeight}`);wire.style.width=plane.scrollWidth+'px';wire.style.height=plane.scrollHeight+'px';
    function path(d,cls='') { const p=svg('path',{d,class:cls});wire.append(p); }
    for (let i=1;i<centres.length;i++) path(`M${centres[i-1].x} ${centres[i-1].y} H${centres[i].x}`);
    if (state.expanded) {
      const owner=nodes.find(n=>n.dataset.card===state.focus),a=point(owner,true),b=point($('focus-panel'));
      const mid=(a.y+b.y)/2;path(`M${a.x} ${a.y} V${mid} H${b.x} V${b.y}`,'focus-wire');
      for (const n of focusData().support) {
        if (state.mode==='baseline'&&n.baseline?.enabled===false) continue;
        const source=point($('focus-panel').querySelector(`[data-card="${CSS.escape(n.id)}"]`));
        for (const id of n.dependsOn||[]) {
          const target=point($('focus-panel').querySelector(`[data-card="${CSS.escape(id)}"]`),true),bend=target.y+13;
          path(`M${source.x} ${source.y} V${bend} H${target.x} V${target.y}`,'support-wire');
        }
      }
    }
    if (state.playing&&!reduced.matches) {
      const current=centres[state.step],previous=centres[Math.max(0,state.step-1)];
      const dot=svg('circle',{r:5,class:'flow-dot'}),motion=svg('animateMotion',{dur:'.8s',fill:'freeze',path:`M${previous.x} ${previous.y} L${current.x} ${current.y}`});
      dot.append(motion);wire.append(dot);motion.beginElement();
    }
  }
  function stop() {clearInterval(timer);state.playing=false;}
  function play() {
    if (state.playing) {stop();render();return;}
    if (reduced.matches) {$('load-status').textContent='已按系统“减少动态效果”设置关闭播放动画。';return;}
    state.playing=true;state.step=0;
    function tick() {
      const n=chain()[state.step];state.focus=n.id;state.card=n.id;state.expanded=true;render();
    }
    tick();timer=setInterval(()=>{if(state.step>=chain().length-1){stop();render();return;}state.step++;tick();},1050);
  }
  function evidence() {
    const host=$('evidence-body');
    for (const table of config.evidence.tables) {
      host.append(el('h3',table.title));
      const box=el('div',undefined,'table-scroll'),t=el('table'),head=el('thead'),tr=el('tr');
      for (const name of table.headers) tr.append(el('th',name));head.append(tr);t.append(head);
      const body=el('tbody');for(const row of table.rows){const r=el('tr');for(const cell of row)r.append(el('td',String(cell)));body.append(r);}t.append(body);box.append(t);host.append(box);
    }
    for (const section of config.evidence.sections) {host.append(el('h3',section.title));for(const text of section.paragraphs)host.append(el('p',text));}
    const sources=el('div',undefined,'sources');for(const s of config.evidence.sources)sources.append(link(s.name,s.url));host.append(sources);
  }
  async function start() {
    const response=await fetch('chain-config.json',{cache:'no-store'});if(!response.ok)throw Error('实验配置读取失败');
    config=await response.json();validate(config);
    cards=new Map([...config.mainChain,...config.trainingChain,...Object.values(config.focus).flatMap(f=>[...f.sequence,...f.support,...(f.baseline?.sequence||[]),...(f.baseline?.support||[])])].map(n=>[n.id,n]));
    state.focus=config.changedNode;state.card=config.focus[state.focus].defaultCard||config.focus[state.focus].sequence[0].id;
    $('page-title').textContent=config.title;$('subtitle').textContent=config.subtitle;
    $('experiment-name').textContent=config.experiment.name;$('run-status').textContent=config.experiment.status;
    $('experiment-result').textContent=config.experiment.result;
    for (const [id,name] of [['baseline','基线链路'],['current','当前实验'],['compare','对照']]) {
      const b=el('button',name);b.dataset.mode=id;b.onclick=()=>{stop();state.mode=id;state.card=firstCard(focusData());render();};$('mode-switch').append(b);
    }
    for (const [i,s] of config.samples.entries()) {const b=el('button',s.tab);b.onclick=()=>{stop();state.sample=i;render();};$('sample-tabs').append(b);}
    $('training-flow').onclick=()=>{stop();state.training=!state.training;selectNode(state.training?config.trainingChangedNode:config.changedNode);};
    $('explode').onclick=toggleExploded;$('play').onclick=play;
    reduced.addEventListener('change',()=>{stop();render();});
    new ResizeObserver(()=>requestAnimationFrame(drawWires)).observe($('main-chain'));
    new ResizeObserver(()=>requestAnimationFrame(drawWires)).observe($('focus-panel'));
    evidence();render();document.body.dataset.ready='true';
  }
  start().catch(error=>{$('load-status').textContent=error.message;console.error(error);});
})();
