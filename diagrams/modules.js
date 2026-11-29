'use strict';

const $ = id => document.getElementById(id);
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
function choice(parent, label, cls, select) {
  const button = document.createElement('button');
  button.className = cls;
  button.type = 'button';
  button.textContent = label;
  button.onclick = () => {
    for (const sibling of parent.children) sibling.setAttribute('aria-pressed', String(sibling===button));
    select();
  };
  parent.append(button);
  return button;
}
function syncMotion() {
  document.body.classList.toggle('paused',!playing);
  $('play').textContent = playing ? '暂停动效' : '播放动效';
  $('play').setAttribute('aria-pressed',String(playing));
}
$('play').onclick=()=>{playing=!playing;syncMotion();};
syncMotion();
fetch(siteURL(`/showcase/content/workbench-${projectId}.json`)).then(response=>{
  if(!response.ok)throw Error(response.status);
  return response.json();
}).then(profile=>{
  document.querySelector('h1').textContent=profile.name+' · 链路拆解';
  $('flow-description').textContent=profile.flow.description;
  let current=profile.flow.nodes[0];
  let method=profile.methods[0];
  function describe(){
    $('detail').textContent=current.title;
    $('explain').textContent=`输入 ${current.input} · 输出 ${current.output}`;
    $('comparison').textContent=method.stage===current.id?method.detail:profile.flow.feedback||'';
    $('pieces').replaceChildren();
    current.parts.forEach((part,i)=>choice($('pieces'),part,'piece',()=>{
      $('mechanism').replaceChildren(svtrFigure(current.figure,{animate:playing,label:part,tone:method.stage===current.id?'mod':'base'}));
      $('explain').textContent=`${i+1}. ${part}`;
    }));
    $('pieces').firstElementChild.click();
  }
  profile.methods.forEach(branch=>choice($('branches'),branch.label,'',()=>{method=branch;describe();}));
  profile.flow.nodes.forEach(stage=>{
    const button=choice($('rail'),stage.title,'node',()=>{current=stage;describe();});
    const figure=document.createElement('span');figure.className='part-visual';
    figure.append(svtrFigure(stage.figure,{animate:false,label:stage.title,tone:'base'}));button.prepend(figure);
  });
  const selected=new URLSearchParams(location.search).get('method');
  const index=selected?.includes('融合')||selected?.includes('骨干')?profile.methods.length-1:0;
  $('branches').children[index].click();
  $('rail').firstElementChild.click();
}).catch(()=>{$('status').textContent='项目链路配置读取失败。';});
