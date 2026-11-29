/* View-only adapter. Existing data, source markup, chain code and event handlers are retained. */
(()=>{
'use strict';
const script=document.currentScript;
const project=projectId,kind=script?.dataset.kind;
const configs={
 cppd:['CPPD','Curriculum Learning','<path d="M4 6h6v5H4zM14 6h6v5h-6zM9 15h6v5H9zM7 11v2h10v-2M12 13v2"/>'],
 svtr:['SVTRv2','Structure & Distillation','<path d="M3 7h7v5H3zM14 7h7v5h-7zM8 16h8v4H8zM6.5 12v2h11v-2M12 14v2"/>'],
 smtr:['SMTR','Scene Text Recognition','<path d="M3 5h18v14H3zM6 9h7M6 12h12M10 15h8M4 3v2M20 19v2"/>'],
 seeread:['SeeRead','Detection & Recognition','<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>'],
 darktext:['DarkText','LATeD Research','<path d="m12 3 9 9-9 9-9-9 9-9z"/><circle cx="12" cy="12" r="3"/>'],
 routing:['Routing OCR','Degradation-aware Routing','<path d="M3 12h6m6-6h6m-6 12h6M9 12l6-6m-6 6 6 6"/><circle cx="9" cy="12" r="2"/>'],
 mm24:['MM24','Multimodal Experiments','<rect x="3" y="4" width="8" height="7" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="7" y="14" width="10" height="6" rx="2"/><path d="M7 11v1h10v-1M12 12v2"/>'],
 'str-kd':['str-kd','Cross-resolution KD','<rect x="3" y="4" width="9" height="9" rx="2"/><rect x="15" y="14" width="6" height="6" rx="1.5"/><path d="m9 15 4 4m0-4v4H9"/>']
};
if(!configs[project]||!kind)return;
document.documentElement.dataset.studioProject=project;document.documentElement.dataset.studioKind=kind;
const [name,subtitle,icon]=configs[project];
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
function brand(){const e=make('div','studio-brand');const mark=make('span','studio-brand-mark');mark.setAttribute('aria-hidden','true');mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg>';const copy=make('span','studio-brand-copy');copy.append(make('strong','',name),make('small','',subtitle));e.append(mark,copy);return e;}
function homeLink(){
 const link=make('a','studio-shell-label','SwanLab');link.href=siteURL('/');link.target='_top';
 link.setAttribute('aria-label','返回 SwanLab 首页');link.title='返回首页';
 const icon=make('img','swan-icon');icon.src=siteURL('/showcase/assets/swanlab-blue.svg');icon.alt='';link.prepend(icon);
 return link;
}
function refreshCharts(){requestAnimationFrame(()=>requestAnimationFrame(()=>{window.dispatchEvent(new Event('resize'));if(window.echarts?.getInstanceByDom)for(const node of document.querySelectorAll('[_echarts_instance_]'))if(node.getBoundingClientRect().width>0&&node.getBoundingClientRect().height>0)window.echarts.getInstanceByDom(node)?.resize();}));}
function tabs(groups,{before,nav,sticky=true,initial,scroll=true,onSelect}={}){
 const valid=groups.filter(g=>g.nodes.length);
 if(valid.length<2)return null;
 const bar=make('div','studio-tabs'+(sticky?' studio-sticky':' studio-subtabs'));bar.setAttribute('role','tablist');bar.setAttribute('aria-label',sticky?'实验内容分页':'详细内容分页');
 let current=initial&&valid.some(g=>g.id===initial)?initial:valid[0].id;
 const buttons=[];
 function select(id,move=false){
  if(!valid.some(g=>g.id===id))return;
  current=id;
  for(const [i,g] of valid.entries()){const active=g.id===id;buttons[i].setAttribute('aria-selected',String(active));buttons[i].tabIndex=active?0:-1;for(const node of g.nodes)node.dataset.studioOff=active?'0':'1';}
  onSelect?.(id);
  if(move&&scroll){window.scrollTo(0,0);bar.scrollIntoView({block:'nearest',inline:'nearest'});}
  refreshCharts();
 }
 for(const g of valid){const button=make('button','',g.label);button.type='button';button.setAttribute('role','tab');button.dataset.studioTab=g.id;button.addEventListener('click',()=>select(g.id,true));buttons.push(button);bar.append(button);}
 bar.addEventListener('keydown',e=>{const at=buttons.indexOf(document.activeElement);if(at<0)return;let next;if(e.key==='ArrowRight')next=(at+1)%buttons.length;else if(e.key==='ArrowLeft')next=(at+buttons.length-1)%buttons.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=buttons.length-1;else return;e.preventDefault();buttons[next].focus();select(valid[next].id);});
 if(nav)nav.replaceWith(bar);else before?.before(bar);
 select(current);
 return {select,bar,get current(){return current;}};
}
const qs=(sel,root=document)=>root.querySelector(sel);
const all=(sel,root=document)=>[...root.querySelectorAll(sel)];
function group(id,label,nodes){return {id,label,nodes:nodes.filter(Boolean)};}
if(kind==='native'){
 // Existing toolbar owns routing, mode, iframe and resize; only add presentation controls.
 // Same-origin presentation bridge. Original iframe controls stay mounted and own all events.
 let dockFrame=null,dockDoc=null,docked=[],dockRow=null,dockGroups=[];
 let dockObserver=null,panelObserver=null,observedPanel=null,dockSyncQueued=false;
 const observedFrames=new WeakSet();
 function scheduleDockSync(){
  if(dockSyncQueued)return;
  dockSyncQueued=true;
  requestAnimationFrame(()=>{dockSyncQueued=false;syncDock();});
 }
 function observeDockDocument(doc){
  dockObserver?.disconnect();
  dockObserver=null;
  if(!doc?.documentElement)return;
  dockObserver=new MutationObserver(scheduleDockSync);
  dockObserver.observe(doc.documentElement,{childList:true,subtree:true,attributes:true,
   attributeFilter:['aria-selected','aria-pressed','disabled','hidden']});
 }
 function observeDockPanel(panel){
  if(panel===observedPanel)return;
  panelObserver?.disconnect();panelObserver=null;observedPanel=panel;
  if(!panel)return;
  panelObserver=new MutationObserver(scheduleDockSync);
  panelObserver.observe(panel,{attributes:true,attributeFilter:['style'],childList:true});
 }
 function clearDock(){
  for(const e of docked)e.removeAttribute('data-studio-docked');
  for(const doc of [dockDoc,dockFrame?.contentDocument]){
   try{for(const e of doc?.querySelectorAll('[data-studio-docked]')||[])e.removeAttribute('data-studio-docked');}catch{}
  }
  docked=[];dockGroups=[];dockRow?.remove();dockRow=null;
 }
 function visibleParent(e){
  for(let p=e.parentElement;p;p=p.parentElement){
   if(p.hidden||p.dataset.studioOff==='1'||(p.dataset.studioDocked!=='1'&&p.ownerDocument.defaultView.getComputedStyle(p).display==='none'))return false;
  }
  return true;
 }
 function syncDock(){
  // Navigation belongs to the embedded page. Never clone it into SwanLab's global header.
  clearDock();
  dockObserver?.disconnect();dockObserver=null;
  panelObserver?.disconnect();panelObserver=null;observedPanel=null;
 }
 window.addEventListener('resize',scheduleDockSync,{passive:true});
 const slotStates=new WeakMap();
 function paginate(slot){
  const charts=all(':scope > section.chart-container',slot);
  let state=slotStates.get(slot);
  if(!state){
   const bar=make('div','studio-chart-pager');
   bar.setAttribute('role','navigation');bar.setAttribute('aria-label','原生图表分页');
   const caption=make('span','studio-page-caption');
   caption.setAttribute('aria-live','polite');
   const prev=make('button','','‹ 上一页'),next=make('button','','下一页 ›');
   prev.type=next.type='button';
   const size=make('select');size.setAttribute('aria-label','每页图表数量');
   for(const [n,t] of [[12,'12 张 / 页'],[24,'24 张 / 页'],[48,'48 张 / 页']]){const o=make('option','',t);o.value=String(n);size.append(o);}
   const jump=make('select');jump.setAttribute('aria-label','跳转图表页');
   bar.append(caption,size,prev,jump,next);
   state={bar,caption,prev,next,jump,size,page:0,limit:12,charts:[],pageCount:0};
   slotStates.set(slot,state);
   prev.onclick=()=>{state.page=Math.max(0,state.page-1);draw(true);};
   next.onclick=()=>{state.page=Math.min(state.pageCount-1,state.page+1);draw(true);};
   jump.onchange=()=>{state.page=Number(jump.value);draw(true);};
   size.onchange=()=>{state.limit=Number(size.value);state.page=0;draw(true);};
   function draw(move=false){
    const count=state.charts.length,limit=state.limit||Math.max(1,count);
    const pages=Math.max(1,Math.ceil(count/limit)),first=Math.min(Math.max(0,state.page),pages-1)*limit,last=Math.min(first+limit,count);
    state.page=Math.floor(first/limit);
    if(state.pageCount!==pages){state.pageCount=pages;const f=document.createDocumentFragment();for(let i=0;i<pages;i++){const o=make('option','','第 '+(i+1)+' / '+pages+' 页');o.value=String(i);f.append(o);}jump.replaceChildren(f);}
    jump.value=String(state.page);prev.disabled=state.page===0;next.disabled=state.page>=pages-1;
    const summary=count?'图表 '+(first+1)+'–'+last+' / '+count:'暂无图表';
    if(caption.textContent!==summary)caption.textContent=summary;
    state.charts.forEach((chart,i)=>{const off=i<first||i>=last?'1':'0';if(chart.dataset.studioChartOff!==off)chart.dataset.studioChartOff=off;});
    bar.hidden=count===0;
    if(move){bar.scrollIntoView({block:'nearest'});refreshCharts();}
   }
   state.draw=draw;
  }
  if(state.bar.parentElement!==slot.parentElement)slot.before(state.bar);
  if(charts.length!==state.charts.length||charts.some((c,i)=>c!==state.charts[i])){state.charts=charts;state.draw();}
 }

 function ensureLivePanel(){
  const host=qs('.sidebar-content .experiments-container');
  const sticky=host?.firstElementChild;
  if(!host||!sticky)return null;
  let panel=qs('#swan-live-experiments');
  if(!panel){
   panel=make('section','swan-live-panel');
   panel.id='swan-live-experiments';
   panel.setAttribute('aria-label','运行中实验');
   panel.append(make('div','swan-live-loading','正在同步运行状态…'));
   if(project==='smtr')queueMicrotask(refreshLivePanel);
  }
  if(panel.parentElement!==host||panel.previousElementSibling!==sticky)host.insertBefore(panel,sticky.nextSibling);
  return panel;
 }
 function liveDuration(value){
  if(value==null||!Number.isFinite(Number(value)))return '估算中';
  const minutes=Math.max(0,Math.ceil(Number(value)/60));
  if(minutes<1)return '不足 1 分钟';
  const hours=Math.floor(minutes/60),rest=minutes%60;
  return hours?hours+' 小时'+(rest?' '+rest+' 分':''):minutes+' 分钟';
 }
 function liveClock(value){
  if(!Number.isFinite(Number(value))||Number(value)<=0)return '时间待估算';
  return new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(Number(value)*1000));
 }
 function liveStatus(value){
  return ({running:'运行中',stalled:'疑似停滞',queued:'排队中',done:'已完成',failed:'异常失败',interrupted:'中断（原因未知）',killed:'信号终止',stopped:'已停止',oom:'显存不足',blocked:'前序阻塞',retrying:'重试中'})[value]||'未知';
 }
 function openLiveExperimentFocus(){
  if(project!=='darktext'&&project!=='smtr'){qs('#swan-hub-original')?.click();return;}
  const overview=qs('#swan-hub-overview');
  if(!overview)return;
  overview.click();
  requestAnimationFrame(()=>{
   const frame=qs('#swan-hub-panel iframe');
   if(project==='smtr'){
    const go=()=>{if(!frame?.contentDocument?.querySelector('#activity-heading'))return false;frame.contentWindow.postMessage({type:"smtr.open-progress"},location.origin);return true;};
    if(!go())frame?.addEventListener('load',go,{once:true});
    return;
   }
   if(frame){const go=()=>{const target=frame.contentDocument?.querySelector('#experiment-focus-heading');if(!target)return false;target.scrollIntoView();return true;};if(!go())frame.addEventListener('load',go,{once:true});}
  });
 }
 function liveTaskButton(phase,compact=false){
  const row=make('button',compact?'swan-live-queue-item':'swan-live-task');
  row.type='button';row.addEventListener('click',openLiveExperimentFocus);
  const top=make('div','swan-live-task-top');
  const dot=make('span','swan-live-dot swan-live-dot--'+(phase.status||'queued'));
  dot.setAttribute('aria-hidden','true');
  const title=make('span','swan-live-task-title',phase.title||phase.id||'未命名任务');
  const status=make('span','swan-live-task-status swan-live-task-status--'+(phase.status||'queued'),liveStatus(phase.status));
  top.append(dot,title,status);row.append(top);
  const done=Number(phase.completed)||0,total=Number(phase.total)||0;
  if(project==='smtr'&&!total){
   if(phase.subphase)row.append(make('div','swan-live-task-meta',phase.subphase));
   if(phase.timing)row.append(make('div','swan-live-task-eta',phase.timing));
   return row;
  }
  if(!total && project!=='darktext'){
   row.append(make('div','swan-live-task-meta',phase.subphase||'运行中'));
   row.setAttribute('aria-label',(phase.title||phase.id)+'，'+liveStatus(phase.status));
   return row;
  }
  const pct=Math.max(0,Math.min(100,Number(phase.progress)||0));
  const progress=make('div','swan-live-progress');
  const label=make('div','swan-live-progress-label');
  label.append(make('span','',phase.subphase?phase.subphase+' · '+done+'/'+total+' '+(phase.unit||''):done+'/'+total+' '+(phase.unit||'步')),
               make('strong','',Math.round(pct*100)+'%'));
  const track=make('div','swan-live-track');const fill=make('span','');fill.style.width=(pct*100)+'%';track.append(fill);
  progress.append(label,track);row.append(progress);
  if(!compact){
   const meta=make('div','swan-live-task-meta');
   const worker=phase.workers?phase.workers+' Worker':'';
   const hardware='GPU '+(phase.gpu??'—')+(worker?' · '+worker:'');
   meta.append(make('span','',phase.status==='done'?'终态已确认':hardware),make('span','',['done','failed','killed','stopped','oom','interrupted','blocked','retrying','stalled'].includes(phase.status)?liveStatus(phase.status):'剩余 '+liveDuration(phase.remaining_seconds)));
   row.append(meta);
   const terminal=['done','failed','interrupted','killed','stopped','oom'].includes(phase.status);const eta=make('div','swan-live-task-eta',terminal?liveStatus(phase.status)+(phase.finished_at?' · '+liveClock(phase.finished_at):''):phase.status==='blocked'?'等待前序恢复':phase.status==='stalled'||phase.status==='retrying'?'暂停估算':'预计完成 '+liveClock(phase.eta_at));
   if(phase.confidence==='low')eta.title='低置信度估算；启动后会根据实测速度重新校准';
   else if(phase.confidence==='medium')eta.title='中等置信度估算';
   else eta.title='根据近期实测耗时估算';
   row.append(eta);
  }else{
   row.append(make('span','swan-live-queue-eta',phase.status==='done'?(phase.finished_at?liveClock(phase.finished_at):'已完成'):phase.status==='blocked'?'阻塞':liveClock(phase.eta_at)));
  }
  row.setAttribute('aria-label',(phase.title||phase.id)+'，'+liveStatus(phase.status));
  return row;
 }
 function renderLivePanel(payload){
  const panel=ensureLivePanel();if(!panel)return;
  const ensemble=payload?.ensemble_v2;
  const phases=Array.isArray(payload?.phases)?payload.phases:Array.isArray(ensemble?.phases)?ensemble.phases:[];
  const pipeline=ensemble?.pipeline||{};
  const running=phases.filter(x=>x.status==='running'||x.status==='stalled');
  const queued=phases.filter(x=>x.status==='queued');
  const attention=phases.filter(x=>['failed','interrupted','killed','stopped','oom','blocked','retrying'].includes(x.status));
  const finished=phases.filter(x=>x.status==='done');
  const current=(pipeline.active_phase&&phases.find(x=>x.id===pipeline.active_phase))||running[0]||queued[0]||attention[0];
  const head=make('div','swan-live-header');
  const heading=make('div','swan-live-heading');
  heading.append(make('span','swan-live-kicker','LIVE STATUS'),make('strong','','运行任务'));
  const countText=running.length?running.length+' 运行'+(queued.length?' · '+queued.length+' 排队':''):
   queued.length?queued.length+' 排队':attention.length?attention.length+' 需检查':'空闲';
  const count=make('span','swan-live-count',countText);
  head.append(heading,count);
  const content=make('div','swan-live-content');
  if(current)content.append(liveTaskButton(current));
  else content.append(make('div','swan-live-empty',project!=='darktext'?'未发现运行中的容器计算任务':phases.length?'当前没有待运行任务':'暂无运行任务数据'));
  if(attention.length){
   const warning=make('div','swan-live-warning',attention.length+' 个阶段需要检查');
   warning.title=attention.map(x=>(x.title||x.id)+'：'+liveStatus(x.status)).join('；');
   warning.addEventListener('click',openLiveExperimentFocus);content.append(warning);
  }
  for(const phase of [...running,...attention].filter(x=>x!==current&&x.status!=='blocked'))content.append(liveTaskButton(phase));
  const rest=[...queued,...attention.filter(x=>x.status==='blocked')].filter(x=>x!==current);
  if(rest.length){
   const details=make('details','swan-live-queue');
   details.append(make('summary','', '后续 '+rest.length+' 个阶段'));
   const list=make('div','swan-live-queue-list');
   for(const phase of (project==='smtr'?rest.slice(0,8):rest))list.append(liveTaskButton(phase,true));
   if(project==='smtr'&&rest.length>8){
    const allJobs=make('button','swan-live-queue-item','查看全部 '+rest.length+' 个排队任务 →');
    allJobs.type='button';allJobs.onclick=openLiveExperimentFocus;list.append(allJobs);
   }
   details.append(list);content.append(details);
  }

  if(finished.length){const details=make('details','swan-live-queue swan-live-finished');details.append(make('summary','','已完成 '+finished.length+' 个阶段'));const list=make('div','swan-live-queue-list');for(const phase of finished)list.append(liveTaskButton(phase,true));details.append(list);content.append(details);}
  if(pipeline.eta_at&&pipeline.status!=='done'){
   content.append(make('div','swan-live-pipeline-eta',(project==='smtr'?'确认训练预计完成 · ':'整条队列预计完成 · ')+liveClock(pipeline.eta_at)));
  }
  const expanded=new Map(all('details',panel).map(x=>[x.className,x.open]));panel.replaceChildren(head,content);all('details',panel).forEach(x=>{x.open=expanded.get(x.className)??(project==='smtr'&&x.className==='swan-live-queue');});panel.removeAttribute('data-stale');
 }
 let liveRefreshBusy=false,liveRefreshTimer=null;
 async function refreshLivePanel(){
  if(document.visibilityState==='hidden'||liveRefreshBusy)return;
  if(!ensureLivePanel())return;
  liveRefreshBusy=true;
  try{
   const endpoint=siteURL('/showcase/content/activity-'+project+'.json');
   const response=await fetch(endpoint,{cache:'no-store',headers:{Accept:'application/json'}});
   if(!response.ok)throw new Error('HTTP '+response.status);
   const data=await response.json();
   renderLivePanel(data);
  }catch(error){
   const panel=ensureLivePanel();
   if(panel){panel.dataset.stale='1';if(!panel.querySelector('.swan-live-content'))panel.replaceChildren(make('div','swan-live-loading','运行状态暂不可用'));}
  }finally{liveRefreshBusy=false;}
 }

 // Curated native records: keep original links and visibility controls; archive is reversible.
 let archiveOpen=project==='svtr'&&new URLSearchParams(location.search).get('scope')==='all';
 let archiveBusy=false, archiveError=false;
 const projectStore=()=>qs('#app')?.__vue_app__?.config.globalProperties.$pinia?._s.get('project');
 const totalRecords=store=>window.__OCR_HUB__?.totalRuns??store.experiments.length;
 async function toggleArchive(){
  const store=projectStore();if(!store||archiveBusy)return;
  if(archiveOpen||store.experiments.length>=totalRecords(store)){archiveOpen=!archiveOpen;curateNative();return;}
  archiveBusy=true;archiveError=false;curateNative();
  try{
   const {data}=await researchAPI('/project?archive=1');
   const selected=new Map(store.experiments.map(row=>[row.id,row.show]));
   for(const row of data.experiments)row.show=selected.get(row.id)??0;
   archiveOpen=true;store.setProject(data);
  }catch{archiveError=true;}
  finally{archiveBusy=false;curateNative();}
 }
 function nativeStatus(rec){
  if(!rec)return '记录';
  const n=rec.original_name||rec.name||'',v=String(rec.config?.training_status?.value||'');
  if(/评测失败|评估失败|failed|error/i.test(n+' '+v))return '异常失败';
  if(/已停止|手动停止|stopped/i.test(n+' '+v))return '已停止';
  if(/中断|未跑完|interrupted/i.test(n+' '+v))return '已中断';
  if(/训练完成/.test(n))return '训练完成';
  if(rec.status===0)return '未确认终态';
  if(rec.status===-1)return '异常结束';
  if(rec.status===1)return /import|回填|导入/i.test(rec.description||'')?'已归档':'已完成';
  return '状态未知';
 }
 function curateNative(){
  const host=qs('.sidebar-content .experiments-container');if(!host)return;
  const rows=all('a.experiment-link',host),store=projectStore();if(!store?.experiments)return;
  const records=new Map(store.experiments.map(row=>[row.id,row]));
  const keys=store.experiments.filter(row=>row.hub_milestone).length;
  const active=store.experiments.filter(row=>row.status===0&&!row.hub_milestone).length;
  const total=totalRecords(store),archived=Math.max(0,total-keys-active);
  const search=host.querySelector('input');
  let controls=host.querySelector('#studio-history-controls');
  if(!controls){
   controls=make('div','studio-history-controls');controls.id='studio-history-controls';
   const label=make('span','studio-history-label','关键里程碑');
   const toggle=make('button','studio-history-toggle');toggle.type='button';toggle.onclick=toggleArchive;
   controls.append(label,toggle);
   if(rows[0])rows[0].before(controls);else host.append(controls);
   search?.addEventListener('input',()=>requestAnimationFrame(curateNative));
  }
  if(rows[0]&&controls.nextElementSibling!==rows[0])rows[0].before(controls);
  for(const row of rows){
   const id=Number(row.getAttribute('href')?.match(/\/experiment\/(\d+)/)?.[1]);
   const rec=records.get(id);
   const selected=row.getAttribute('aria-current')==='page'||nativePath()===row.getAttribute('href')?.replace(/^#/, '');
   const hide=rec?.hub_archive&&!selected&&!archiveOpen;
   if(row.dataset.studioArchiveOff!==String(+hide))row.dataset.studioArchiveOff=String(+hide);
   const eye=row.querySelector('.show-button');
   if(eye&&rec){eye.setAttribute('aria-label',(rec.show?'从图表移除 ':'加入图表 ')+rec.name);eye.setAttribute('aria-pressed',String(Boolean(rec.show)));}
   if(!row.querySelector('.studio-record-meta')){
    const sub=make('span','studio-record-meta');row.append(sub);
   }
   const sub=row.querySelector('.studio-record-meta'),status=nativeStatus(rec);
   const end=rec?.finish_time?new Date(rec.finish_time):null;
   const time=end&&!isNaN(end)?new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(end):'';
   const text=status+(time?' · '+(status==='已归档'?'导入 ':'')+time:'');
   if(sub.textContent!==text)sub.textContent=text;
   row.dataset.studioRecordStatus=status;
  }
  const button=controls.querySelector('button'),label=controls.querySelector('.studio-history-label');
  const title=(archiveOpen?'全部实验':'关键里程碑')+' · '+(archiveOpen?total:keys);
  if(label.textContent!==title)label.textContent=title;
  const btnText=archiveBusy?'正在加载…':archiveError?'重试加载归档':archiveOpen?'收起归档':'归档 '+archived;
  if(button.textContent!==btnText)button.textContent=btnText;
  button.disabled=archiveBusy||!archived;
  button.setAttribute('aria-expanded',String(archiveOpen));
 }
 let sidebarToggle=null,sidebarToggleObserver=null;
 function bindSidebarToggle(){
  const toggle=qs('.close-button');if(!toggle)return;
  const update=()=>{
   const open=toggle.classList.contains('close-button-sidebar-open');
   const label=open?'收起侧栏':'展开侧栏';
   toggle.setAttribute('aria-expanded',String(open));
   toggle.setAttribute('aria-label',label);
   toggle.title=label;
   const state=String(open);
   if(toggle.dataset.studioIconState!==state){
    const arrow=open?'M15 9l-3 3 3 3':'M12 9l3 3-3 3';
    toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M9 4v16"/><path d="'+arrow+'"/></svg>';
    toggle.dataset.studioIconState=state;
   }
   const side=qs('.sidebar-container');if(side){
    if(!side.id)side.id='studio-native-sidebar';
    toggle.setAttribute('aria-controls',side.id);
   }
  };
  if(toggle!==sidebarToggle){
   sidebarToggleObserver?.disconnect();sidebarToggle=toggle;
   sidebarToggleObserver=new MutationObserver(update);
   sidebarToggleObserver.observe(toggle,{attributes:true,attributeFilter:['class']});
  }
  update();
 }
 function mountShell(toolbar){
  const header=qs('header > div.bg-dimmest'),logo=header?.querySelector(':scope > [data-studio-logo]')||header?.querySelector('.swan-icon')?.parentElement;
  if(!toolbar||!header||!logo)return;
  header.parentElement.dataset.studioShell='1';
  let label=header.querySelector(':scope > .studio-shell-label');
  if(!label){
   label=homeLink();
   header.append(label);
  }
  for(const node of header.children)if(node!==toolbar&&node!==label)node.dataset.studioHeaderOff='1';
  logo.dataset.studioLogo='1';
  if(toolbar.parentElement!==header){header.insertBefore(toolbar,label);window.dispatchEvent(new Event('resize'));}
  const overview=qs('#swan-hub-overview');
  overview?.setAttribute('aria-label','结果总览');
  if(project==='smtr'&&overview&&overview.textContent!=='结果总览')overview.textContent='结果总览';
  qs('#swan-hub-original')?.setAttribute('aria-label','原生训练曲线');
  bindSidebarToggle();
  const panel=qs('#swan-hub-panel');if(panel&&panel.style.top!=='0px')panel.style.top='0px';
  return true;
 }

 function restoreNativeNavigation(){
  const shell=qs('.sidebar-content');
  if(!shell)return;
  for(const [route, glyph] of [['/','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9h16M10 9v11"/>'],
     ['/charts','<path d="M4 5v14h16M7 14l4-4 3 2 5-6"/>']]){
    const link=all('a',shell).find(a=>a.dataset.hubPanel ? a.dataset.hubPanel===(route==='/'?'workspace':'original') : new URL(a.href,location.href).hash.slice(1)===route);
    if(!link||link.dataset.studioNavIcon)continue;
    link.dataset.studioNavIcon='1';
    if(!link.querySelector('svg')){
      const icon=make('span','studio-workspace-icon');
      icon.setAttribute('aria-hidden','true');
      icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">'+glyph+'</svg>';
      link.prepend(icon);
    }
  }
 }
 let chartState='loading', seriesState=null;
 function showChartState(){
  const host=qs('.main-content');if(!host)return;
  const empty=all('p',host).find(node=>node.textContent==='Empty Charts');
  if(empty)empty.hidden=true;
  const plot=qs('.charts-slot .chart-container canvas',host);
  const noSamples=seriesState?.finished&&!seriesState.pending&&!seriesState.samples;
  const state=chartState==='error'||noSamples&&seriesState.failed?'error':empty||noSamples?'empty':'loading';
  const show=nativePath()==='/charts'&&(state!=='loading'||chartState!=='ready'||!plot||!seriesState?.samples);
  host.classList.toggle('hub-chart-loading',show);
  let status=host.querySelector('#hub-chart-state');
  if(!show){status?.remove();return;}
  if(!status){status=make('section','hub-chart-state');status.id='hub-chart-state';status.setAttribute('role','status');host.append(status);}
  if(status.dataset.state===state)return;
  status.dataset.state=state;
  status.replaceChildren(make('strong','',{
   loading:'正在加载训练曲线…',error:'图表加载失败，请重试。',empty:'当前选中的实验暂无可绘制的曲线。'
  }[state]));
  if(state==='loading')return;
  const action=make('button','',state==='empty'?'打开工作区':'重新加载');action.type='button';
  action.onclick=()=>state==='empty'?qs('#swan-hub-overview')?.click():location.reload();status.append(action);
 }
 document.addEventListener('hub:charts-ready',()=>{chartState='ready';seriesState=null;requestAnimationFrame(showChartState);});
 document.addEventListener('hub:charts-error',()=>{chartState='error';showChartState();});
 document.addEventListener('hub:series',event=>{seriesState=event.detail;schedule();});
 document.addEventListener('hub:project-error',()=>{
  const status=qs('#hub-boot [role="status"]');if(!status)return;
  const action=make('a','','重新加载');action.href=location.href;
  status.replaceChildren(make('strong','','项目加载失败。'),action);
 });
 function apply(){
  const toolbar=qs('#swan-hub-toolbar');
  if(toolbar&&!toolbar.querySelector('.studio-brand')){const title=toolbar.querySelector(':scope > strong');if(title){const b=brand();b.title='SwanLab 实验中心 · '+name;title.replaceWith(b);}}
  const mounted=mountShell(toolbar);
  restoreNativeNavigation();
  syncDock();
  ensureLivePanel();
  curateNative();
  for(const slot of all('.main-content .charts-slot'))paginate(slot);
  if(mounted){showChartState();qs('#hub-boot')?.remove();}
 }
 let queued=false;
 function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;apply();});}}
 const observer=new MutationObserver(schedule);
 observer.observe(document.documentElement,{childList:true,subtree:true});apply();
 {
  if(typeof requestIdleCallback==='function')requestIdleCallback(refreshLivePanel,{timeout:3000});
  else setTimeout(refreshLivePanel,400);
  liveRefreshTimer=window.setInterval(refreshLivePanel,10000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshLivePanel();});
 }
 return;
}
})();
