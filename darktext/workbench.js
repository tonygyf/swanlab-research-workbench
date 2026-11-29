'use strict';
const $ = id => document.getElementById(id);
const nodes = selector => [...document.querySelectorAll(selector)];
const methods = {base:'原结构基线',fusion:'四路概率图融合',backbone:'换骨干对照'};
function el(tag, text, cls) {const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;}
function favorite(view){
  for(const id of ['results','walk','methods'])$(id).hidden=id!==view;
  for(const tab of nodes('[data-view]'))tab.setAttribute('aria-pressed',String(tab.dataset.view===view));
  if(view==='methods'&&!$('method-diagram').getAttribute('src'))$('method-diagram').src='../diagrams/modules.html?project=darktext';
}
for(const button of nodes('[data-method]'))button.onclick=()=>{
  $('method-diagram').src='../diagrams/modules.html?project=darktext&method='+encodeURIComponent(methods[button.dataset.method]);
  favorite('methods');
};
for(const tab of nodes('[data-view]'))tab.onclick=()=>favorite(tab.dataset.view);
const view=new URLSearchParams(location.search).get('view');
favorite(['methods','walk'].includes(view)?view:'results');
const sections = {snapshot:['单模型基线','概率图融合','轮廓优化'],dev:['默认后处理','TTA','局部 Zoom'],test:['默认尺寸','多尺度','轮廓重建'],replay:['VGG16 · Demo','ResNet50 · Demo'],backbone:['VGG16','ResNet50','ConvNeXt V2'],fusion:['单图','四路均值','融合后重建'],history:['早期基线','晚期基线','融合检查点']};
function table(host, group, at){
  const t=el('table');const head=t.createTHead().insertRow();
  for(const label of ['方法','Precision','Recall','Hmean','划分'])head.append(el('th',label));
  for(const [i,label] of sections[group].entries()){
    const p=76.1+i*1.9+at*.37,r=72.4+i*2.1+at*.28;
    const row=t.createTBody().insertRow();
    for(const value of [label,p.toFixed(2)+'%',r.toFixed(2)+'%',(2*p*r/(p+r)).toFixed(2)+'%',/dev|replay/.test(group)?'Demo Dev':'Demo Test'])row.append(el('td',value));
  }
  host.replaceChildren(t);
}
nodes('[data-table]').forEach((host,i)=>table(host,host.dataset.table,i));
$('score-best').textContent='80.10%';
for(const [label,score] of [['单权重基线','74.20%'],['Demo Dev 最佳','77.90%'],['历史训练回放','75.10%']]){
  const d=el('div',null,'summary-tile');d.append(el('span',label),el('strong',score),el('small','合成样本'));$('score-side').append(d);
}
fetch('../showcase/content/activity-darktext.json').then(response=>response.json()).then(data=>{
  for(const phase of data.phases)$('experiment-focus').append(el('p',`${phase.title} · ${phase.subphase}`));
});
const samples=['NIGHT STUDY','LOW LIGHT','WINDOW TEXT'];
const stages=[['输入','读取合成低照度样本。'],['多尺度特征','提取不同分辨率的响应。'],['FPN 融合','把对齐后的特征逐级合并。'],['TR / TCL','文本区域与中心线分开预测。'],['轮廓输出','根据像素响应连接成文字多边形。']];
let at=0, sample=0, timer;
function draw(){
  const [title,description]=stages[at];
  $('stage-title').textContent=title;$('stage-description').textContent=description;
  $('image-caption').textContent=`合成图 ${sample+1} · ${title}`;
  const rect=at>=3?'<rect x="42" y="51" width="274" height="53" rx="9" fill="none" stroke="#63e8ba" stroke-width="3"/>':'';
  const grid=at===1||at===2?Array.from({length:15},(_,i)=>`<rect x="${20+i%5*65}" y="${14+Math.floor(i/5)*36}" width="62" height="33" fill="hsl(189 61% ${18+(i*7)%39}%)" opacity=".72"/>`).join(''):'';
  $('stage-image').src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 160"><rect width="360" height="160" fill="#10243a"/>${grid}<text x="180" y="82" fill="#a8c1cd" font-family="system-ui" font-size="24" font-weight="700" text-anchor="middle">${samples[sample]}</text>${rect}</svg>`);
  nodes('#stages button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===at)));
  nodes('#samples button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===sample)));
  $('components').replaceChildren(el('span',title),el('span',description));
}
function options(id, values, action){values.forEach((name,i)=>{const button=el('button',name);button.type='button';button.onclick=()=>{action(i);draw();};$(id).append(button);});}
options('samples',samples.map((_,i)=>`样本 ${i+1}`),i=>{sample=i;});
options('stages',stages.map(([title])=>title),i=>{at=i;});draw();
$('explode').onclick=()=>{$('components').hidden=!$('components').hidden;$('explode').setAttribute('aria-expanded',String(!$('components').hidden));};
$('play').onclick=()=>{
  if(timer){clearInterval(timer);timer=null;}else{timer=setInterval(()=>{at=(at+1)%stages.length;draw();},800);}
  $('play').textContent=timer?'暂停播放':'播放链路';
};
