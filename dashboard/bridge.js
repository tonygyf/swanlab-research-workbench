/* Keep research views inside the native SwanLab project shell. */
(() => {
  const cfg = window.__OCR_HUB__;
  if (!cfg) return;
  const project = cfg.projects[cfg.project];
  const tabs = [['workspace', '结果总览'], ['walk', '链路拆解'],
    ...(cfg.project === 'svtr' ? [['replacement', '功能拆解与替换'], ['archive', '历史归档']] : []),
    ['methods', '方法分支'], ['original', '原生训练曲线']];
  const panels = new Set(tabs.map(([id]) => id));
  const chartRoute = () => nativePath() === '/charts';
  const activePanel = () => {
    const id = new URLSearchParams(location.search).get('panel');
    return panels.has(id) ? id : 'original';
  };
  function chartURL(panel = 'original', id = cfg.project) {
    const scope = new URLSearchParams(location.search).get('scope');
    const url=projectURL(id,panel==='original'?null:panel);
    return scope&&cfg.project==='svtr'&&id==='svtr'?url+'&scope='+encodeURIComponent(scope):url;
  }
  function openPanel(panel) {
    const target = chartURL(panel);
    if (!chartRoute()) { location.assign(target + '#/charts'); return; }
    const changePanel = () => {
      if (!chartRoute()) return;
      if (location.href !== target + location.hash) history.pushState(history.state, '', target + location.hash);
      if (panel === 'original') requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    };
    // The native router replaces the initial URL when its first route finishes loading.
    const router = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$router;
    if (router) router.isReady().then(changePanel, () => location.assign(target));
    else changePanel();
  }
  function frameURL(panel) {
    if (!cfg.customWorkspace && cfg.project === 'smtr') return siteURL('/smtr/' + ({methods:'#methods',walk:'#walk'}[panel] || ''));
    if (!cfg.customWorkspace && cfg.project === 'darktext') return siteURL('/darktext/' + ({methods:'?view=methods',walk:'?view=walk'}[panel] || ''));
    if (!cfg.customWorkspace && cfg.project === 'svtr' && panel === 'archive') return siteURL('/research/focused/?view=archive');
    const view = {methods: 'methods', replacement: 'walk', walk: 'walk', archive: 'audit'}[panel] || 'workspace';
    return siteURL('/workspace/?' + new URLSearchParams({project: cfg.project, view, embed: '1'}));
  }

  function toolbar(main) {
    const bar = document.createElement('div');
    bar.id = 'swan-hub-toolbar';
    const title = document.createElement('strong');
    title.textContent = 'SwanLab 实验中心';
    const select = document.createElement('select');
    select.id = 'swan-hub-project';
    select.setAttribute('aria-label', '实验区');
    for (const [id, item] of Object.entries(cfg.projects)) {
      select.append(new Option(id === 'smtr' ? 'SMTR · 场景文本识别' : item.label, id, id === cfg.project, id === cfg.project));
    }
    select.onchange = () => location.assign(chartURL('original', select.value));
    bar.append(title, select);
    if (cfg.project === 'svtr') {
      const scope = document.createElement('select');
      scope.id = 'swan-hub-scope';
      scope.setAttribute('aria-label', '左侧实验范围');
      for (const [id, label] of [['mainline', '主线实验'], ['replacement', '模块替换'], ['all', '全部历史']]) scope.append(new Option(label, id));
      scope.value = new URLSearchParams(location.search).get('scope') || 'mainline';
      scope.onchange = () => {
        const url = new URL(chartURL(activePanel()), location.origin);
        url.searchParams.set('scope', scope.value);
        location.assign(url);
      };
      bar.append(scope);
    }
    for (const [id, label] of tabs) {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'swan-hub-' + (id === 'workspace' ? 'overview' : id);
      button.dataset.panel = id;
      button.textContent = label;
      button.onclick = () => openPanel(id);
      bar.append(button);
    }
    main.prepend(bar);
    return bar;
  }

  function updateSidebar(panel, active) {
    const sidebar = document.querySelector('.sidebar-content');
    if (!sidebar) return;
    for (const [id, original, label] of [['workspace', '/', '工作区'], ['original', '/charts', '图表']]) {
      const link = sidebar.querySelector(`[data-hub-panel="${id}"]`) || sidebar.querySelector(`a[href="#${original}"]`);
      if (!link) continue;
      link.dataset.hubPanel = id;
      const href = chartURL(id);
      if (link.getAttribute('href') !== href) link.setAttribute('href', href);
      const text = link.querySelector('span:not(.studio-workspace-icon)');
      if (text && text.textContent !== label) text.textContent = label;
      const selected = active && (id === 'original' ? panel === 'original' : panel !== 'original');
      link.classList.toggle('active-link', selected);
      if (selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest?.('.sidebar-content a[data-hub-panel]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openPanel(link.dataset.hubPanel);
    if (matchMedia('(max-width: 700px)').matches) document.querySelector('.close-button-sidebar-open')?.click();
  }, true);

  let queued = false;
  function update() {
    queued = false;
    const main = document.querySelector('.main-content');
    if (!main) return;
    const bar = document.getElementById('swan-hub-toolbar') || toolbar(main);
    const active = chartRoute();
    const selected = activePanel();
    const showWorkspace = active && selected !== 'original';
    let panel = document.getElementById('swan-hub-panel');
    if (showWorkspace) {
      if (!panel) {
        panel = document.createElement('section');
        panel.id = 'swan-hub-panel';
        const frame = document.createElement('iframe');
        frame.title = project.label + ' · 工作区';
        panel.append(frame);
        main.append(panel);
      }
      const frame = panel.querySelector('iframe');
      const src = frameURL(selected);
      if (frame.getAttribute('src') !== src) frame.src = src;
    }
    if (panel) panel.style.display = showWorkspace ? 'block' : 'none';
    main.classList.toggle('hub-workspace-open', showWorkspace);
    for (const button of bar.querySelectorAll('button[data-panel]')) {
      const pressed = active && button.dataset.panel === selected;
      button.classList.toggle('active', pressed);
      button.setAttribute('aria-pressed', String(pressed));
    }
    updateSidebar(selected, active);
  }
  function schedule() {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method];
    history[method] = function (...args) { const result = original.apply(this, args); schedule(); return result; };
  }
  window.addEventListener('popstate', () => {
    schedule();
    if (activePanel() === 'original') requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  });
  new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(item => item.nodeType === 1 &&
      (item.matches('.main-content,.sidebar-content,#swan-hub-panel,#swan-hub-toolbar,.sidebar-content a') || item.querySelector('.main-content,.sidebar-content'))))) schedule();
  }).observe(document.documentElement, {childList: true, subtree: true});
  schedule();
})();
