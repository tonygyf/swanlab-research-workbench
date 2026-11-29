'use strict';
const $=id=>document.getElementById(id);
const methodsView=new URLSearchParams(location.search).get('view')==='methods';
const crop='./cppd-sample.svg';
const modules={
 image:['合成 LR 裁图','Demo · will',['裁图','固定尺寸','输入张量'],['photo','resize','norm'],['显示合成的低清裁图。标签为 will。','BGR 线性缩放至 32×128，固定宽高。','像素归一化到 [−1,1] 后送入 SVTR-Base。']],
 svtr:['SVTR-Base','视觉编码',['卷积入口','局部与全局混合','视觉 token'],['conv','hybrid','attention'],['把图像切成二维特征。','三阶段深度均为 6，通道 128→256→384，混合由局部卷积过渡到全局。','编码器输出 64 个视觉 token，每个 384 维。']],
 query:['字符／位置建模','共用视觉特征',['视觉上下文','位置查询','字符计数'],['attention','query','target'],['两条解码支路用同一视觉输入，并各自进行上下文更新。','26 个位置查询和视觉序列联合更新。','训练时另接 37 类字符节点。计数头输出每类出现次数，推理省略计数节点。']],
 edge:['并行字符预测','26 个位置 × 37 类',['位置取视觉信息','并行分类','位置输出'],['query','logits','target'],['位置查询对字符支路的视觉上下文做注意力。','边分类器一次给所有位置打分，每位置 37 类，含 EOS。','不同位置独立保留相同字符。will 的两个 l 对应位置 3 和 4。']],
 eos:['EOS 截断','位置序列 → 转写',['各位置取最大','遇 EOS 停止','保留重复字母'],['argmax','reshape','target'],['对各位置概率取最大类别。','类别 0 是 EOS。第一个 EOS 之后的位置全部舍弃。','识别结果保留两个 l。这里没有 CTC blank，也没有重复字符折叠。']],
 single:['增强分配','控制每张 LR 的模糊档',['分长度桶','分配强度','反馈下一轮'],['reshape','course','gradient'],['按词长分桶，各桶固定轻、中、强三档配额。','随机或用上轮损失，把不同模糊强度分给各张 LR。','上轮分数脱离梯度，只用于下一轮分配。']],
 paired:['配对双视图','实拍 LR ＋辅助视图',['真实主路','辅助视图','共享权重'],['photo','scales','fuse'],['主路始终是实拍 LR。','同一文字的训练 HR 用来生成合成退化视图，或在等计算对照中重复 LR。','把两路像素沿 batch 维拼接，送入同一 CPPD。两路按同一个真值监督。']],
 probe:['课程控制','训练池反馈',['固定量探针','计算分配分数','保持配额'],['attention','logits','gate'],['只在训练成员上评估当前状态。','SC-LFC 使用同视图学习进展。配对梯度课程使用候选辅助梯度与真实 LR 目标的匹配评分。','反馈决定下一轮分配。按词长保持增强或退化配额。']],
 char:['字符对比','取 edge 分类前特征',['锚点','辅助参考','混淆负类'],['query','fuse','gate'],['取真实 LR 的位置特征作为锚点。','同一学生的辅助视图提供停止梯度的字符参考。','训练样本的历史混淆更新负类权重。损失只在训练期使用。']],
 norm:['统计桥接','改训练期归一化',['真实 LR 统计','辅助视图统计','跨质量桥接'],['norm','meanHeight','fuse'],['真实 LR 保有目标域 BN 更新。','辅助侧通过 IN 或配对统计变换，不写入主路 BN。','配对统计桥接只改训练归一化。推理按主路统计。']],
 loss:['官方 CPPD 监督','节点＋字符边',['计数 CE','位置 BCE','平滑字符 CE'],['target','reshape','loss'],['每类字符节点预测次数。','26 个位置输出有效位置的二值分数。','边预测使用平滑交叉熵，ε=0.1，忽略 padding。']],
 update:['反传与更新','一个 batch 更新一次',['合并损失','回传梯度','轮后评估'],['loss','gradient','logits'],['单路直接用 CPPD 损失；配对将两路监督各取一半；字符对比分支再加额外目标。','从同一总损失反传并更新共享参数。','每轮 Dev 用单路真实 LR。历次主表以第 30 轮 Last 为准。']]
};
const methods={
 fixed:['单路随机对照','single','增强配额内随机分配','70% 词准 · 合成','合成示例 · Demo split。'],
 loss:['损失自适应','single','上轮 edge CE 排序 → 下一轮轻／中／强配额','70.4% 词准 · 合成','合成示例 · Demo split。'],
 frontier:['SC-LFC','probe','同一视图跨轮进展 → 结构条件效用 → 配额分配','70.8% 词准 · 合成','合成示例 · Demo split。'],
 paired:['配对随机','paired','训练 HR 拟合退化分布 → 随机配额合成辅助视图','71.2% 词准 · 合成','合成示例 · Demo split。'],
 gradient:['配对梯度课程','probe','对齐辅助与真实 LR 梯度方向 → 下轮退化分配','71.6% 词准 · 合成','合成示例 · Demo split。'],
 char:['字符混淆课程','char','训练混淆 → 给易混负类加权 → 字符对比','72% 词准 · 合成','合成示例 · Demo split。'],
 norm:['配对统计桥接','norm','真实 LR 保留 BN → 隔离辅助统计 → 自适应配对桥接','72.4% 词准 · 合成','合成示例 · Demo split。']
};
const make=(tag,text,cls)=>{const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
const isPair=()=>['paired','gradient','char','norm'].includes(mode);
let mode=methodsView?'paired':'fixed', picked=methodsView?'paired':'image', training=true;
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;
function image(){const box=make('span',null,'crop-raster');const img=make('img');img.src=crop;img.alt='合成低清裁图 will';box.append(img);return box;}
function graphic(key,index,animate){
 if(key==='image'&&index<2)return image();
 const parts=modules[key];
 return svtrFigure(parts[3][index],{animate,label:parts[2][index],tone:Object.keys(methods).some(k=>methods[k][1]===key)?'train':'mod'});
}
function button(key,index,cls,label){
 const info=modules[key], b=make('button',null,cls);b.type='button';b.dataset.key=key;
 if(index!==undefined)b.dataset.step=index;
 if(cls!=='train-action'){const view=make('span',null,'part-visual');view.append(graphic(key,index??0,index!==undefined));b.append(view);}
 b.append(make('strong',label??(index===undefined?info[0]:info[2][index])));
 if(cls==='node')b.append(make('small',info[1]));
 b.onclick=()=>select(key,index??0);return b;
}
function inspector(key,index){
 const host=$('mechanism');
 if(key==='image'&&index<2){const cell=make('div',null,'figure-cell');cell.append(image(),make('small','合成输入 · 128 × 32 · 标签 will'));host.replaceChildren(cell);return;}
 if((key==='eos'||key==='edge')&&index>=1 || key==='query'&&index===2 || key==='loss'&&index<2){
   const strip=make('div',null,'tokens');
   if(key==='query'||key==='loss'&&index===0){
    ['w × 1','i × 1','l × 2'].forEach(t=>strip.append(make('span',t,'token-count motion')));
   }else{
    const words=key==='eos'&&index===2?['w','i','l','l']:key==='loss'?['有效','有效','有效','有效','EOS','PAD']:['w','i','l','l','EOS','·'];
    words.forEach((v,i)=>strip.append(make('span',v,'token'+(v==='EOS'?' eos':i>4?' after':''))));
   }
   host.replaceChildren(strip,make('small','标签示意 · will','evidence-tag'));return;
 }
 const detail=make('div',null,'operator-detail');detail.append(graphic(key,index,true));
 host.replaceChildren(detail,make('small','算子示意','evidence-tag diagram-tag'));
}
function select(key,index=0){
 picked=key;
 const v=modules[key];
 const focus=document.activeElement?.classList.contains('piece');
 $('detail').textContent=v[0]+' · '+v[2][index];
 $('explain').textContent=v[4][index];
 $('badge').textContent=key==='image'?'合成 LR · Demo':'CPPD 运算与训练示意';
 inspector(key,index);
 const pieces=v[2].map((_,i)=>button(key,i,'piece'));
 $('pieces').replaceChildren(...pieces);
 if(focus)pieces[index].focus({preventScroll:true});
 for(const b of document.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',String(b.dataset.key===key&&(b.dataset.step===undefined||Number(b.dataset.step)===index)));
}
function render(){
 const model=['image','svtr','query','edge','eos'];
 $('rail').style.setProperty('--columns',model.length);
 $('rail').replaceChildren(...model.map(key=>button(key,undefined,'node')));
 const [name,key,feedback,metric,note]=methods[mode];
 const cols=[
  ['准备视图',[isPair()?['paired',mode==='paired'?'真实 LR＋校准合成 LR':'真实 LR＋配对退化']:['single','真实 LR → 三档模糊分配']],['single','paired','probe'].includes(key)],
  ['同一套模型',[['svtr',isPair()?'拼接两视图到同一 CPPD':'主路 LR → CPPD'],...(mode==='norm'?[['norm','主路 BN／辅助统计桥接']]:[])],mode==='norm'],
  ['构建监督',[['loss',isPair()?'两路 CPPD 监督各 ½':'计数 CE＋位置 BCE＋字符 CE'],...(mode==='char'?[['char','加训练期字符对比']]:[])],mode==='char'],
  ['更新',[['update','总损失 → 反传 → AdamW']],false]
 ];
 $('slots').replaceChildren(...cols.map(([head,items,modified])=>{
  const box=make('section',null,'train-column'+(modified?' modified':''));
  box.append(make('h3',head));
  items.forEach(([k,label])=>box.append(button(k,undefined,'train-action',label)));
  return box;
 }));
 $('feedback').textContent=feedback+'。每轮结束后在Demo Dev 上做单路 LR 评估。';
 if(['frontier','gradient'].includes(mode)){
  const probe=button('probe',1,'monitor-action','打开训练反馈与分配图');
  probe.querySelector('.part-visual')?.remove();
  $('feedback').after(probe);
 }
 const record=$('branch-record');
 record.hidden=!methodsView;
 record.replaceChildren(make('h2',name),make('strong',metric,'branch-metric'),make('p',note),make('p','本地方法改动位于暖色训练模块。所有分支部署仍走同一 CPPD 推理链。'));
 const link=make('a','查看历史消融和原始记录 ↗');link.href='../workspace/?project=cppd&view=audit';link.target='_blank';link.rel='noopener';record.append(link);
 for(const b of $('variants').children)b.setAttribute('aria-pressed',String(b.dataset.method===mode));
 select(picked);
}
$('heading').textContent=methodsView?'课程与跨质量训练分支':'从合成裁图到并行转写';
$('subheading').textContent=methodsView?'切换分支，看演示结果和改动接入位置。':'SVTR-Base 提取视觉特征，CPPD 一次完成字符位置预测。';
for(const [id,[name,key]] of Object.entries(methods)){
 const b=make('button',name);b.type='button';b.dataset.method=id;
 b.onclick=()=>{mode=id;picked=key;$('training-lane').querySelector('.monitor-action')?.remove();render();};
 $('variants').append(b);
}
$('training').onclick=()=>{training=!training;$('training-lane').hidden=!training;$('training').setAttribute('aria-pressed',String(training));};
function motion(){$('play').textContent=playing?'暂停动效':'播放动效';$('play').setAttribute('aria-pressed',String(playing));document.body.classList.toggle('paused',!playing);}
$('play').onclick=()=>{playing=!playing;motion();};motion();render();
const main=document.querySelector('main');
new ResizeObserver(()=>window.parent.postMessage({type:'cppd.chainSize',height:Math.ceil(main.getBoundingClientRect().height)},location.origin)).observe(main);
