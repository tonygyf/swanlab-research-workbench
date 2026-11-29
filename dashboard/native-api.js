'use strict';

// Static releases use generated points. Only the loopback server advertises a backend.
const initialURL = new URL(location.href);
const legacyView = initialURL.searchParams.get('view');
if (legacyView && legacyView !== 'curves' && !initialURL.searchParams.has('panel')) {
  const panel = initialURL.searchParams.get('direction') === 'replacement' ? 'replacement' :
    {workspace:'workspace',methods:'methods',walk:'walk',audit:'archive'}[legacyView];
  if (panel) initialURL.searchParams.set('panel',panel);
}
if (!initialURL.hash) initialURL.hash='/charts';
if (initialURL.href !== location.href) history.replaceState(null, '', initialURL);
const demoNote = '合成演示 · 全部数据由示例生成';
const loadedRuntime = fetch(siteURL('/site-runtime.json')).then(r => r.ok ? r.json() : {}).catch(() => ({}));
const scope = new URLSearchParams(location.search).get('scope') || 'mainline';
const metricNames = {
  cppd: ['训练/总损失', '训练/节点损失', '训练/字符损失', '训练/学习率', 'Demo/词准确率', 'Demo/CER'],
  svtr: ['训练/总损失', '训练/grad_norm', '训练/CTC 损失', '训练/学习率', 'Demo/词准确率', 'Demo/CER'],
  smtr: ['训练/损失', '训练/子串匹配损失', '训练/学习率', 'Demo/Common 准确率', 'Demo/长文本准确率', 'Demo/CER'],
  darktext: ['训练/检测损失', '训练/轮廓损失', '训练/学习率', 'Demo/Precision', 'Demo/Recall', 'Demo/F1'],
  seeread: ['训练/检测损失', '训练/转写损失', '训练/学习率', 'Demo/检测 F1', 'Demo/整链 F1', 'Demo/CER'],
  routing: ['训练/损失', '训练/路由损失', '训练/学习率', 'Demo/调用率', 'Demo/CER', 'Demo/延迟'],
  mm24: ['训练/总损失', '训练/文本损失', '训练/学习率', 'Demo/Precision', 'Demo/Recall', 'Demo/Hmean'],
  'str-kd': ['训练/整词损失', '训练/蒸馏损失', '训练/学习率', 'Demo/词准确率', 'Demo/CER', 'Demo/教师置信度']
}[projectId];
const names = projectId === 'svtr' ? ['基线', '反向课程', 'Tiny 蒸馏', 'SAFM 替换', 'LSK 替换', '历史候选'] :
  ['基线', '方法对照', '候选方法', '历史基线', '历史对照', '历史候选'];
const palette = ['#4276e8', '#ee8a56', '#15aa91', '#9b64d3', '#ce516d', '#6b849c'];
const time = '2026-01-15T00:00:00.000Z';
const project = {id: 1, name: PROJECTS[projectId], description: demoNote, create_time: time, update_time: time,
  pinned_opened: 1, hidden_opened: 0, version: '0.10.3', charts: 1, logdir: '', colors: {light: palette, dark: palette}};
const runs = names.map((name, i) => {
  const milestone = projectId==='svtr' && scope==='replacement' ? [0,3,4].includes(i) : i<3;
  return {id: i+1, experiment_id: i+1, run_id: 'demo-'+(i+1),
    name: `演示 · ${name}`, description: demoNote, sort: i, status: 1, show: Number(milestone),
    light: palette[i], dark: palette[i], pinned_opened: 1, hidden_opened: 0, create_time: time, finish_time: time,
    update_time: time, version: '0.10.3', hub_milestone: milestone, hub_archive: !milestone,
    config: {seed:{value:11+i}, dataset:{value:'合成演示数据'}, split:{value:'Demo'}},
    system: {hardware:{}, conda:{}, python:{}, system:{}, swanlab:{version:'0.10.3'}}};
});
const level = Object.keys(PROJECTS).indexOf(projectId);
const hidden = new Map();
const pinned = new Map();
const namespaceStates = new Map();
function tagData(id, metric) {
  const at = metricNames.indexOf(metric);
  const list = Array.from({length:72}, (_, index) => {
    const progress = index/72;
    const noise = Math.sin(index*2.21+id+at)*.035*Math.exp(-progress*2);
    let value = at<3 ? .17+(1.03-.045*id)*Math.exp(-progress*(3.1+id*.15))+noise+at*.04 :
      53+level*1.5+at*.6+(14+id*.8)*(1-Math.exp(-progress*3))+noise*16;
    if (/学习率/.test(metric)) value=.0002*(.12+.88*(1+Math.cos(progress*Math.PI))/2);
    if (/CER/.test(metric)) value=15+11*Math.exp(-progress*(2.5+id*.15))+noise*8;
    return {index, data:+value.toFixed(7), create_time:time, _last:index===71};
  });
  return {sum:list.length,max:Math.max(...list.map(row=>row.data)),min:Math.min(...list.map(row=>row.data)),list,experiment_id:id};
}
function chartData(run) {
  const sources = run ? [] : runs.map(row => row.name);
  const names = run ? [run] : runs;
  const context = run ? {experiment_id:run,project_id:null} : {experiment_id:null,project_id:project};
  const charts = metricNames.map((name,i)=>{
    const id=(run?.id||0)*100+i+1;
    return {...context,id,name,type:'line',reference:'step', status:pinned.has(id)?1:hidden.has(id)?-1:0,
      sort:i,system:1,multi:!run,config:null,error:{},source:run?[name]:sources,
      source_map:run?{[name]:run.id}:Object.fromEntries(names.map(row=>[row.name,row.id]))};
  });
  const namespaces = [[-1,'pinned'],[1,'default'],[-2,'hidden']].map(([id,name])=>({...context,id,name,
    opened:namespaceStates.get((run?.id||0)+':'+id)??Number(id!==-2),
    charts:charts.filter(chart=>chart.status===({pinned:1,default:0,hidden:-1}[name])).map(chart=>chart.id)})).filter(group=>group.charts.length);
  return {charts,namespaces};
}
function demoReply(path, method, body) {
  const url = new URL(path, 'https://demo.invalid');
  const route = url.pathname;
  const response = data => ({code:0,message:'success',data});
  if (method !== 'get') {
    const chart = route.match(/^\/chart\/(\d+)\/status$/);
    if (chart) {
      const id=Number(chart[1]);pinned.delete(id);hidden.delete(id);
      if (body?.status===1) pinned.set(id,true);
      if (body?.status===-1) hidden.set(id,true);
    }
    if (route.startsWith('/namespace/') && body) namespaceStates.set((body.experiment_id||0)+':'+route.split('/')[2],body.opened);
    const record = route.match(/^\/experiment\/(\d+)$/);
    if (record) {
      const index=runs.findIndex(row=>row.id===Number(record[1]));
      if (index>=0 && method==='delete') runs.splice(index,1);
      else if(index>=0 && body) Object.assign(runs[index],body);
    }
    return response({});
  }
  if (route==='/project') {
    const at=Number(nativePath().match(/^\/experiment\/(\d+)/)?.[1]);
    const all=url.searchParams.has('archive') || scope==='all';
    return response({...project,sum:runs.length,experiments:runs.filter(run=>all||run.hub_milestone||run.id===at)});
  }
  if (route==='/project/charts') return response(chartData());
  if (route==='/project/summaries') return response({summaries:[],tags:metricNames});
  const match=route.match(/^\/experiment\/(\d+)(?:\/(.*))?$/);
  if (match) {
    const row=runs.find(run=>run.id===Number(match[1]));
    if (!row) throw Error('Experiment not found');
    const key=match[2]||'';
    if (!key) return response(row);
    if (key==='chart') return response(chartData(row));
    if (key==='status') return response({status:row.status,finish_time:time,update_time:time,charts:chartData(row)});
    if (key==='summary') return response({summaries:metricNames.map(key=>({key,value:tagData(row.id,key).list.at(-1).data}))});
    if (key==='recent_log') return response({sum:4, logs:[`[Demo] ${row.name}`, 'Dataset: synthetic', 'Metrics generated for preview', 'Run finished']});
    if (key==='requirements') return response({requirements:['swanlab==0.10.3','numpy==2.2.0']});
    if (key.startsWith('tag/')) return response(tagData(row.id,decodeURIComponent(key.slice(4))));
  }
  throw Error('Unavailable SwanLab route');
}
async function researchAPI(path, method='get', body, responseType) {
  const runtime=await loadedRuntime;
  const archive=path==='/project?archive=1';
  if (runtime.backends?.includes(projectId) && method==='get') {
    const input=new URL(path.replace(/^\//,''), siteURL(`/_local/swanlab/${projectId}/api/v1/`));
    input.searchParams.delete('archive');
    const response=await fetch(input);
    if (!response.ok) throw Error(`SwanLab HTTP ${response.status}`);
    if (responseType==='blob') return response.blob();
    const payload=await response.json();
    if (payload.code!==0) throw Error(payload.message);
    if (input.pathname.endsWith('/project')) {
      const current=Number(nativePath().match(/^\/experiment\/(\d+)/)?.[1]);
      const rows=payload.data.experiments.map(row=>({...row,hub_milestone:Boolean(row.show),hub_archive:!row.show&&row.status!==0}));
      payload.data.sum=rows.length;
      payload.data.experiments=archive?rows:rows.filter(row=>!row.hub_archive||row.id===current);
    }
    return payload;
  }
  if (runtime.backends?.includes(projectId)) {
    if (/^\/(chart|namespace)\//.test(path) || path.endsWith('/show')) return {code:0,message:'success',data:{}};
    throw {data:{code:3403,message:'本地 SwanLab 以只读方式接入'}};
  }
  return demoReply(archive?'/project?archive=1':path,method,body);
}
window.researchAdapter=async config=>{
  try {
    const body=typeof config.data==='string' ? JSON.parse(config.data) : config.data;
    const input=new URL(config.url,'https://demo.invalid');
    for (const [key,value] of Object.entries(config.params || {})) input.searchParams.set(key,value);
    const data=await researchAPI(input.pathname+input.search,config.method,body,config.responseType);
    if (config.url==='/project') window.__OCR_HUB__.totalRuns=data.data.sum;
    return {data,status:200,statusText:'OK',headers:{},config};
  } catch (error) {
    if (config.url==='/project') setTimeout(()=>document.dispatchEvent(new Event('hub:project-error')));
    throw error;
  }
};
window.__OCR_HUB__={project:projectId,projects:Object.fromEntries(Object.entries(PROJECTS).map(([id,label])=>[id,{label}]))};
loadedRuntime.then(runtime=>{
  window.__OCR_HUB__.customWorkspace=runtime.workspaces?.includes(projectId);
  const label=runtime.backends?.includes(projectId)?'本地 SwanLab · 只读':'合成演示';
  document.documentElement.dataset.dataSource=label;
});
