'use strict';

(() => {
  if (window.frameElement?.closest('#swan-hub-panel')) document.body.classList.add('embedded-smtr');
  const clock = value => new Intl.DateTimeFormat('zh-CN', {
    timeZone:'Asia/Shanghai', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit',
  }).format(value * 1000);
  const elapsed = seconds => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    return hours >= 24 ? `${Math.floor(hours / 24)} 天 ${hours % 24} 小时`
      : hours ? `${hours} 小时 ${minutes} 分钟` : `${minutes} 分钟`;
  };
  const labels = {complete:'已完成', failed:'异常', queued:'排队', running:'运行中', paused:'已暂停', smoke:'冒烟中'};
  const labelsRoute = ['三种子比较', '冻结最佳结构', '固定结构调参', '官方 LTB'];
  let snapshot;
  let disconnected = false;

  function trend(job, scope) {
    const figure = element('figure', undefined, 'trend');
    const recorded = job.history || [];
    figure.append(element('figcaption', `每个点是一轮验证的 W-Avg · ${scope}`));
    const svg = document.createElementNS(svgNS,'svg');
    svg.setAttribute('viewBox','0 0 340 110');
    svg.setAttribute('role','img');
    const [firstEpoch, firstScore] = recorded[0];
    const [lastEpoch, lastScore] = recorded.at(-1);
    svg.setAttribute('aria-label', `第 ${firstEpoch} 轮 ${metricPercent(firstScore*100,scope)}，第 ${lastEpoch} 轮 ${metricPercent(lastScore*100,scope)}`);
    const range = Math.max(1, lastEpoch - firstEpoch);
    const coordinates = recorded.map(([epoch,score])=>[39 + 294*(epoch-firstEpoch)/range, 87 - 75*score]);
    for (const [score,y] of [[100,12],[50,49.5],[0,87]]) {
      const guide = document.createElementNS(svgNS,'line');
      const tick = document.createElementNS(svgNS,'text');
      guide.setAttribute('class','trend-guide');
      for (const [key,value] of Object.entries({x1:39,x2:333,y1:y,y2:y})) guide.setAttribute(key,value);
      tick.setAttribute('x', '0');
      tick.setAttribute('y', y+3);
      tick.textContent = score+'%';
      svg.append(guide,tick);
    }
    for (const [epoch,x,anchor] of [[firstEpoch,39,'start'],[lastEpoch,333,'end']]) {
      if (epoch===firstEpoch && anchor==='end') continue;
      const tick = document.createElementNS(svgNS,'text');
      tick.setAttribute('x',x);
      tick.setAttribute('y',105);
      tick.setAttribute('text-anchor',anchor);
      tick.textContent = '第 '+epoch+' 轮';
      svg.append(tick);
    }
    for (const [i,[x,y]] of coordinates.entries()) {
      if (i && recorded[i][0] === recorded[i-1][0]+1) {
        const line = document.createElementNS(svgNS,'line');
        for (const [key,value] of Object.entries({x1:coordinates[i-1][0], y1:coordinates[i-1][1], x2:x, y2:y})) line.setAttribute(key,value);
        svg.append(line);
      }
      const dot = document.createElementNS(svgNS,'circle');
      for (const [key,value] of Object.entries({cx:x,cy:y,r:3})) dot.setAttribute(key,value);
      const title = document.createElementNS(svgNS,'title');
      title.textContent = `第 ${recorded[i][0]} 轮 · ${metricPercent(recorded[i][1]*100,scope)}`;
      dot.append(title);
      svg.append(dot);
    }
    figure.append(svg);
    return figure;
  }

  function updateClock() {
    const node = $('activity-meta');
    const focus = snapshot?.focus;
    const active = focus?.current;
    const logTime = active?.point.updated;
    const timestamp = active?.status === 'running' && logTime ? logTime : snapshot?.updated;
    const old = Boolean(timestamp && Date.now()/1000 - timestamp > 1800);
    node.textContent = timestamp ? '更新于 ' + clock(timestamp) + (old ? ' · 超过 30 分钟' : '') : '等待更新时间';
    if (timestamp) node.dateTime = new Date(timestamp*1000).toISOString();
    node.classList.toggle('needs-attention', old || disconnected);
    const issue = disconnected ? '同步失败，请检查页面连接' : focus?.failed.length ? '训练异常，请检查日志'
      : old ? '数据超过 30 分钟未更新，请检查训练'
      : focus?.stale ? '训练日志暂未更新' : focus ? '当前无待处理异常' : '正在检查任务状态';
    $('status-attention').textContent = issue;
    const forecast = $('activity-forecast');
    forecast.textContent = [$('status-duration').textContent, issue].filter(Boolean).join(' · ');
    forecast.classList.toggle('needs-attention', disconnected || old || focus?.stale || focus?.failed.length);
    $('status-attention').classList.toggle('needs-attention', disconnected || old || focus?.stale || focus?.failed.length);
  }

  function renderQueue(data) {
    const {failed, upcoming, done, queued} = data.focus;
    const list = data.groups[2].jobs;
    function rows(jobs) {
      const ol = element('ol', undefined, 'activity-jobs');
      jobs.forEach(job => {
        const row = element('li', undefined, 'activity-row');
        const index = list.findIndex(item => item.name === job.name) + 1;
        row.append(element('span',String(index),'activity-order'),
          element('strong',`${job.label} · 种子 ${job.seed}`,'activity-job'),
          element('span',labels[job.status]+(job.gpu!=null?' · GPU '+job.gpu:''),'activity-state '+job.status));
        ol.append(row);
      });
      return ol;
    }
    const panel = $('activity-content');
    const open = new Set([...panel.querySelectorAll('details[open]')].map(node=>node.dataset.list));
    const items = [element('h3','接下来'), rows([...failed,...upcoming])];
    if (!upcoming.length) items.push(element('p','当前没有排队任务。','activity-followup'));
    const more = list.filter(job=>job.status==='queued' && !upcoming.some(x=>x.name===job.name));
    for (const [key,title,jobs] of [['later',`还有 ${queued-upcoming.length} 个排队`,more],
      ['done',`查看 ${done} 个已完成任务`,list.filter(job=>job.status==='complete')]]) {
      if (!jobs.length) continue;
      const details = element('details',undefined,'activity-queue');
      details.dataset.list=key;
      details.open=open.has(key);
      details.append(element('summary',title), rows(jobs));
      items.push(details);
    }
    panel.replaceChildren(...items);
  }

  function renderResults(data, scope) {
    const formal = data.ltb.formal;
    const published = data.reproduction.find(row => row.label.startsWith('LTB · 官方发版'));
    const common = data.reproduction.find(row => row.label.startsWith('Common'));
    const official = formal.arm && formal.summary?.[formal.arm]?.['LTB W-Avg'];
    const control = currentLtbJobs.find(job => job.arm === 'control' && job.peak);
    const best = data.best || control?.peak;
    const hero = element('div',undefined,'result-hero');
    const shown = official?.mean ?? published?.measured;
    hero.append(element('small',formalScope),
      element('h2',official ? '冻结权重 · 正式 LTB W-Avg' : '原结构复现 · LTB W-Avg'),
      element('div',shown == null ? '—' : shown.toFixed(2)+'%','result-figure'),
      element('p',official ? formal.arm + ' · 三种子均值' : '原结构 · 合成结果'),
      element('small',official ? '合成 Test 结果' : '替换模型的正式成绩待评测'));
    const cards = element('div',undefined,'result-summary-list');
    for (const [title,value,caption] of [
      ['论文目标 · LTB W-Avg',data.ltb.target*100,formalScope],
      [data.best ? '替换候选最佳 · W-Avg' : '原结构开发集最佳 · W-Avg',best?.w_avg == null ? null : best.w_avg*100,
        scope+(best ? ' · '+(data.best?.name || control.name)+' · 第 '+best.epoch+' 轮' : ' · 暂无结果')],
      ['原结构复现 · Common',common?.measured,'Common · Demo · 六套均值'],
    ]) {
      const card = element('div',undefined,'result-summary-card');
      card.append(element('span',title),element('strong',value==null?'—':value.toFixed(2)+'%'),element('small',caption));
      if (caption.startsWith(scope)) card.append(element('small','开发集，和正式 LTB 使用不同样本。'));
      cards.append(card);
    }
    $('best-result').replaceChildren(hero,cards);
  }

  function render(data) {
    if (snapshot && data.updated < snapshot.updated) return;
    snapshot = data;
    disconnected = false;
    currentLtbJobs = data.groups[2].jobs;
    state.ltb_jobs = currentLtbJobs;
    state.ltb_focus = data.focus;
    state.ltb_screening = data.ltb.screening;
    state.ltb_route = data.ltb.route;
    const {current, running, early, total, done, queued, stage} = data.focus;
    const active = running.length;
    const scope = devScope = 'Demo Dev（' + Object.values(data.ltb.counts).reduce((a,b)=>a+b,0).toLocaleString() + ' 张）';
    const ordinal = currentLtbJobs.findIndex(job=>job.name===current?.name)+1;
    const phaseName = {screen:'单种子初筛',confirm:'三种子确认',combine:'双模块组合'};
    const phaseLabel = phaseName[data.ltb.phase] || '模块替换';
    const range = data.focus.eta_range_seconds;
    const eta = total && done === total ? '本阶段训练已完成' :
      range ? `${phaseLabel}预计剩余 ${elapsed(range[0])}–${elapsed(range[1])}` :
      data.ltb.policy ? `${phaseLabel} · 等近期步速估算` : '轮次无上限，无法估算';
    const label = current ? `${labels[current.status]} · ${current.label} ${current.name}（第 ${ordinal}/${total} 项）`
      : stage === 'structure_frozen' ? '结构已冻结 · 等待固定结构调参' : 'SMTR 模块替换 · 等待训练';
    $('status-summary').textContent = phaseLabel + ' · ' + (active > 1 ? running.map(job=>`GPU ${job.gpu} · ${job.label} · 种子 ${job.seed}`).join(' / ') : label + (current?.point.epoch ? ` · 第 ${current.point.epoch} 轮` : '') +
      (current?.peak ? ' · 最佳 W-Avg ' + metricPercent(current.peak.w_avg*100,scope) : ''));
    $('status-duration').textContent = eta;
    const counts = [['complete','已完成',done],['running','运行中',active],['queued','排队',queued],['failed','异常',total-done-active-queued]];
    const bar = element('div',undefined,'segments');
    const legend = element('div',undefined,'segments-key');
    for (const [key,text,count] of counts) {
      if (count) {
        const section = element('span',undefined,key);
        section.style.flexGrow = count;
        section.title = `${text} ${count}`;
        bar.append(section);
      }
      if (key!=='failed'||count) legend.append(element('span',`${text} ${count}`,key));
    }
    $('segment-track').replaceChildren(bar,legend);
    updateClock();

    const route = data.ltb.route;
    const formal = data.ltb.formal;
    const step = formal.arm ? 3 : route.selected ? 2 : total && done===total ? 1 : 0;
    $('experiment-route').replaceChildren(...labelsRoute.map((title,index)=>{
      const li=element('li',`${index+1}. ${index===0 && data.ltb.policy ? '单种子筛选 → 三种子确认' : title}`+(index===3?' · 目标 '+metricPercent(data.ltb.target*100,formalScope):''));
      if (index===step) li.setAttribute('aria-current','step');
      return li;
    }));
    $('activity-progress').textContent = `${phaseLabel} · ${done}/${total} 已完成 · ${active} 运行中 · ${queued} 排队` + (early ? ' · 二轮对照已先行' : '');
    const task = $('priority-training');
    const expanded = new Set([...task.querySelectorAll('details[open]')].map(detail=>detail.dataset.run));
    const focused = document.activeElement?.parentElement?.dataset.run;
    const nodes = [];
    for (const job of [...running,...(early?.status==='running'?[early]:[])]) {
      const row = element('li',undefined,'live-run');
      const header = element('div',undefined,'live-run-header');
      header.append(element('strong',`${job.early?'二轮先行 · ':''}${job.label} · 种子 ${job.seed}`),
        element('span',job.gpu==null?labels[job.status]:`GPU ${job.gpu} · ${labels[job.status]}`,'activity-state '+job.status));
      const epoch = job.point.epoch;
      const steps = job.point.step;
      const timing = job.stale ? '训练日志暂未更新' : job.validating ? '正在验证本轮'
        : job.eta ? `预计 ${clock(job.eta)} 开始本轮验证` : '';
      row.append(header, element('p',[epoch ? `第 ${epoch} 轮` : '等待训练日志',
        steps == null ? '' : `累计 ${steps.toLocaleString()} 步`, timing].filter(Boolean).join(' · '),'live-run-meta'));
      if (job.w_avg == null) {
        row.append(element('p','等待首轮验证','live-run-meta'));
      } else {
        const metrics = element('div',undefined,'live-run-metrics');
        for (const [label, score, measuredEpoch] of [
          ['最近验证', job.w_avg, job.epoch], ['本次训练最佳', job.peak?.w_avg, job.peak?.epoch]
        ]) {
          if (score == null) continue;
          const metric = element('div');
          metric.append(element('span',`${label} · 第 ${measuredEpoch} 轮`),
            element('strong',(score*100).toFixed(2)+'%'), element('small',scope));
          metrics.append(metric);
        }
        row.append(metrics);
      }
      if (job.history?.length) {
        const details = element('details',undefined,'live-run-chart');
        details.dataset.run = job.name;
        details.open = expanded.has(job.name);
        details.append(element('summary','查看这次训练的验证曲线'),trend(job,scope));
        row.append(details);
      }
      if (job.epoch > data.ltb.policy?.after_epoch) row.append(element('p',
        `停训计数 · 连续 ${job.low_streak ?? 0}/${data.ltb.policy.patience} 轮未提升 ${data.ltb.policy.min_gain_pp} pp`,'live-run-meta'));
      nodes.push(row);
    }
    if (!nodes.length) nodes.push(element('li','当前没有正在运行的任务。','live-run'));
    task.replaceChildren(...nodes);
    if (focused) task.querySelector(`details[data-run="${CSS.escape(focused)}"] > summary`)?.focus({preventScroll:true});
    renderResults(data,scope);
    renderQueue(data);
    $('paper-baseline-rows').replaceChildren(...data.reproduction.map(({label,paper,measured})=>{
      const row = element('tr');
      const dataset = reproductionScope(label);
      row.append(element('td',label),element('td',metricPercent(paper,dataset)),element('td',metricPercent(measured,dataset)),element('td',delta(measured-paper)));
      return row;
    }));
    renderReplacementOverview();
    selectPieces(currentModule);
    renderRanking();
  }

  let polling = false;
  let parentSync = 0;
  async function refresh() {
    if (polling || Date.now()-parentSync<22000) return;
    polling=true;
    try {
      const response=await fetch('./activity.json',{cache:'no-store'});
      if (!response.ok) throw new Error(response.status);
      render(await response.json());
    } catch {
      disconnected=true;
      updateClock();
    } finally { polling=false; }
  }
  const tabs=[...document.querySelectorAll('[data-result-view]')];
  const hashes={'#activity-heading':'activity','#result-title':'screen','#official-test':'heldout','#replacement-results':'replacement'};
  function navigate(tab, save=true) {
    setTab(true);
    for (const button of tabs) button.setAttribute('aria-pressed',String(button===tab));
    for (const panel of document.querySelectorAll('[data-result-panel]')) panel.hidden=panel.dataset.resultPanel!==tab.dataset.resultView;
    if (tab.dataset.phase) {
      const options = tab.dataset.phase==='screen' ? ['screen','retrain'] :
        tab.dataset.phase==='heldout' ? ['heldout','ctc'] : ['replacement'];
      for (const option of $('phase').options) option.hidden=!options.includes(option.value);
      $('record-filter').hidden=options.length===1;
      $('phase').value=tab.dataset.phase;
    }
    renderRanking();
    if (save) {
      const key=tab.dataset.phase || tab.dataset.resultView;
      history.replaceState(null,'',Object.keys(hashes).find(h=>hashes[h]===key)||location.pathname+location.search);
    }
  }
  const fromHash=()=>tabs.find(tab=>(tab.dataset.phase||tab.dataset.resultView)===hashes[location.hash])||tabs[0];
  async function renderDytMethod() {
    const host = $('dyt-method-result');
    try {
      const response = await fetch('./dyt-method.json',{cache:'no-store'});
      if (!response.ok) throw Error(response.status);
      const data = await response.json();
      if (!data.examples?.length) return;
      const paired = data.paired.length;
      $('dyt-method-status').textContent = `候选分支 · ${paired}/3 种子完成`;
      const show = index => {
        const sample = data.examples[index];
        const rescued = sample.category === 'rescued';
        const result = element('div',undefined,'dyt-example');
        const title = element('strong',`${rescued ? '救回样本' : '退化样本'} · ${sample.target.length} 字 · seed42`);
        const choose = element('select');
        for (const [i, example] of data.examples.entries()) {
          const status = example.category === 'rescued' ? '救回' : '退化';
          choose.append(new Option(`${status} · ${example.target.length} 字`,i));
        }
        choose.value = index;
        choose.setAttribute('aria-label','选择合成错例');
        choose.onchange = () => {
          show(Number(choose.value));
          host.querySelector('select').focus({preventScroll:true});
        };
        const tools = element('div',undefined,'live-run-header');
        tools.append(title,choose);
        const image = element('img');
        image.alt = 'LTB-dev 合成文字行，标准答案为 '+sample.target;
        image.src = './images/'+encodeURIComponent(sample.id)+'.svg';
        const readings = element('div',undefined,'dyt-readings');
        for (const [label, segments, correct] of [['原结构',sample.baseline,!rescued], ['DyT',sample.dyt,rescued]]) {
          const reading = element('div');
          reading.append(element('strong',`${label} · ${correct ? '整行读对' : '读错'}`));
          const text = element('p',undefined,'dyt-transcript');
          for (const [fragment, status] of segments) {
            const token = element(status === 'equal' ? 'span' : status === 'delete' ? 'del' : 'mark',fragment,status);
            if (!fragment) continue;
            if (status === 'delete') token.title = '漏读的字符';
            text.append(token);
          }
          reading.append(text);
          readings.append(reading);
        }
        result.append(tools,image,readings,element('p','标准答案　'+sample.target,'dyt-transcript'),
          element('small','红底标出读错或多读，划线标出漏读，绿底标出 DyT 补对的字。','live-run-meta'));
        const trace = data.trace?.[sample.id];
        if (trace) {
          const details = element('details',undefined,'dyt-explore');
          details.append(element('summary','查看这个样本的匹配记录'));
          for (const [label,key] of [['原结构','control'],['DyT','dyt_prompt_kvnorm']]) {
            const row = trace[key];
            details.append(element('p',`${label} · 首层提示 K/V，归一化前后，高幅值（P99） ${row.input_p99.toFixed(2)} → ${row.output_p99.toFixed(2)}；每步最受关注的提示位置平均权重 ${row.attention_peak.toFixed(3)}`));
          }
          const traces = Object.values(data.trace);
          const sameChange = traces.every(({control,dyt_prompt_kvnorm:dyt})=>
            dyt.output_p99 < control.output_p99 && dyt.attention_peak > control.attention_peak);
          if (sameChange) details.append(element('p',`抽查的 ${traces.length} 个错例中，DyT 都压低了较大的输出、让注意力更集中。救回与退化样本均有这个变化，集中度单独解释不了识别成败。`));
          details.append(element('small','这是两种读取方式的合成对照。两边读错后，后续提示可能不同，逐步位置不可直接一一对齐。'));
          result.append(details);
        }
        const stats = element('details',undefined,'dyt-explore');
        stats.append(element('summary','查看合成样本分组统计'));
        const table = element('table');
        const heading = table.createTHead().insertRow();
        for (const label of ['长度','样本数','救回','退化','净增']) {
          const cell = element('th',label);
          cell.scope = 'col';
          heading.append(cell);
        }
        const body = table.createTBody();
        for (const [bucket, group] of Object.entries(data.groups)) {
          const row = body.insertRow();
          const rescuedCount = group.rescued || 0;
          const regressedCount = group.regressed || 0;
          const net = rescuedCount - regressedCount;
          for (const value of [bucket, group.total, rescuedCount, regressedCount, (net>0?'+':'')+net]) row.append(element('td',String(value)));
        }
        stats.append(table);
        const pairedScore = data.paired.map(row=>`seed${row.seed} ${delta((row.dyt-row.baseline)*100)}`).join(' · ');
        const pairedNote = paired === 3
          ? `三种子配对均值 ${delta(data.paired.reduce((sum,row)=>sum+row.dyt-row.baseline,0)*100/paired)} · ${pairedScore}`
          : `三种子配对 ${paired}/3 · ${pairedScore}`;
        stats.append(element('p','训练验证成绩 · '+pairedNote+' · Demo Dev（120 张）','activity-followup'));
        stats.append(element('p','原训练验证会随机改变切片缩放。这里让两份权重看到相同切片，用于逐图对照。','activity-followup'));
        const scope = 'Demo Dev（120 张）';
        host.replaceChildren(result, element('p',
          `固定切片复测 W-Avg · 原结构 ${metricPercent(data.baseline.w_avg*100,scope)} → DyT ${metricPercent(data.dyt.w_avg*100,scope)}`,'activity-followup'),
          stats);
      };
      show(0);
    } catch {
      host.replaceChildren(element('p','逐图证据暂时无法读取。','activity-followup'));
    }
  }
  function showMethods() {
    setTab(true);
    $('results').hidden = true;
    $('methods').hidden = false;
    $('results-tab').setAttribute('aria-pressed','false');
    $('methods-tab').setAttribute('aria-pressed','true');
    renderDytMethod();
  }
  $('methods-tab').onclick=()=>{
    showMethods();
    history.replaceState(null,'','#methods');
    window.scrollTo(0,0);
  };
  $('results-tab').onclick=()=>{
    navigate(tabs[0]);
    window.scrollTo(0,0);
  };
  $('walk-tab').addEventListener('click',()=>{
    history.replaceState(null,'','#walk');
    window.scrollTo(0,0);
  });
  function resumeView() {
    if (location.hash==='#methods') showMethods();
    else if (location.hash==='#walk') setTab(false);
    else navigate(fromHash(),false);
  }
  tabs.forEach(tab=>tab.onclick=()=>navigate(tab));
  window.addEventListener('hashchange',resumeView);
  window.addEventListener('message',event=>{
    if (event.origin!==location.origin||event.source!==window.parent) return;
    if (event.data?.type==='smtr.activity') {
      parentSync=Date.now();
      render(event.data.snapshot);
    } else if (event.data?.type==='smtr.open-progress') navigate(tabs.find(tab=>tab.dataset.resultView==='activity'));
  });
  resumeView();
  refresh();
  setInterval(refresh,10000);
  setInterval(updateClock,15000);
})();
