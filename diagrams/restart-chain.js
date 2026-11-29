'use strict';
const $ = id => document.getElementById(id);
const svgtr = ['Du 等 · SVTRv2 / ICCV 2025','https://openaccess.thecvf.com/content/ICCV2025/papers/Du_SVTRv2_CTC_Beats_Encoder-Decoder_Models_in_Scene_Text_Recognition_ICCV_2025_paper.pdf'];
const ctc = ['Graves 等 · CTC / ICML 2006','https://www.cs.toronto.edu/~graves/icml_2006.pdf'];
const seq = ['Kim & Rush · 序列蒸馏思想 / EMNLP 2016','https://aclanthology.org/D16-1139/'];
const source = ['TextZoom · 原始数据 / ECCV 2020','https://www.ecva.net/papers/eccv_2020/papers/123550647.pdf'];
const layers = {
 input:['LR 裁图','TextZoom','输入',['真实 LR 原图','同一裁图的 HR','测量宽高比'],'推理读取真实 LR 裁图。配对 HR 只有在对应训练槽启用时进入网络。',[source]],
 msr:['MSR','按比例缩放','输入',['测量比例','选择尺寸','插值归一化'],'由原生 LR 宽高比决定尺寸桶。训练时 HR/MR 沿用同一组宽高，以便共享网络。',[svgtr]],
 stem:['卷积 Stem','像素 → 图块','编码器',['卷积窗口','特征图','残差与归一化'],'卷积把像素转为下采样的二维特征。局部细节先在空间栅格上编码。',[svgtr]],
 stages:['视觉编码器','Stage 0 → 2','编码器',['Stage 0 · 局部卷积','Stage 1 · 局部与全局','Stage 2 · 全局混合'],'三个阶段通道为 64 → 128 → 256，深度为 3／6／3。前段以卷积为主，后段用全局注意力混合。',[svgtr]],
 safm:['SAFM','多尺度调制','拟复验模块',['按通道分组','池化与深度卷积','对齐聚合与调制'],'在编码器二维输出后接入。64 通道内部分组，多尺度分支对齐合并，调制特征并通过外壳残差返回。',[['Sun 等 · SAFM / ICCV 2023','https://openaccess.thecvf.com/content/ICCV2023/html/Sun_Spatially-Adaptive_Feature_Modulation_for_Efficient_Image_Super-Resolution_ICCV_2023_paper.html']]],
 lsk:['LSK','位置选择','拟复验模块',['5×5 深度卷积','7×7 空洞卷积','逐位置双门控'],'紧接 SAFM。两种感受野的特征经均值、最大值汇聚生成逐位置门控，再加权并调制输入。',[['Li 等 · LSKNet / ICCV 2023','https://openaccess.thecvf.com/content/ICCV2023/papers/Li_Large_Selective_Kernel_Network_for_Remote_Sensing_Object_Detection_ICCV_2023_paper.pdf']]],
 rctc:['RCTC','二维 → 序列','识别头',['沿宽度交互','沿高度聚合','逐列分类'],'RCTC 在保持横向顺序的同时重排特征，再压缩高度，形成按横向排列的 CTC 分类序列。',[svgtr]],
 decode:['CTC 解码','路径 → 字符','输出',['逐帧取最大值','合并连续重复','删除空白'],'先合并相邻同类，再删空白。若两个同字符之间有空白，折叠后仍保留两个字符。',[ctc]],
 course:['反向课程槽','接 MSR 后 · 共享学生','训练数据',['E1–10 · LR','E11–20 · MR','E21+ · HR'],'主路始终是实际 LR。每步辅助路按阶段切换 LR、MR、HR，并与主路各占一半监督权重。MR 由 HR 缩小再恢复。此调度是项目定义。',[source]],
 teacher:['Tiny 自蒸馏槽','接学生 CTC logits','训练数据',['冻结 Tiny · HR','采样 4 条 CTC 路径','折叠转写 → 学生 CTC'],'项目实现 E3-B：HR 教师冻结，采样 4 条路径并折叠；学生对采样转写做 CTC 序列损失，按长度归一并按教师置信度加权。与 Kim & Rush 共享序列目标思想；K4、CTC 和置信门控为本地实现。',[seq,ctc]],
 sgm:['SGM 槽','接编码器／Neck 特征','训练监督',['二维视觉特征','标注子串','子串识别损失'],'官方训练专用语义分支用标注子串引导视觉特征。部署时只保留 RCTC 识别流。',[svgtr]],
 loss:['损失与更新','回传到学生','训练监督',['CTC 与 SGM','累积梯度','AdamW 更新'],'基线用官方 0.1×CTC 加 SGM；课程组两路共享学生并平均监督；KD 组额外加入 E3-B。教师权重不参与学生优化。',[svgtr,ctc]],
 dev:['Dev 监测槽','在推理输出后取 F1','训练监控',['固定 Dev · 1,732 张','保存最高 F1 权重','平台后持续下降则停'],'每轮用同一 Dev 和同一 LR 解码评估字符微平均 F1。回溯保存峰值权重。官方 Test 在所有比较权重锁定后评估。',[]],
};
const choices = {original:'单 LR 基线',tiny:'Tiny 自蒸馏',reverse_tiny:'反向课程＋KD',reverse:'反向课程',fused:'课程＋SAFM＋LSK'};
let arm = 'original', selected = 'input', step = 0, showTraining = true, expanded = true;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let sample, sampleKey = 'repeat';
const sampleLabels = {repeat:'重复字母',short:'短词',blur:'模糊误读',long:'长词'};
const operators = {
  stem:['conv','residual','norm'], stages:['local','hybrid','attention'],
  safm:['scales','receptive','modulation'], lsk:['receptive','receptive','gate'],
  rctc:['rowAttention','meanHeight','logits'], decode:['argmax','collapse','collapse'],
  teacher:['photo','argmax','loss'], sgm:['query','substring','loss'],
  loss:['loss','gradient','residual'], dev:['logits','target','gradient'],
  course:['course','resize','fuse'],
};
const partNotes = {
  input:['原始 LR 可逐像素放大，裁图保持原比例。','与 LR 成对采集的 HR，供课程或冻结教师使用。','按 LR 原生宽高求比例，HR 不单独选桶。'],
  msr:['由原图宽高计算 resize 桶。','显示实际目标宽高，重采样后得到模型输入。','对颜色做张量归一化。图中仍以可见像素展示重采样后的形状。'],
  stem:['卷积窗口逐步扫过像素，形成下采样特征网格。','热图显示合成示例 Stem 的通道 RMS 概览。','残差路径保存输入，归一化稳定后续混合。'],
  stages:['局部卷积扫描邻域，刻画笔画和边缘。','相同特征先经局部卷积，再经全局交互。','全局注意力允许相距较远的空间位置建立联系。'],
  safm:['将通道分成独立尺度分支。','各分支按尺度池化并应用深度卷积，再恢复同一空间尺寸。','聚合后的调制图与输入逐位置相乘，经外壳残差返回。'],
  lsk:['5×5 深度卷积提取近邻响应。','再经 7×7 空洞卷积得到更大感受野。','均值和最大值生成双门控，按位置融合两条响应。'],
  rctc:['对每一高度行的横向位置做宽度交互。','学习到的查询对每列的高度位置给权重，再聚合成一个 token。','每列 token 投影为字符和 blank 的分数。'],
  decode:['每帧选分数最高的标签。高度表示该标签的概率。','把连续的同标签折叠成一个。仍保留 blank。','删掉 blank，得到合成示例输出。'],
  teacher:['HR 通过独立冻结的 Tiny 产生教师分布。','从该分布采样四条路径并折叠。下方可展示机制示意，合成贪心路径不充当采样结果。','学生 LR 的 CTC 损失对这些转写计分，并按教师置信度加权。'],
  course:['连续三段只切换辅助输入。主路始终读取 LR。','MR 由已对齐 HR 缩小再放回原尺寸，最终一个阶段直接使用 HR。','每个形状组先做主路反传，再做辅助路反传，两路共用学生。'],
  sgm:['SGM 从学生二维特征读取信息，与 RCTC 并行。','人工标签编码成子串与邻字监督，训练时提供给 SGM。','SGM 损失回传学生特征。推理保留 RCTC 路径。'],
  loss:['一次主路监督为 0.1 × CTC + SGM。KD 启用时加到主 LR 的损失。','课程组主辅各半。主 LR 反传后，再把辅助反传累积到同一组学生参数。','同批所有形状组完成后裁剪梯度并执行一次 AdamW 更新。'],
  dev:['一个 epoch 完成后切换到推理模式，读取固定 Dev。','字符微平均 F1 刷新峰值时保存相应权重。','Dev F1 用于早停判断，没有梯度回到训练。'],
};
const el = (tag, cls, content) => {
  const node=document.createElement(tag);
  if (cls) node.className=cls;
  if (content) node.textContent=content;
  return node;
};
function photo(view='lr', resize=false) {
  const data=sample?.views[view];
  const host=el('span',resize?'crop-raster resized-raster':'crop-raster');
  if (!data) { host.textContent='载入裁图'; return host; }
  const img=el('img');
  img.src=data.image;
  img.alt=(view==='hr'?'高清':'低清')+'文字裁图 '+sample.target;
  const [w,h]=resize?data.resize:data.native;
  host.style.aspectRatio=w+'/'+h;
  host.append(img);
  return host;
}
function heatmap(key) {
  const map=sample?.views.lr.maps[key];
  if (!map) return null;
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox',`0 0 ${map[0].length} ${map.length}`);
  svg.setAttribute('class','heatmap');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label','合成示例 '+key+' 的通道 RMS 热图');
  map.forEach((row,y)=>row.forEach((n,x)=>{
    const rect=document.createElementNS(ns,'rect');
    for (const [attr,value] of Object.entries({x,y,width:.94,height:.94,rx:.08,fill:`hsl(${235+n/11} 62% ${94-n/3.9}%)`})) rect.setAttribute(attr,value);
    svg.append(rect);
  }));
  return svg;
}
function trainingFigure(key,index,animate) {
  const label=layers[key][3][index];
  const card=(x,y,w,text)=>`<rect x="${x}" y="${y}" width="${w}" height="12" rx="3" class="lit"/><text x="${x+w/2}" y="${y+8.5}">${text}</text>`;
  const line=d=>`<path class="active" d="${d}"/>`;
  let html;
  if (key==='teacher'&&index===1) {
    html=card(4,20,28,'分布')+[0,1,2,3].map(i=>{
      const y=3+i*12;
      return line(`M32 26Q46 26 56 ${y+5}`)+card(57,y,44,'路径 '+(i+1));
    }).join('');
  } else if (key==='teacher'&&index===2) {
    html=card(5,8,33,'转写')+card(5,33,33,'LR logits')+line('M38 14L57 25M38 39L57 25')
      +card(57,19,46,'加权 CTC');
  } else if (key==='loss'&&index===2) {
    html=card(5,10,33,'梯度')+line('M39 16H55V30H68')+
      card(68,24,39,'AdamW')+line('M93 36V48H21V23');
  } else if (key==='dev'&&index===2) {
    html='<path d="M12 6V46H103"/><path class="active" d="M12 41L23 34L34 25L45 18L56 11L67 12L79 13L90 22L100 29"/><circle class="lit pulse" cx="56" cy="11" r="3"/><text x="62" y="39">保留峰值</text>';
  } else return null;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','am-operator train'+(animate?' motion':''));
  svg.setAttribute('viewBox','0 0 112 54');
  svg.setAttribute('role','img');
  svg.setAttribute('aria-label',label);
  svg.innerHTML=html;
  return svg;
}
function drawing(key,index=0,animate=false) {
  if (key==='input'||key==='msr') return photo(key==='input'&&index===1?'hr':'lr',key==='msr'&&index>0);
  if (key==='teacher'&&index===0) return photo('hr');
  if (key==='stem'&&index===1) return heatmap('stem') || svtrFigure('conv');
  if (key==='lsk'&&index===0) return svtrFigure('local',{animate,tone:'mod',label:layers[key][3][0]});
  const training=trainingFigure(key,index,animate);
  if (training) return training;
  return svtrFigure(operators[key][index],{animate,label:layers[key][3][index],
    tone:['lsk','safm'].includes(key)?'mod':['course','teacher','sgm','loss','dev'].includes(key)?'train':'base'});
}
function trace(index) {
  const wrapper=el('div','ctc-example');
  const view=sample.views.lr;
  const strip=el('div','trace-rail');
  const folded=view.frames.filter((value,i)=>i===0||value!==view.frames[i-1]);
  const tokens=index===0?view.frames:index===1?folded:folded.filter(Boolean);
  tokens.forEach((char,i)=>{
    const token=el('span',char?'token':'token blank',char||'∅');
    if (index===0) {
      token.style.setProperty('--delay',i*.105+'s');
      token.style.setProperty('--p',Math.round(view.probability[i]*100)+'%');
      token.title='第 '+(i+1)+' 帧，最高概率 '+(100*view.probability[i]).toFixed(1)+'%';
    }
    strip.append(token);
  });
  wrapper.append(el('small','evidence-tag','合成演示'),strip);
  if (index===2) wrapper.append(el('strong','word-output',view.prediction || '（空）'));
  return wrapper;
}
function renderMechanism(key,index) {
  const host=$('mechanism');
  if (key==='decode'&&sample) { host.replaceChildren(trace(index)); return; }
  if ((key==='input'||key==='msr')&&sample) {
    const row=el('div','feature-pair');
    const left=el('div','figure-cell'), right=el('div','figure-cell');
    left.append(photo(),el('small',null,'原始 LR · '+sample.views.lr.native.join(' × ')));
    const toHR=key==='input';
    right.append(photo(toHR?'hr':'lr',!toHR),
      el('small',null,toHR?'配对 HR · '+sample.views.hr.native.join(' × '):'MSR 尺寸 · '+sample.views.lr.resize.join(' × ')));
    (toHR&&index===1?right:left).classList.add('picked-view');
    row.append(left,el('span','pair-arrow',toHR?'↔':'→'),right);
    host.replaceChildren(row); return;
  }
  const diagram=el('div','operator-detail');
  diagram.append(drawing(key,index,true));
  host.replaceChildren(diagram);
  const layer=key==='stages'?'stage'+index:key==='stem'?'stem':key==='rctc'?'head':null;
  const map=layer&&heatmap(layer);
  if (map) {
    const measured=el('div','measured');
    measured.append(el('small','evidence-tag','合成演示通道 RMS'),map);
    host.append(measured);
  } else host.append(el('small','evidence-tag diagram-tag','算子示意'));
}
function buttonFor(key,index,kind='node') {
  const [name,subtitle]=layers[key];
  const button=el('button',kind);
  button.type='button';
  button.dataset.key=key;
  const subpart=index!==undefined;
  if (subpart) button.dataset.step=index;
  if (['safm','lsk'].includes(key)&&kind==='node') button.classList.add('changed');
  const visual=el('span','part-visual');
  visual.append(drawing(key,index??(key==='msr'?1:key==='lsk'?2:0),subpart));
  button.append(visual,el('strong',null,subpart?layers[key][3][index]:name));
  if (kind==='node') button.append(el('small',null,key==='decode'&&sample?sample.views.lr.prediction:subtitle));
  if (kind==='slot') button.append(el('small',null,subtitle));
  button.onclick=()=>select(key,index??0);
  return button;
}
function select(key,index=0) {
  const oldFocus=document.activeElement;
  selected=key; step=index;
  const [name,,kind,parts,description,refs]=layers[key];
  $('kind').textContent=kind;
  $('picked').textContent=name+' · '+parts[index];
  $('caption').textContent=partNotes[key][index];
  $('module-context').textContent=description;
  renderMechanism(key,index);
  const buttons=parts.map((_,i)=>buttonFor(key,i,'piece'));
  $('pieces').replaceChildren(...buttons);
  if (oldFocus?.classList.contains('piece')) buttons[index].focus({preventScroll:true});
  for (const button of document.querySelectorAll('[data-key]')) {
    button.setAttribute('aria-pressed',String(button.dataset.key===key &&
      (button.dataset.step===undefined||Number(button.dataset.step)===index)));
  }
  $('references').replaceChildren(...refs.map(([title,url])=>{
    const anchor=el('a',null,title);
    anchor.href=url; anchor.target='_blank'; anchor.rel='noopener';
    return anchor;
  }));
}
function renderTraining() {
  const course=['reverse','reverse_tiny','fused'].includes(arm);
  const kd=['tiny','reverse_tiny'].includes(arm);
  const columns=[
    ['准备输入',[
      ['msr','主路 LR → MSR → 学生'],
      ...(kd?[['teacher','HR → 冻结教师，先为整个 batch 准备目标',0]]:[]),
    ]],
    ['主路 · 每个形状组',[
      ['rctc','学生 LR logits → 真值 CTC'],
      ['sgm','同一次前向：特征＋标注子串 → SGM'],
      ...(kd?[['teacher','教师目标＋学生 LR logits → KD',2]]:[]),
      ['loss','主路损失 → 反传',1],
    ]],
    ...(course?[['辅助路 · 主路反传后',[
      ['course','LR／MR／HR → 同一套学生'],
      ['sgm','辅助 CTC＋SGM → 再反传'],
    ]]]:[]),
    ['共享学生更新',[
      ['loss','各形状组梯度累积 → 裁剪 → AdamW 一次',2],
    ]],
  ];
  $('slots').replaceChildren(...columns.map(([title,entries])=>{
    const col=el('section','train-column');
    col.append(el('h3',null,title));
    for (const [key,label,index=0] of entries) {
      const button=el('button','train-action',label);
      button.type='button';
      button.dataset.key=key;
      button.dataset.step=index;
      button.onclick=()=>select(key,index);
      col.append(button);
    }
    return col;
  }));
  const check=el('button','monitor-action','每轮结束　→　独立 LR Dev 推理　→　F1／保存最佳／早停');
  check.type='button';
  check.dataset.key='dev';
  check.onclick=()=>select('dev');
  $('monitor').replaceChildren(check);
}
function render(index=0) {
  const chain=['input','msr','stem','stages',...(arm==='fused'?['safm','lsk']:[]),'rctc','decode'];
  $('rail').style.setProperty('--columns',chain.length);
  $('rail').replaceChildren(...chain.map(key=>buttonFor(key)));
  renderTraining();
  for (const button of $('variants').children) button.setAttribute('aria-pressed',String(button.dataset.arm===arm));
  select(selected,index);
}
for (const [key,label] of Object.entries(choices)) {
  const button=el('button',null,label);
  button.type='button';
  button.dataset.arm=key;
  button.onclick=()=>{
    arm=key;
    selected=['tiny','reverse_tiny'].includes(key)?'teacher':key==='fused'?'safm':key==='reverse'?'course':'input';
    if (['teacher','course'].includes(selected)) {
      showTraining=true;
      $('training-lane').hidden=false;
      $('training').setAttribute('aria-pressed','true');
    }
    render();
  };
  $('variants').append(button);
}
$('training').onclick=()=>{
  showTraining=!showTraining;
  $('training-lane').hidden=!showTraining;
  $('training').setAttribute('aria-pressed',String(showTraining));
};
$('explode').onclick=()=>{
  expanded=!expanded;
  $('parts').hidden=!expanded;
  $('explode').setAttribute('aria-expanded',String(expanded));
};
function play() {
  document.body.classList.toggle('paused',!playing);
  $('play').setAttribute('aria-pressed',String(playing));
  $('play').textContent=playing?'暂停动效':'播放动效';
}
$('play').onclick=()=>{playing=!playing;play();};
render();
play();
fetch('./svtr-examples.json').then(r=>{
  if (!r.ok) throw Error(r.status);
  return r.json();
}).then(examples=>{
  const choose=key=>{
    sampleKey=key;
    sample=examples[key];
    $('sample-caption').textContent=`合成样本 ${sample.id} · 标签 ${sample.target} · 演示输出 ${sample.views.lr.prediction}`;
    for (const button of $('samples').children) button.setAttribute('aria-pressed',String(button.dataset.sample===key));
    render(step);
  };
  for (const [key,label] of Object.entries(sampleLabels)) {
    const button=el('button',null,label);
    button.type='button';
    button.dataset.sample=key;
    button.onclick=()=>choose(key);
    $('samples').append(button);
  }
  choose(sampleKey);
}).catch(()=>{
  $('sample-caption').textContent='合成样本暂不可读取。';
});
const explorer=document.querySelector('.explorer');
new ResizeObserver(()=>{
  if (window.parent!==window) window.parent.postMessage({type:'svtr.chainSize',height:Math.ceil(explorer.getBoundingClientRect().height)},location.origin);
}).observe(explorer);
