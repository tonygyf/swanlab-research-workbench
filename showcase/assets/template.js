'use strict';

(function templatePage() {
  const types = [
    ['首屏 Hero', 'Hero', '价值主张和首要操作，流程细节放入链路。', '标题、简介、主次按钮、内容文件和槽位 ID。', '主视觉构图、统计面板、响应式按钮。', '正式文案、品牌或主视觉动效，可先使用示意图。'],
    ['链路／流程图', 'FlowGraph · FlowNode', '实验流程、前向、分支、并行、反馈。独立功能用特性卡。', '节点 ID、输入和输出、说明、边的方向和类型、槽位 ID。', '自动分层、连线、节点面板、键盘操作和移动端折行。', '实际流程和模块依赖，项目版可附源码或看板入口。'],
    ['功能特性', 'FeatureGrid', '彼此独立的能力或入口。依赖关系用流程图。', '标题、说明和可选分类。', '响应式卡片网格。', '项目特有能力与文案。'],
    ['实验可视化', 'ExperimentView', '训练曲线、数据口径与运行记录。实测和演示需要标识。', '横轴、值序列、运行 ID、数据集和 split、指标单位、来源。', '曲线、图例、证据字段和缺失状态。', '真实运行数据或 SwanLab 记录来源。'],
    ['代码／集成', 'CodeExample', '快速接入与短可运行示例。完整工程用仓库链接。', '语言、代码内容、依赖与预期输出。', '展示、复制和移动端换行。', '项目专有集成代码。通用示例已随模板提供。'],
    ['对比／前后效果', 'Comparison', '同一口径、相同横轴下的基线和候选比较。', '运行、指标、配对或共同口径、比较数据、来源。', '对照曲线、对比表和缺失值。', '同口径实测或同一样本的前后素材。'],
    ['社区／项目案例', 'CaseGrid', '项目介绍和真实案例。引语需有来源与授权。', '名称、问题、摘要、工作台入口和可选署名。', '案例卡和项目链接。', '可展示的项目证据、引语原文及许可。'],
    ['导航／行动骨架', 'SiteShell · Action', '首页、模板、项目入口和页脚。步骤说明放在正文。', '站名、导航项、按钮文字及目的地、页脚。', '响应式导航、当前页状态和焦点样式。', '正式入口与可选品牌素材。'],
    ['动效容器', 'MotionSlot', '局部动作或状态。关键说明由静态页面保留。', '槽位 ID、素材路径、画布、时长、触发方式和静态兜底。', '加载、播放、回退、重播和减少动效。', '验收后按下方规格导出的 Lottie JSON。']
  ];
  const heading = element('section', 'template-intro');
  heading.append(element('h1', '', '科研工作台模板'),
    element('p', '', '选用 SMTR、DarkText 的工作台结构与合成示例，或从空白工作台开始。'));

  const studio = element('section', 'workbench-template');
  const toolbar = element('div', 'workbench-toolbar');
  const picker = element('div', 'workbench-presets');
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', '选择工作台模板');
  const actions = element('div', 'workbench-actions');
  const previewLink = link('独立预览', '/template/preview', 'action secondary');
  previewLink.target = '_blank';
  previewLink.rel = 'noopener';
  const download = link('下载工作台 ZIP', '/template/download', 'action primary');
  download.dataset.templateDownload = 'true';
  actions.append(previewLink, download);
  toolbar.append(picker, actions);
  const frame = element('iframe', 'workbench-frame');
  frame.title = '科研工作台预览';
  studio.append(toolbar, frame);
  const buttons = new Map();
  const choices = config.workbench.profiles;
  function choose(id, loadFrame = true) {
    if (!Object.hasOwn(choices, id)) return;
    const suffix = '?' + new URLSearchParams({profile: id});
    for (const [key, trigger] of buttons) trigger.setAttribute('aria-pressed', String(key === id));
    previewLink.href = siteURL('/template/preview/' + suffix);
    download.href = siteURL(`/template/download/${id}.zip`);
    download.download = `swanlab-${id}.zip`;
    if (loadFrame) frame.src = previewLink.href;
  }
  for (const [id, preset] of Object.entries(choices)) {
    const trigger = button(preset.label, '', () => choose(id));
    buttons.set(id, trigger);
    picker.append(trigger);
  }
  frame.addEventListener('load', () => {
    const shown = new URL(frame.contentWindow.location.href).searchParams.get('profile');
    choose(shown, false);
  });

  const guide = element('section', 'block');
  guide.id = 'quick-start';
  guide.append(sectionHeading({title: '用配置接入新项目'}));
  const guideGrid = element('div', 'template-guide');
  const layout = element('div', 'card');
  layout.append(element('h3', '', '解压后运行'), element('pre', 'directory-tree', 'python3 serve.py\nhttp://127.0.0.1:8080/'),
    element('p', '', '首页直接打开下载时选中的工作台。主题、渲染器和项目预设随包提供。'));
  const run = element('div', 'card');
  run.append(element('h3', '', '替换项目数据'), element('pre', 'directory-tree', 'site.config.json\ncontent/workbench-<项目>.json'),
    element('p', '', '在预设里填 theme、metrics、flow、methods 和 history。配置 hubBase 或本地 JSON 后，运行状态与原生曲线入口按相应来源接入。'));
  guideGrid.append(layout, run);
  guide.append(guideGrid);

  const catalog = element('section', 'block');
  catalog.id = 'components';
  catalog.append(sectionHeading({title: '组件分类', description: '同一组组件用于首页、预览和导出的站点。'}));
  const typeList = element('div', 'type-list');
  for (const [title, id, use, inputs, built, supplied] of types) {
    const item = element('details', 'spec');
    const summary = element('summary');
    summary.append(element('strong', '', title), element('code', '', id));
    item.append(summary, descriptionList([['适用模块与边界', use], ['配置输入', inputs], ['模板已提供', built], ['你需要提供', supplied]]));
    typeList.append(item);
  }
  catalog.append(typeList);
  const advanced = element('details', 'template-reference');
  advanced.append(element('summary', '', '展开组件与动效规格'), catalog);

  const motion = element('section', 'block');
  motion.id = 'lottie-slots';
  motion.append(sectionHeading({title: 'Lottie 槽位规格', description: '上传自己的 JSON 后，在配置中填入对应素材路径。'}));
  const slotList = element('div', 'type-list');
  for (const [id, slot] of Object.entries(config.motion.slots)) {
    const item = element('details', 'spec slot-spec');
    const summary = element('summary');
    summary.append(element('strong', '', id), element('span', '', slot.location));
    let divisor = slot.width;
    let remainder = slot.height;
    while (remainder) [divisor, remainder] = [remainder, divisor % remainder];
    const [ratioWidth, ratioHeight] = [slot.width / divisor, slot.height / divisor];
    const currentColors = [config.theme.blue, config.theme.mint, ...config.motion.palette.slice(2)];
    const fields = descriptionList([
      ['组件位置', slot.location], ['表达与动作', slot.direction],
      ['画布与时长', `${slot.width} × ${slot.height} · ${ratioWidth}:${ratioHeight} · ${config.motion.fps} fps · ${slot.seconds} 秒`],
      ['背景与循环', '透明背景 · 播放一次停在末帧'], ['触发', slot.trigger === 'visible' ? '首次进入视口 · 可手动重播' : '点击或键盘选中节点'],
      ['配色', currentColors.join(' / ')], ['静态兜底', slot.fallback],
      ['替换素材', `保存至 assets/lottie/${id}.json`], ['配置字段', `motion.slots["${id}"].src`]
    ]);
    item.append(summary, fields);
    slotList.append(item);
  }
  motion.append(slotList);
  main.classList.add('template-page');
  advanced.append(motion);
  main.append(heading, studio, guide, advanced);
  const initial = new URLSearchParams(location.search).get('profile');
  choose(Object.hasOwn(choices, initial) ? initial : config.workbench.defaultProfile);
  function revealAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    if (target && advanced.contains(target)) advanced.open = true;
    target?.scrollIntoView();
  }
  if (location.hash) revealAnchor();
  window.addEventListener('hashchange', revealAnchor);
}());
