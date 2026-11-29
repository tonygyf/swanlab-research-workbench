'use strict';

const definitions = {
  cppd: ['CPPD · 课程学习实验区', ['实验总览','最终结果','训练过程','逐样本诊断'], '词准确率'],
  seeread: ['SeeRead · 历史最佳与论文对比', ['检测与转写','结果明细','逐样本诊断'], '整链 F1'],
  svtr: ['OCR 研究阶段', ['研究总览','固定 Last 对照','历史归档','逐样本诊断'], '字符微平均 F1']
};
const [name,tabs,metric] = definitions[projectId] || definitions.cppd;
const $ = id => document.getElementById(id);
const el = (tag,text,cls) => {const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const groups = ['单路基线','匹配对照','候选配置'];
const variants = ['训练损失','词准确率','字符错误率'];
const samples = [
  {target:'will',base:'wil',variant:'will',kind:'重复字母'},
  {target:'scope',base:'scope',variant:'scooe',kind:'模糊误读'},
  {target:'research',base:'reseaich',variant:'research',kind:'长文本'}
];
const locationQuery = new URLSearchParams(location.search);
let selected=0;
$('title').textContent=name;document.title=name;
function panel(title){const card=el('article');card.append(el('h2',title));return card;}
function action(title,href){const a=el('a',title,'action');a.href=siteURL(href);return a;}
function controls(){
  const row=el('div',null,'source-row');
  row.append(action('原生训练曲线',projectURL(projectId)),action('返回工作区',projectURL(projectId,'workspace')),
    action('演示数据说明','/showcase/content/demo-'+projectId+'.txt'));
  return row;
}
function rows() {
  return groups.map((group,i)=>[group,'Demo Dev',120,`seed ${11+i}`,`${(69.9+i*1.2).toFixed(2)}%`,`${(14.4-i*.4).toFixed(2)}%`]);
}
function table(title){
  const card=panel(title),host=el('div',null,'table-scroll'),t=el('table');
  const names=['方案','划分','样本数','种子',metric,'CER'];
  const heading=t.createTHead().insertRow();
  for(const label of names)heading.append(el('th',label));
  const body=t.createTBody();
  for(const values of rows()) {const r=body.insertRow();for(const value of values)r.append(el('td',value));}
  const csv=action('下载演示 CSV',URL.createObjectURL(new Blob(['\ufeff'+[names,...rows()].map(line=>line.join(',')).join('\n')],{type:'text/csv'})));
  csv.download=projectId+'-demo.csv';host.append(t);card.append(host,csv);return card;
}
function plot(title,i){
  const card=panel(title), ns='http://www.w3.org/2000/svg';
  function svg(tag,attrs){const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);return node;}
  const board=svg('svg',{viewBox:'0 0 330 150',class:'plot',role:'img','aria-label':title+'合成曲线'});
  board.append(svg('path',{d:'M33 13V124H313 M33 70H313 M33 36H313',fill:'none',stroke:'#dbe4ee'}));
  for(const [j,color] of ['#425aef','#28a388'].entries()){
    const points=Array.from({length:26},(_,t)=>`${37+t*10.5},${Math.round(27+i*6+j*5+(i===0?70:-9)*(1-Math.exp(-t/8))+Math.sin(t*1.3+j)*2)}`);
    board.append(svg('polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':2}));
  }
  card.append(board,el('small','合成采样点 · 基线／候选'));return card;
}
function diagnose(){
  const card=panel('逐样本纠错与新增错误');const picker=el('select');picker.setAttribute('aria-label','筛选错例');
  picker.append(new Option('全部合成样本','all'),...samples.map(row=>new Option(row.kind,row.kind)));
  const list=el('div');
  function draw(){
    list.replaceChildren();
    for(const s of samples.filter(row=>picker.value==='all'||row.kind===picker.value)){
      const group=el('div',null,'sample');
      for(const [tag,value] of [['基线',s.base],['候选',s.variant]]){
        const area=el('section');const preview=el('img');preview.alt=`合成裁片 ${s.target}`;
        preview.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="42"><rect width="180" height="42" fill="#d2e1e0"/><text x="12" y="28" fill="#254559" font-family="monospace" font-weight="700" font-size="18">${s.target}</text></svg>`);
        area.append(preview,el('strong',`${s.kind} · ${tag}`),el('p',`标注 ${s.target}`),el(value===s.target?'span':'mark',value));group.append(area);
      }
      list.append(group);
    }
  }
  picker.onchange=draw;card.append(picker,list);draw();return card;
}
function render(index){
  selected=index;
  for(const [i,button] of [...$('tabs').children].entries())button.setAttribute('aria-selected',String(i===index));
  const host=$('report');host.replaceChildren();
  if(index===tabs.length-1) host.append(diagnose());
  else if(tabs[index]==='训练过程'||(projectId==='seeread'&&index===0)){
    const grid=el('div',null,'grid');
    const titles=projectId==='seeread'?['See · 检测 P/R/F1','See · 对比差值','Read · 转写 CER','Read · 整词准确率']:variants;
    titles.forEach((title,i)=>grid.append(plot(title,i)));host.append(grid);
  }else if(index===0){
    const intro=panel(projectId==='svtr'?'蒸馏收益来自哪里？':'这组实验在改什么？');
    intro.append(el('p',projectId==='svtr'?'对比清晰教师、辅助课程与低清学生在同口径演示集上的训练过程。':'对比并行解码下的随机课程、等条件训练与候选方案。'),controls());
    host.append(intro,table('最终结果 · 合成种子示例'));
  }else host.append(table(tabs[index]));
  host.append(controls());
}
$('tabs').setAttribute('role','tablist');
for(const [index,label] of tabs.entries()){
  const button=el('button',label);button.type='button';button.setAttribute('role','tab');
  button.onclick=()=>{render(index);history.replaceState(null,'','#section-'+index);};$('tabs').append(button);
}
const hash=Number(location.hash.match(/^#section-(\d+)$/)?.[1]);
render(Number.isInteger(hash)&&hash<tabs.length?hash:locationQuery.get('view')==='archive'?Math.max(0,tabs.indexOf('历史归档')):selected);
