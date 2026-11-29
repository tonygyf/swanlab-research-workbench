/* Explanatory operator drawings. Measured activations live in the sample inspector. */
const svtrFigure = (() => {
  const ns = 'http://www.w3.org/2000/svg';
  const rect = (x,y,w,h,type='') => `<rect class="${type}" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`;
  const path = (d,type='wire') => `<path class="${type}" d="${d}"/>`;
  const label = (x,y,content) => `<text x="${x}" y="${y}">${content}</text>`;
  const node = (x,y,type='') => `<circle class="${type}" cx="${x}" cy="${y}" r="2.8"/>`;
  const sequence = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
  const grid = (x,y,cols,rows,step,mark=()=>false) =>
    sequence(rows,r=>sequence(cols,c=>rect(x+c*step,y+r*step,step-1.1,step-1.1,mark(c,r)?'lit':'')));
  const arrow = (x,y,z) => path(`M${x} ${y}H${z}m-4 -3 4 3-4 3`,'arrow');
  const rows = (x,y) => grid(x,y,6,3,7,(c,r)=>r===1&&c>1&&c<5);
  const rail = (x,y,chars,w=12) => chars.map((v,i)=>
    rect(x+i*w,y,w-2,13,v==='∅'?'muted':'')+label(x+i*w+(w-2)/2,y+9,v)).join('');
  const bars = (x,y,heights,style='') => heights.map((h,i)=>
    rect(x+6*i,y-h,4,h,style)).join('');

  const receptiveField = (size=3) => grid(7,8,7,5,7,(c,r)=>c===2||r===4&&c<5)+
    rect(7,8,size*7-1,size*7-1,'scan scan-x')+arrow(61,26,76)+
    grid(82,17,3,3,7,(c,r)=>c===r);

  const figures = {
    photo: ()=>rect(13,13,36,25)+label(31,29,'LR')+path('M52 26h10','wire active')+rect(66,10,34,31,'lit')+label(83,29,'HR'),
    resize: ()=>rect(7,17,38,19)+path('M12 32l8-8 7 6 6-9 6 9')+arrow(48,26,68)+
      rect(73,13,29,26,'lit')+path('M78 31l5-8 6 5 6-7 4 9','scan pulse'),
    conv: ()=>receptiveField(),
    local: ()=>grid(10,9,8,5,7,(c,r)=>c%4===r)+rect(16,15,20,20,'scan scan-x')+
      path('M69 18 Q82 18 91 26 M69 33 Q82 33 91 26')+node(93,26,'lit pulse'),
    hybrid: ()=>grid(6,12,5,4,7,(c,r)=>c===1||r===2)+rect(6,12,20,20,'scan scan-short')+
      arrow(45,25,59)+sequence(4,i=>path(`M${66+i*10} 28 Q83 4 ${99-i*9} 28`,'wire active'))+
      sequence(4,i=>node(66+i*10,28,i===2?'lit pulse':'')),
    attention: ()=>sequence(5,i=>path(`M${16+i*20} 37 Q56 ${2+i*3} ${96-i*20} 37`,i%2?'wire active':'wire'))+
      sequence(5,i=>node(16+i*20,37,i===2?'lit pulse':''))+label(56,12,'QKᵀ'),
    rowAttention: ()=>rows(8,15)+arrow(54,25,69)+sequence(3,i=>
      path(`M73 ${16+i*9}h27`,i===1?'wire active':'wire')+node(73,16+i*9)+node(101,16+i*9))+
      path('M76 25 Q87 5 98 25','wire active'),
    strip: ()=>grid(6,15,6,3,6,(c,r)=>r===1&&c%2===0)+arrow(45,24,58)+
      sequence(3,i=>rect(62,10+i*12,16+i*9,6,i===1?'lit pulse':'lit')+label(56,16+i*12,['3','7','11'][i])),
    reshape: ()=>grid(5,21,6,1,7,c=>c===1||c===4)+arrow(50,24,70)+
      grid(77,15,3,2,9,(c,r)=>c===1&&r===0||c===1&&r===1)+rect(77,15,8,17,'scan scan-short'),
    meanHeight: ()=>grid(8,8,7,4,8,(c,r)=>c===2&&r<3)+rect(23,7,8,32,'scan column-scan')+
      path('M72 12 Q85 16 92 26 M72 24H92 M72 36 Q85 34 92 26')+node(96,26,'lit pulse'),
    query: ()=>node(16,26,'lit pulse')+label(16,42,'Q')+
      sequence(4,i=>path(`M22 26 Q48 ${10+i*10} 65 ${10+i*10}`,i===2?'wire active':'wire'))+
      sequence(4,i=>rect(66,6+10*i,14+i*5,6,i===2?'lit pulse':'')),
    ffn: ()=>[16,27,38].map(y=>[11,19,27,35,43].map(z=>path(`M22 ${y}L55 ${z}L89 ${y}`,z===27?'wire active':'wire')).join('')+
      node(22,y)+node(89,y)).join('')+[11,19,27,35,43].map(y=>node(55,y,'lit pulse')).join(''),
    norm: ()=>bars(8,41,[11,31,20,27,10])+arrow(40,26,70)+label(55,17,'μ, σ')+
      bars(74,41,[16,23,19,22,17],'lit pulse'),
    residual: ()=>path('M10 27H28V9H79V27H94','wire active')+path('M10 27H32M65 27H94')+
      rect(33,19,31,16)+label(48,30,'F(x)')+node(96,27,'lit pulse')+label(96,47,'＋'),
    scales: ()=>grid(4,18,3,3,6,(c,r)=>c===r)+
      sequence(3,i=>path(`M25 26L49 ${11+i*15}`,'wire active')+
        grid(52,6+i*14,3-i%2,2,5,(c,r)=>c===r)+path(`M68 ${11+i*15}L91 26`))+node(94,26,'lit pulse'),
    receptive: ()=>grid(13,7,6,5,7,(c,r)=>c===2&&r>0)+rect(20,13,20,20,'scan pulse')+
      rect(13,7,39,33,'scan slow-pulse')+arrow(62,24,80)+label(95,28,'k'),
    gate: ()=>sequence(3,i=>rect(8,8+i*15,18,8,'lit')+
      path(`M26 ${12+i*15} L60 27`,'wire active')+label(41,11+i*15,['w₁','w₂','w₃'][i]))+
      rect(61,19,17,16,'lit pulse')+label(69.5,30,'Σ')+arrow(79,27,102),
    modulation: ()=>grid(8,9,4,3,6,(c,r)=>c===r)+grid(8,33,4,2,6,(c,r)=>c===2)+
      path('M34 16L62 26M34 39L62 26','wire active')+label(66,29,'×')+arrow(75,26,93)+node(99,26,'lit pulse'),
    logits: ()=>rail(6,20,['xₜ'],19)+arrow(28,26,49)+bars(54,44,[9,22,15,32,18,8],'lit')+
      rect(71,8,6,36,'scan pulse'),
    argmax: ()=>bars(7,42,[11,19,30,13,23],'lit')+rect(18,10,6,32,'scan pulse')+
      arrow(42,26,68)+rail(76,19,['L'],18),
    collapse: ()=>rail(4,18,['L','L','∅','L'])+rect(4,17,45,15,'scan pulse')+
      arrow(54,25,78)+rail(82,18,['L','L']),
    target: ()=>rail(25,10,['L','A','B','E','L'])+path('M43 24v13h-12M69 24v13h12','wire active')+
      node(29,37,'lit')+node(83,37,'lit'),
    substring: ()=>rail(13,10,['C','H','A','R','S'])+rect(23,9,32,16,'scan scan-short')+
      path('M50 28 Q59 38 82 38','wire active')+label(92,41,'邻字'),
    loss: ()=>rail(8,7,['ŷ'],19)+rail(8,32,['y'],19)+path('M29 14L53 25M29 38L53 25','wire active')+
      rect(54,17,23,17,'lit pulse')+label(65.5,28,'ℒ')+arrow(80,26,104),
    gradient: ()=>node(22,27)+node(57,27)+node(94,27,'lit')+path('M89 27H59m4 -3-4 3 4 3 M52 27H25m4 -3-4 3 4 3','arrow active')+
      label(56,16,'∇ℒ'),
    dyt: ()=>path('M13 26H101M56 5V46')+path('M18 41 C40 41 50 36 56 26 S70 11 96 11','curve active')+
      label(88,40,'tanh'),
    dropout: ()=>path('M11 27H99 M27 27V11H80V27','wire active')+rect(45,7,18,10,'lit pulse')+label(58,43,'x + F(x)'),
    sequenceConv: ()=>rail(4,17,['x','x','x','x','x'],10)+rect(4,16,28,15,'scan scan-short')+
      arrow(54,24,69)+rail(75,17,['y','y','y'],10)+label(57,44,'DWConv'),
    gatedResidual: ()=>rail(4,20,['x'],13)+path('M18 26H29V10H71V26M18 26H31M50 26H70','wire active')+
      rect(31,18,19,15,'lit')+label(40.5,28,'DW')+label(71,15,'σ')+label(72,29,'×')+
      arrow(77,26,87)+node(96,26,'lit pulse')+label(96,44,'＋x'),
    splice: ()=>rail(6,19,['a','b','c'],12)+arrow(45,25,59)+
      rail(61,19,['a','·','b','·','c'],9)+rect(70,18,7,15,'scan pulse'),
    fuse: ()=>grid(7,6,4,2,6,(c,r)=>c===r)+grid(7,33,4,2,6,(c,r)=>c===2)+
      path('M34 12 Q57 13 71 26 M34 40 Q57 39 71 26','wire active')+grid(76,16,4,3,7,(c,r)=>c===r),
    course: ()=>rail(8,19,['LR','MR','HR'],28)+path('M15 36H90m-5 -3 5 3-5 3','arrow active'),
  };

  return (id,{animate=false, label: title, tone='base'}={})=>{
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 112 54');
    svg.setAttribute('class',`am-operator ${tone}${animate?' motion':''}`);
    svg.dataset.operator=id;
    svg.setAttribute(title?'aria-label':'aria-hidden',title||'true');
    if(title)svg.setAttribute('role','img');
    svg.innerHTML=figures[id]();
    return svg;
  };
})();
